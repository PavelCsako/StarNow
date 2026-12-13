"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Clapperboard, Film, Loader2, Music, Plus, RotateCcw, Send, X } from "lucide-react";
import { friendlyError, supabase } from "@/lib/supabase";
import { listFiles } from "@/lib/storage";
import { formatDate, formatTime } from "@/lib/format";
import { clipAudience, LABELS, type Campaign, type Clip, type Drop, type FanPage, type Scene } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCampaign } from "@/components/campaign/campaign-context";

type KitScene = Pick<Scene, "id" | "type" | "energy" | "description" | "destination"> & { rendered: boolean };
type DropRow = Drop & { drop_deliveries: { downloaded_at: string | null }[] };
type Data = {
  scenes: KitScene[]; // în kit (destination = 'kit')
  others: KitScene[]; // rămân la artist; artistul le poate adăuga în kit
  snippetRendered: boolean;
  reels: string[]; // reel-urile gata editate pentru fan page-uri (căi din bucket-ul public clips)
  pages: FanPage[];
  drops: DropRow[];
};
type Result = { id: string; handle: string; platform: FanPage["platform"]; count: number; reels: number }[];

async function fetchData(campaign: Campaign): Promise<Data | null> {
  if (!supabase) return null;
  const id = campaign.id;
  const [sceneRows, sceneFiles, kitFiles, pages, drops, clips] = await Promise.all([
    supabase
      .from("scenes")
      .select("id, type, energy, description, destination")
      .eq("campaign_id", id)
      .order("created_at")
      .order("id"),
    listFiles("kits", `${id}/scenes`),
    listFiles("kits", id),
    supabase
      .from("fan_pages")
      .select("*")
      .eq("artist_id", campaign.artist_id)
      .eq("status", "approved")
      .order("trust_score", { ascending: false, nullsFirst: false })
      .order("id"),
    supabase
      .from("drops")
      .select("*, drop_deliveries(downloaded_at)")
      .eq("campaign_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("clips")
      .select("*")
      .eq("campaign_id", id)
      .order("potential_score", { ascending: false, nullsFirst: false })
      .order("id"),
  ]);
  const reels = ((clips.data ?? []) as Clip[])
    .filter((c) => clipAudience(c) === "fan" && c.file_song?.startsWith("clips/"))
    .map((c) => c.file_song as string);
  const names = new Set(sceneFiles.map((f) => f.name));
  const all = ((sceneRows.data ?? []) as Omit<KitScene, "rendered">[]).map((s) => ({ ...s, rendered: names.has(`${s.id}.mp4`) }));
  return {
    scenes: all.filter((s) => s.destination === "kit"),
    others: all.filter((s) => s.destination !== "kit"),
    snippetRendered: kitFiles.some((f) => f.name === "snippet.mp3"),
    reels,
    pages: (pages.data ?? []) as FanPage[],
    drops: (drops.data ?? []) as DropRow[],
  };
}

/** Miezul nopții (00:00) în România pentru o dată „YYYY-MM-DD”, ca ISO UTC. */
function bucharestMidnight(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  for (const offset of [3, 2]) {
    const candidate = new Date(Date.UTC(y, m - 1, d, -offset));
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Bucharest",
      hour: "2-digit",
      day: "2-digit",
      hourCycle: "h23",
    }).formatToParts(candidate);
    const hour = parts.find((p) => p.type === "hour")?.value;
    const day = parts.find((p) => p.type === "day")?.value;
    if (hour === "00" && Number(day) === d) return candidate.toISOString();
  }
  return new Date(Date.UTC(y, m - 1, d, -2)).toISOString();
}

/** Toate grupele de k elemente din listă. */
function combinations<T>(items: T[], k: number): T[][] {
  if (k === 0) return [[]];
  return items.flatMap((item, i) => combinations(items.slice(i + 1), k - 1).map((rest) => [item, ...rest]));
}

/** Combinația de scene a paginii i: până la 4, alta pentru fiecare pagină cât timp mai sunt grupe nefolosite. */
function pickScenes(paths: string[], i: number): string[] {
  const all = combinations(paths, Math.min(4, paths.length));
  return all[i % all.length];
}

/** Reel-urile gata editate ale paginii i: 2–3, luate pe rând, ca paginile vecine să primească reel-uri diferite. */
function pickReels(paths: string[], i: number): string[] {
  const n = paths.length;
  const per = n <= 2 ? n : n < 6 ? 2 : 3;
  return Array.from({ length: per }, (_, k) => paths[(i * per + k) % n]);
}

function reelsText(n: number): string {
  return n === 1 ? "un reel gata editat" : `${n} reel-uri gata editate`;
}

type EmbargoMode = "now" | "release" | "custom";

export function DropSender() {
  const { campaign } = useCampaign();
  const [data, setData] = useState<Data | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [mode, setMode] = useState<EmbargoMode>("now");
  const [custom, setCustom] = useState("");
  const [hours, setHours] = useState(48);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  // Fără fișiere randate, drop-ul pleacă doar dacă e bifat explicit (test pentru telefoane, Realtime).
  const [allowEmpty, setAllowEmpty] = useState(false);
  // Paginile aprobate pe care managerul le-a scos din drop-ul ăsta (implicit pleacă la toate).
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());

  const load = useCallback(async () => {
    if (!campaign) return;
    const next = await fetchData(campaign);
    if (next) setData(next);
  }, [campaign]);

  useEffect(() => {
    if (!campaign) return;
    let cancelled = false;
    void fetchData(campaign).then((next) => {
      if (!cancelled && next) setData(next);
    });
    return () => {
      cancelled = true;
    };
  }, [campaign]);

  if (!campaign) return null;

  const scenes = data?.scenes ?? [];
  const pages = data?.pages ?? [];
  const drops = data?.drops ?? [];
  const recipients = pages.filter((p) => !excluded.has(p.id));
  const toggleRecipient = (id: string) =>
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const renderedCount = scenes.filter((s) => s.rendered).length + (data?.snippetRendered ? 1 : 0);
  const plannedCount = scenes.length + 1;
  const reelCount = data?.reels.length ?? 0;
  const nothingRendered = data !== null && renderedCount === 0 && reelCount === 0;
  const titleValue = title ?? `Behind the scenes · partea ${drops.length + 1}`;
  const customInvalid = mode === "custom" && !custom;
  const canSend =
    data !== null && recipients.length > 0 && !busy && !customInvalid && titleValue.trim().length > 0 && (renderedCount > 0 || reelCount > 0 || allowEmpty);

  async function moveScene(sceneId: string, destination: "kit" | "artist") {
    if (!supabase) return;
    const { error } = await supabase.from("scenes").update({ destination }).eq("id", sceneId);
    if (error) {
      toast.error("Nu am putut muta scena", { description: friendlyError(error.message) });
      return;
    }
    toast.success(destination === "kit" ? "Scena intră în kit. Pleacă la fani după ce e gata montajul." : "Scena nu mai pleacă la fani.");
    await load();
  }

  async function send() {
    if (!supabase || !campaign || !data) return;
    setBusy(true);
    try {
      await sendDrop(supabase, campaign, data, recipients);
    } catch (error) {
      toast.error("Drop-ul nu a plecat", { description: friendlyError(error instanceof Error ? error.message : String(error)) });
    } finally {
      // butonul nu rămâne blocat, orice s-ar întâmpla
      setBusy(false);
    }
  }

  async function sendDrop(db: NonNullable<typeof supabase>, campaign: Campaign, data: Data, targets: FanPage[]) {
    // Pleacă doar fișierele care există în Storage. Fără niciunul, doar căile planificate (testul bifat).
    const onlyRendered = data.snippetRendered || data.scenes.some((s) => s.rendered) || data.reels.length > 0;
    const kitScenes = onlyRendered ? data.scenes.filter((s) => s.rendered) : data.scenes;
    const kitPaths = kitScenes.map((s) => `kits/${campaign.id}/scenes/${s.id}.mp4`);
    const head = !onlyRendered || data.snippetRendered ? [`kits/${campaign.id}/snippet.mp3`] : [];
    const now = Date.now();
    const embargo =
      mode === "now" ? new Date(now).toISOString() : mode === "release" ? bucharestMidnight(campaign.release_date) : new Date(custom).toISOString();
    // Linkurile expiră la N ore după momentul de la care fanii au voie să posteze, nu după trimitere.
    const expires = new Date(Math.max(now, new Date(embargo).getTime()) + hours * 3_600_000).toISOString();

    const { data: drop, error } = await db
      .from("drops")
      .insert({
        campaign_id: campaign.id,
        title: titleValue.trim(),
        description: description.trim() || null,
        files: [...head, ...kitPaths, ...data.reels],
        embargo_until: embargo,
        expires_at: expires,
      })
      .select("id")
      .single();
    if (error || !drop) {
      toast.error("Nu am putut crea drop-ul", { description: error?.message });
      return;
    }
    // Fiecare pagină: reel-urile ei gata editate, combinația ei de scene și snippetul.
    const pageReels = targets.map((_, i) => pickReels(data.reels, i));
    const rows = targets.map((page, i) => ({
      drop_id: drop.id as string,
      fan_page_id: page.id,
      files: [...head, ...pageReels[i], ...pickScenes(kitPaths, i)],
    }));
    const { error: deliveryError } = await db.from("drop_deliveries").insert(rows);
    if (deliveryError) {
      // Fără livrări drop-ul n-are rost: îl scoatem, ca să nu rămână gol în istoric.
      await db.from("drops").delete().eq("id", drop.id);
      toast.error("Nu am putut trimite livrările", { description: friendlyError(deliveryError.message) });
      return;
    }
    toast.success(`Drop trimis la ${rows.length} ${rows.length === 1 ? "pagină" : "pagini"}`);
    setResult(
      targets.map((p, i) => ({
        id: p.id,
        handle: p.handle,
        platform: p.platform,
        count: rows[i].files.length,
        reels: pageReels[i].length,
      })),
    );
    setTitle(null);
    setDescription("");
    setExcluded(new Set()); // următorul drop pleacă din nou la toate paginile
    await load();
  }

  return (
    <>
      <section className="flex flex-col gap-1">
        <h1 className="font-heading">Trimite drop</h1>
        <p className="text-sm text-muted-foreground">
          Kitul din „{campaign.song_title}” pleacă la fan page-urile aprobate, cu link care expiră.
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Kitul</CardTitle>
            <CardDescription>
              Reel-urile gata editate pentru fan page-uri, scenele din filmări marcate pentru fani și snippetul din refren.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {data === null ? (
              <p className="text-sm text-muted-foreground">Se încarcă…</p>
            ) : (
              <>
                {nothingRendered ? (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <span>
                      Kitul nu e randat încă: artistul trebuie să genereze clipurile. Până atunci
                      drop-ul nu are ce fișiere să trimită.
                    </span>
                  </div>
                ) : (
                  renderedCount < plannedCount && (
                    <p className="text-xs text-muted-foreground">
                      Pleacă doar fișierele randate: {renderedCount} din {plannedCount}.
                    </p>
                  )
                )}
                <ul className="flex flex-col gap-2 text-sm">
                  <li className="flex items-center gap-2">
                    <Clapperboard className="size-4 shrink-0 text-fan" />
                    <span className="min-w-0 flex-1">
                      {reelCount > 0 ? (
                        <>
                          <span className="font-medium">{reelsText(reelCount)} pentru fan page-uri</span>
                          <span className="block text-muted-foreground">
                            Fiecare pagină primește {pickReels(data.reels, 0).length}, altele decât paginile vecine.
                          </span>
                        </>
                      ) : (
                        <span className="text-muted-foreground">Niciun reel gata editat pentru fan page-uri încă.</span>
                      )}
                    </span>
                    {reelCount > 0 && <Badge>Gata</Badge>}
                  </li>
                  <li className="flex items-center gap-2">
                    <Music className="size-4 shrink-0 text-brand" />
                    <span className="min-w-0 flex-1 truncate">snippet.mp3 · 15–30 s din refren</span>
                    <RenderBadge ok={data.snippetRendered} />
                  </li>
                  {scenes.length === 0 && <li className="text-muted-foreground">Nicio scenă marcată pentru kit.</li>}
                  {scenes.map((s) => (
                    <li key={s.id} className="flex items-start gap-2">
                      <Film className="mt-0.5 size-4 shrink-0 text-brand" />
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{s.type ? LABELS.scene[s.type] : "Scenă"}</span>
                        {s.energy !== null && <span className="text-muted-foreground"> · energie {s.energy}/5</span>}
                        {s.description && <span className="block text-muted-foreground">{s.description}</span>}
                      </span>
                      <RenderBadge ok={s.rendered} />
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        onClick={() => void moveScene(s.id, "artist")}
                        aria-label="Nu distribui scena asta"
                        title="Nu distribui scena asta"
                      >
                        <X />
                      </Button>
                    </li>
                  ))}
                </ul>
                {data.others.length > 0 && (
                  <details className="rounded-lg border border-line p-3 text-sm">
                    <summary className="cursor-pointer text-muted-foreground">
                      Alte scene ({data.others.length}): rămân doar la artist
                    </summary>
                    <ul className="mt-2 flex flex-col gap-2">
                      {data.others.map((s) => (
                        <li key={s.id} className="flex items-start gap-2">
                          <Film className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                          <span className="min-w-0 flex-1">
                            {s.type ? LABELS.scene[s.type] : "Scenă"}
                            {s.energy !== null && <span className="text-muted-foreground"> · energie {s.energy}/5</span>}
                            {s.description && <span className="block text-muted-foreground">{s.description}</span>}
                          </span>
                          <Button type="button" size="xs" variant="outline" onClick={() => void moveScene(s.id, "kit")}>
                            <Plus data-icon="inline-start" /> În kit
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Destinatarii</CardTitle>
            <CardDescription>
              {data === null
                ? "Se încarcă…"
                : excluded.size === 0 || pages.length === 0
                  ? `Pleacă la toate cele ${pages.length} ${pages.length === 1 ? "pagină aprobată" : "pagini aprobate"}`
                  : `Pleacă la ${recipients.length} din ${pages.length} pagini aprobate`}
            </CardDescription>
            {pages.length > 0 && (
              <CardAction className="flex gap-1">
                <Button variant="ghost" size="sm" disabled={excluded.size === 0} onClick={() => setExcluded(new Set())}>
                  <RotateCcw />
                  Toate
                </Button>
                <Button variant="ghost" size="sm" disabled={recipients.length === 0} onClick={() => setExcluded(new Set(pages.map((p) => p.id)))}>
                  Niciuna
                </Button>
              </CardAction>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {pages.length > 0 && (
              <ul className="flex max-h-72 flex-col divide-y divide-line overflow-y-auto text-sm">
                {pages.map((p) => {
                  const out = excluded.has(p.id);
                  return (
                    <li key={p.id} className={`flex items-center gap-2 py-1.5 transition-opacity ${out ? "opacity-45" : ""}`}>
                      <span className={`min-w-0 flex-1 truncate font-medium ${out ? "text-muted-foreground line-through" : "text-fan"}`}>{p.handle}</span>
                      <span className="text-xs text-muted-foreground">{LABELS.platform[p.platform]}</span>
                      <span className="w-16 text-right text-xs tabular-nums text-muted-foreground">
                        {new Intl.NumberFormat("ro-RO").format(p.followers)}
                      </span>
                      <Badge variant="outline">{p.trust_score ?? "–"}</Badge>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => toggleRecipient(p.id)}
                        aria-label={out ? `Adaugă înapoi @${p.handle}` : `Scoate @${p.handle} din drop`}
                        title={out ? "Adaugă înapoi" : "Scoate din drop"}
                        className={out ? "text-brand" : "text-muted-foreground hover:text-destructive"}
                      >
                        {out ? <Plus /> : <X />}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
            {data !== null && pages.length > 0 && recipients.length === 0 && (
              <p className="text-sm text-amber-700 dark:text-amber-300">Ai scos toate paginile: apasă „Toate” ca drop-ul să aibă destinatari.</p>
            )}
            <p className="text-sm text-muted-foreground">
              Paginile primesc reel-uri și combinații de scene diferite, ca postările să fie originale.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Drop-ul</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="drop-title">Titlu</Label>
            <Input id="drop-title" value={titleValue} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="drop-desc">Descriere</Label>
            <Textarea
              id="drop-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ce primesc paginile și cum să folosească materialul"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label>De când au voie să posteze</Label>
            <div className="flex flex-wrap gap-2">
              <Choice active={mode === "now"} onClick={() => setMode("now")}>
                Acum
              </Choice>
              <Choice active={mode === "release"} onClick={() => setMode("release")}>
                Din ziua lansării ({formatDate(campaign.release_date, false)})
              </Choice>
              <Choice active={mode === "custom"} onClick={() => setMode("custom")}>
                O dată aleasă
              </Choice>
            </div>
            {mode === "custom" && (
              <Input
                type="datetime-local"
                aria-label="Data și ora embargoului"
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                className="max-w-xs"
              />
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Label>Linkurile expiră după</Label>
            <div className="flex flex-wrap gap-2">
              {[24, 48, 72].map((h) => (
                <Choice key={h} active={hours === h} onClick={() => setHours(h)}>
                  {h} de ore
                </Choice>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button size="lg" className="h-12 px-8 text-base" disabled={!canSend} onClick={() => void send()}>
                {busy ? <Loader2 className="animate-spin" /> : <Send />}
                {recipients.length > 0 && recipients.length < pages.length
                  ? `Trimite la ${recipients.length} ${recipients.length === 1 ? "pagină" : "pagini"}`
                  : "Trimite drop"}
              </Button>
              <p className="text-xs text-muted-foreground">Pe scenă: apasă doar după ce telefoanele arată „Conectat”.</p>
            </div>
            {nothingRendered && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Checkbox checked={allowEmpty} onCheckedChange={(value) => setAllowEmpty(value === true)} />
                Trimite fără fișiere, doar ca test pentru telefoane (descărcarea nu va merge)
              </label>
            )}
            {data !== null && pages.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Nu ai pagini aprobate, deci nu e cui trimite. Aprobă pagini în{" "}
                <Link href="/manager" className="text-brand underline underline-offset-2">
                  Fan page-uri
                </Link>
                .
              </p>
            )}
          </div>

          {result && (
            <div className="rounded-lg border border-line bg-muted/40 p-3">
              <p className="mb-2 flex items-center gap-2 text-sm font-medium text-brand">
                <CheckCircle2 className="size-4" /> Drop trimis la {result.length} {result.length === 1 ? "pagină" : "pagini"}
              </p>
              <ul className="flex flex-col gap-1 text-sm">
                {result.map((r) => (
                  <li key={r.id} className="flex justify-between gap-2">
                    <span className="truncate">
                      {r.handle} <span className="text-muted-foreground">· {LABELS.platform[r.platform]}</span>
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      {r.count} {r.count === 1 ? "fișier" : "fișiere"}
                      {r.reels > 0 && ` · ${r.reels} ${r.reels === 1 ? "reel" : "reel-uri"}`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Istoric</CardTitle>
          <CardDescription>Drop-urile acestei campanii, cele mai noi primele.</CardDescription>
        </CardHeader>
        <CardContent>
          {drops.length === 0 ? (
            <p className="text-sm text-muted-foreground">Niciun drop trimis încă.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {drops.map((d) => {
                const total = d.drop_deliveries.length;
                const done = d.drop_deliveries.filter((x) => x.downloaded_at).length;
                return (
                  <li key={d.id} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{d.title}</p>
                      <p className="text-xs text-muted-foreground">
                        Trimis {stamp(d.created_at)} · embargo {stamp(d.embargo_until)} · expiră {stamp(d.expires_at)}
                      </p>
                    </div>
                    <Badge variant={done === total && total > 0 ? "default" : "outline"} className="self-start sm:self-auto">
                      {done}/{total} descărcate
                    </Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function stamp(iso: string | null): string {
  if (!iso) return "–";
  const day = new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short" }).format(new Date(iso));
  return `${day}, ${formatTime(iso)}`;
}

function RenderBadge({ ok }: { ok: boolean }) {
  return ok ? <Badge>Randat</Badge> : <Badge variant="outline">Nerandat</Badge>;
}

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button type="button" size="sm" variant={active ? "default" : "outline"} aria-pressed={active} onClick={onClick}>
      {children}
    </Button>
  );
}
