"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { artistImage, fallbackToOriginal } from "@/lib/artist-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { friendlyError, NOT_CONNECTED, supabase, supabaseConfigured } from "@/lib/supabase";
import { LABELS, type FanPage, type FanPageStatus } from "@/lib/types";
import { useArtistInfo } from "../fan/use-artist-info";
import { AddFanPage } from "./add-fan-page";
import { useApplyUrl } from "./apply-qr";
import { FanPageCard } from "./fan-page-card";
import { EMPTY_FILTERS, FanPageFilters, activeCount, applyFilters, sortPages, type Filters } from "./fan-page-filters";
import { isRecommended } from "./recommend";
import { useFanPages } from "./use-fan-pages";

const TABS: FanPageStatus[] = ["discovered", "pending", "approved", "rejected"];

// Ordinea în fiecare tab: aplicările noi (cele mai recente) sus; la „Descoperite”, cele mai promițătoare sus, contul oficial la coadă.
function sortFor(status: FanPageStatus, list: FanPage[]) {
  const copy = [...list];
  if (status === "discovered") {
    copy.sort((a, b) => Number(a.is_official) - Number(b.is_official) || (b.trust_score ?? -1) - (a.trust_score ?? -1));
  } else {
    copy.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  return copy;
}

// Ecranul 4, vederea artistului: „Fan page-urile mele”. Artistul (sau managerul lui) decide ce pagini intră, pe baza statisticilor.
export function ManagerScreen() {
  const { applyUrl } = useApplyUrl();
  const { artistName, imageUrl } = useArtistInfo();
  const [brokenImage, setBrokenImage] = useState(false);
  const [tab, setTab] = useState<FanPageStatus>("pending");
  const [notice, setNotice] = useState<{ tab: FanPageStatus; count: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null); // ID-ul paginii în lucru, sau „bulk”
  const [inviteText, setInviteText] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);

  // Tabul curent și într-un ref, ca funcția de mai jos să rămână aceeași și canalul Realtime să nu se redeschidă.
  const tabRef = useRef(tab);
  useEffect(() => {
    tabRef.current = tab;
  });

  // O pagină nouă (de ex. o aplicare din QR): notificare, plus o bară „Vezi” dacă ea ajunge într-un tab pe care nu-l privești.
  const handleNewPage = useCallback((page: FanPage) => {
    toast.success(page.source === "application" ? `Aplicare nouă: @${page.handle}` : `Pagină nouă: @${page.handle}`);
    if (tabRef.current !== page.status) {
      setNotice((prev) => ({ tab: page.status, count: prev && prev.tab === page.status ? prev.count + 1 : 1 }));
    }
  }, []);

  const { pages, freshIds, connected, loaded, error, now, refresh } = useFanPages(handleNewPage);

  const pending = pages.filter((p) => p.status === "pending");
  // Ce trece de căutare și filtre (în toate taburile); „Aprobă recomandate” rămâne pe toate paginile în așteptare.
  const visible = applyFilters(pages, filters);
  const filtering = activeCount(filters) > 0;
  const recommended = pending.filter(isRecommended);

  function changeTab(next: string) {
    setTab(next as FanPageStatus);
    setNotice((prev) => (prev && prev.tab === next ? null : prev));
  }

  async function setStatus(page: FanPage, status: FanPageStatus) {
    if (!supabase || busy) return;
    setBusy(page.id);
    const { error: updateError } = await supabase.from("fan_pages").update({ status }).eq("id", page.id);
    setBusy(null);
    if (updateError) {
      toast.error(`Nu s-a putut actualiza: ${friendlyError(updateError.message)}`);
      return;
    }
    toast.success(status === "approved" ? `@${page.handle} a fost aprobată` : `@${page.handle} a fost respinsă`);
    refresh();
  }

  // „Aprobă recomandate”: doar paginile în așteptare care trec de regula din recommend.ts. Restul rămân pentru decizie manuală.
  async function approveRecommended() {
    if (!supabase || busy) return;
    if (recommended.length === 0) {
      toast.info(
        pending.length === 0
          ? "Nicio pagină în așteptare."
          : `Nicio pagină recomandată. ${pending.length} așteaptă verificarea manuală.`,
      );
      return;
    }
    setBusy("bulk");
    const { data, error: updateError } = await supabase
      .from("fan_pages")
      .update({ status: "approved" })
      .in("id", recommended.map((p) => p.id))
      .eq("status", "pending") // dacă între timp cineva a decis deja o pagină, n-o atingem
      .select("id");
    setBusy(null);
    if (updateError) {
      toast.error(`Nu s-a putut aproba: ${friendlyError(updateError.message)}`);
      return;
    }
    const approved = data?.length ?? 0;
    toast.success(`${approved} aprobate, ${pending.length - approved} lăsate pentru verificare manuală`);
    refresh();
  }

  // „Invită”: copiază un mesaj cu linkul de aplicare. Pe adrese http:// clipboard-ul poate lipsi: atunci arătăm textul, de copiat de mână.
  async function invite(page: FanPage) {
    const text = `Salut, @${page.handle}! ${artistName} te invită în programul de fan page-uri și îți trimite material oficial înainte de lansare. Aplică aici: ${applyUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Mesajul pentru @${page.handle} a fost copiat`);
    } catch {
      setInviteText(text);
    }
  }

  const showPhoto = imageUrl !== null && !brokenImage;

  if (!supabaseConfigured) {
    return (
      <p className="rounded-2xl border border-line bg-card p-4 text-sm text-muted-foreground">
        {NOT_CONNECTED}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Bara de sus rămâne vizibilă la derulare: poza artistului și butonul mare, ușor de găsit pe proiector. */}
      {/* Mereu neagră (clasa dark, și pe tema deschisă), ca poza să se topească în fundal. */}
      <div
        className={`dark sticky top-0 z-20 -mx-4 flex flex-col border-b border-line bg-black text-foreground lg:flex-row lg:items-center lg:justify-end ${
          showPhoto ? "lg:h-[260px]" : ""
        }`}
      >
        {showPhoto && (
          // Aceeași poză ca în antetul /fan. Pe telefon e o bandă deasupra butonului; pe ecran lat stă în stânga, pe toată înălțimea.
          // Masca de pe div estompează sus și jos, cea de pe imagine estompează spre dreapta.
          <div className="h-[180px] [mask-image:linear-gradient(to_bottom,transparent,black_12%,black_60%,transparent)] lg:absolute lg:inset-y-0 lg:left-0 lg:h-auto lg:w-[55%] lg:[mask-image:linear-gradient(to_bottom,transparent,black_12%,black_75%,transparent)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={artistImage(imageUrl, 828)}
              alt={artistName}
              onError={fallbackToOriginal(imageUrl, () => setBrokenImage(true))}
              className="size-full object-cover object-[50%_8%] lg:object-[50%_5%] lg:[mask-image:linear-gradient(to_right,black_64%,transparent)]"
            />
          </div>
        )}
        <div className="relative flex flex-col gap-1 px-4 py-3 md:items-end">
          <Button
            size="lg"
            disabled={busy !== null || recommended.length === 0}
            onClick={approveRecommended}
            className="h-20 bg-brand px-9 font-display text-3xl font-normal tracking-wide text-black uppercase hover:bg-brand/90"
          >
            {busy === "bulk" ? "Se aprobă…" : `Aprobă recomandate (${recommended.length})`}
          </Button>
          <p className="text-sm text-muted-foreground">
            Scor ≥ 60, fără avertismente · {pending.length - recommended.length} rămân pentru verificare manuală
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Tu decizi ce pagini intră în campanie, pe baza statisticilor.</p>
        <Badge variant="outline" className={connected ? "border-brand text-brand" : "text-muted-foreground"}>
          {connected ? "● Conectat" : "Se conectează…"}
        </Badge>
      </div>

      <AddFanPage
        onAdded={() => {
          refresh();
          changeTab("approved");
        }}
      />

      {error && (
        <p className="rounded-lg border border-destructive/50 p-3 text-sm text-destructive">
          Nu pot citi fan page-urile: {error}
        </p>
      )}

      <FanPageFilters
        filters={filters}
        onChange={setFilters}
        shown={visible.filter((p) => p.status === tab).length}
        total={pages.filter((p) => p.status === tab).length}
      />

      <Tabs value={tab} onValueChange={changeTab} className="gap-4">
        {/* Pe telefon cele patru stări nu încap: lista se derulează lateral. */}
        <TabsList className="h-14 w-full justify-start overflow-x-auto [scrollbar-width:none] sm:justify-center">
          {TABS.map((s) => {
            const count = visible.filter((p) => p.status === s).length;
            const pulsing = pages.some((p) => p.status === s && freshIds.includes(p.id));
            return (
              <TabsTrigger key={s} value={s} className="shrink-0 gap-2 text-base sm:shrink">
                {LABELS.fanPageStatus[s]}
                <span
                  className={`rounded-full px-2 text-sm ${
                    pulsing ? "animate-pulse bg-brand font-bold text-black" : "bg-muted text-foreground"
                  }`}
                >
                  {count}
                </span>
              </TabsTrigger>
            );
          })}
        </TabsList>

        {notice && (
          <button
            type="button"
            onClick={() => changeTab(notice.tab)}
            className="animate-in fade-in slide-in-from-top-2 rounded-xl border-2 border-brand bg-brand/15 p-3 text-center text-base font-semibold text-brand"
          >
            {notice.count === 1 ? "1 aplicare nouă" : `${notice.count} aplicări noi`} în {LABELS.fanPageStatus[notice.tab]}: Vezi
          </button>
        )}

        {!loaded && <div className="h-40 animate-pulse rounded-xl bg-muted" />}

        {TABS.map((s) => {
          const list = sortPages(sortFor(s, visible.filter((p) => p.status === s)), filters.sort);
          return (
            <TabsContent key={s} value={s} className="flex flex-col gap-3">
              {loaded && list.length === 0 && (
                <p className="rounded-[20px] border border-line bg-card p-6 text-center text-muted-foreground">
                  {filtering ? (
                    <>
                      Nicio pagină din „{LABELS.fanPageStatus[s]}” nu se potrivește cu filtrele.{" "}
                      <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="font-medium text-foreground underline underline-offset-4">
                        Resetează filtrele
                      </button>
                    </>
                  ) : (
                    <>Nicio pagină în „{LABELS.fanPageStatus[s]}”.</>
                  )}
                </p>
              )}
              {list.map((page) => (
                <FanPageCard
                  key={page.id}
                  page={page}
                  now={now}
                  artistName={artistName}
                  fresh={freshIds.includes(page.id)}
                  busy={busy !== null}
                  onApprove={() => setStatus(page, "approved")}
                  onReject={() => setStatus(page, "rejected")}
                  onInvite={() => invite(page)}
                />
              ))}
            </TabsContent>
          );
        })}
      </Tabs>

      <Dialog open={inviteText !== null} onOpenChange={(open) => !open && setInviteText(null)}>
        <DialogContent>
          <DialogTitle>Copiază mesajul de invitație</DialogTitle>
          <DialogDescription>Browserul nu a permis copierea automată. Selectează textul și copiază-l.</DialogDescription>
          <Textarea readOnly value={inviteText ?? ""} rows={5} onFocus={(e) => e.currentTarget.select()} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
