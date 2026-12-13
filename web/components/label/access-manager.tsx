"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Clapperboard, Copy, KeyRound, Loader2, RefreshCw, Search, Trash2, Users } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminFetch, type Account, type CodeResult } from "@/lib/accounts";
import { DEMO_NO_ACCESS } from "@/lib/demo-role";
import { isCodeAccount } from "@/lib/access-code";
import { MANAGERS_SQL_MISSING } from "@/lib/managers";
import { friendlyError, NOT_CONNECTED, supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { CodeReveal, codeLink, copyText, formatLogin } from "./code-reveal";
import { ManagersBoard, useManagers, type ManagersState } from "./managers-board";
import { ArtistAvatar, ManagerAvatar, RosterGrid, accessByArtist, type RosterArtist } from "./roster";
import { useDragAutoScroll } from "./use-drag-autoscroll";
import { plural } from "./viz-theme";

// Label → Acces: label-ul dă acces artiștilor și își împarte artiștii între manageri.
// Trage un artist pe „Cont de artist” (face videoclipurile) sau apasă pe poza lui: primești un cod de acces (text + QR),
// pe care îl trimiți pe privat. „Cod nou” îl înlocuiește pe cel vechi; „Scoate accesul” șterge contul.
// Mai jos, managerii (managers-board.tsx): trage un artist pe cardul unui manager ca să treacă la el.

type Loaded = { artists: RosterArtist[]; sqlMissing: boolean; error: string | null; accounts: Account[]; accountsError: string | null };

const DRAG_TYPE = "text/starnow-artist";
const NO_MANAGER = "none";

async function fetchAll(withAccounts: boolean): Promise<Loaded> {
  const out: Loaded = { artists: [], sqlMissing: false, error: null, accounts: [], accountsError: null };
  if (!supabase) return { ...out, error: NOT_CONNECTED };
  const res = await supabase.from("artists").select("id, name, slug, image_url, profile_url, label").order("name");
  if (res.error) {
    if (/column|schema cache/i.test(res.error.message)) out.sqlMissing = true;
    else out.error = friendlyError(res.error.message);
  } else {
    out.artists = (res.data ?? []) as RosterArtist[];
  }
  if (withAccounts) {
    try {
      out.accounts = (await adminFetch<{ accounts: Account[] }>("/api/admin/accounts")).accounts;
    } catch (e) {
      out.accountsError = e instanceof Error ? e.message : "Nu am putut citi conturile";
    }
  }
  return out;
}

function ArtistPill() {
  return <span className="rounded-full border border-role-artist/50 bg-role-artist/10 px-2 py-0.5 text-xs font-medium text-role-artist">Artist</span>;
}

export function AccessManager() {
  const { session, demoRole } = useAuth();
  const token = session?.access_token ?? null;
  const [data, setData] = useState<Loaded | null>(null);
  const [tick, setTick] = useState(0);
  const [query, setQuery] = useState("");
  const [onlyFree, setOnlyFree] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [over, setOver] = useState(false);
  const [dialog, setDialog] = useState<RosterArtist | null>(null);
  const [removeFor, setRemoveFor] = useState<Account | null>(null);
  const managers = useManagers(token);
  useDragAutoScroll(dragging);

  useEffect(() => {
    let cancelled = false;
    void fetchAll(Boolean(token)).then((d) => {
      if (!cancelled) setData(d);
    });
    return () => {
      cancelled = true;
    };
  }, [tick, token]);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  const artists = useMemo(() => data?.artists ?? [], [data]);
  const accounts = useMemo(() => data?.accounts ?? [], [data]);
  const managerList = managers.state?.list;
  const byId = useMemo(() => new Map(artists.map((a) => [a.id, a])), [artists]);
  const access = useMemo(() => accessByArtist(accounts, managerList ?? []), [accounts, managerList]);
  const adminAccounts = accounts.filter((a) => a.role === "admin");
  // Conturile de artist (și conturile vechi de manager, legate direct de un artist), grupate pe artist.
  const groups = useMemo(() => {
    const map = new Map<string, Account[]>();
    for (const acc of accounts) {
      if (acc.role === "admin" || (acc.role === "manager" && acc.manager_id)) continue;
      const key = acc.artist_id ?? "?";
      map.set(key, [...(map.get(key) ?? []), acc]);
    }
    return [...map.entries()]
      .map(([id, list]) => ({ id, artist: byId.get(id), list }))
      .sort((a, b) => (a.artist?.name ?? "~").localeCompare(b.artist?.name ?? "~", "ro"));
  }, [accounts, byId]);

  // Artiștii fără manager (doar când managerii există în baza de date).
  const managersReady = Boolean(managers.state && !managers.state.sqlMissing && !managers.state.error);
  const free = managersReady ? artists.filter((a) => !access.get(a.id)?.manager) : [];
  const filterFree = onlyFree && free.length > 0;

  const q = query.trim().toLowerCase();
  const base = filterFree ? free : artists;
  const visible = q ? base.filter((a) => a.name.toLowerCase().includes(q)) : base;

  async function sync() {
    setSyncing(true);
    try {
      const r = await adminFetch<{ total: number; added: string[] }>("/api/roster/sync", { method: "POST" });
      toast.success(r.added.length ? `${r.total} artiști. Noi: ${r.added.join(", ")}` : `${r.total} artiști, niciunul nou`);
      reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Nu am putut actualiza lista");
    } finally {
      setSyncing(false);
    }
  }

  function openDialog(artist: RosterArtist) {
    if (!token) {
      if (demoRole) toast(DEMO_NO_ACCESS);
      else toast.error("Intră cu contul label-ului ca să dai acces");
      return;
    }
    setDialog(artist);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setOver(false);
    setDragging(false);
    const artist = byId.get(e.dataTransfer.getData(DRAG_TYPE));
    if (artist) openDialog(artist);
  }

  function onDragState(d: boolean) {
    setDragging(d);
    if (!d) setOver(false);
  }

  if (!data) return <p className="text-sm text-muted-foreground">Se încarcă…</p>;

  return (
    <>
      {data.sqlMissing && <p className="rounded-[20px] border border-line bg-card p-4 text-sm text-muted-foreground">Lista artiștilor nu e pregătită încă. Încearcă din nou în câteva momente.</p>}
      {data.error && <p className="rounded-xl border border-destructive/50 bg-card p-4 text-sm text-destructive">{data.error}</p>}
      {!token && demoRole && (
        <p className="rounded-[20px] border border-line bg-card p-4 text-sm text-muted-foreground">
          Ești în contul demo de label: vezi artiștii și managerii, dar codurile de acces le generează doar contul real al
          label-ului.
        </p>
      )}
      {!token && !demoRole && (
        <p className="rounded-[20px] border border-line bg-card p-4 text-sm text-muted-foreground">
          Accesul îl dă label-ul: intră cu contul label-ului.{" "}
          <Link href="/login" className="text-role-label underline-offset-4 hover:underline">
            Mergi la autentificare
          </Link>
        </p>
      )}

      <section className="flex flex-col gap-4 rounded-[20px] border border-line bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 basis-48">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Caută un artist" className="pl-8" aria-label="Caută un artist" />
          </div>
          <Button variant="outline" onClick={() => void sync()} disabled={syncing} className="max-w-full">
            <RefreshCw className={cn(syncing && "animate-spin")} /> <span className="truncate">Actualizează lista de pe globalrecords.com</span>
          </Button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
          }}
          onDrop={onDrop}
          className={cn(
            // Rămâne lipită sus cât derulezi prin artiști, ca să ai mereu unde să tragi.
            "sticky top-3 z-20 flex items-center gap-3 rounded-xl border-2 border-dashed border-role-artist/50 bg-background/90 px-4 py-4 text-role-artist backdrop-blur transition-all duration-200",
            over ? "scale-[1.01] border-role-artist bg-role-artist/15" : dragging && "animate-pulse",
          )}
        >
          <Clapperboard className="size-7 shrink-0" />
          <div className="min-w-0">
            <p className="font-heading text-lg font-semibold">Cont de artist</p>
            <p className="text-sm text-muted-foreground">Artistul face videoclipurile: piesa, filmările, clipurile.</p>
            <p className="text-xs text-muted-foreground">Trage aici un artist, sau apasă pe poza lui. Pe un card de manager, artistul trece la acel manager.</p>
          </div>
        </div>

        {managersReady && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <Users className="size-4 shrink-0 text-role-manager" />
            {free.length === 0 ? (
              "Toți artiștii au un manager."
            ) : (
              <>
                <span>
                  Fără manager: <span className="font-medium text-foreground">{plural(free.length, "artist", "artiști")}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setOnlyFree((v) => !v)}
                  aria-pressed={filterFree}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-xs transition-colors",
                    filterFree ? "border-role-manager bg-role-manager text-role-manager-ink" : "border-role-manager/40 text-foreground hover:bg-role-manager/10",
                  )}
                >
                  {filterFree ? "Arată toți artiștii" : "Arată doar artiștii fără manager"}
                </button>
              </>
            )}
          </p>
        )}

        {visible.length === 0 ? (
          <p className="text-sm text-muted-foreground">{artists.length ? "Niciun artist găsit." : "Nu există artiști în listă."}</p>
        ) : (
          <RosterGrid
            artists={visible}
            access={access}
            onPick={openDialog}
            hint={(_, flags) => (flags?.artist ? "Cod nou sau alt manager" : "Dă acces")}
            dragType={DRAG_TYPE}
            onDragState={onDragState}
          />
        )}
      </section>

      <ManagersBoard
        state={managers.state}
        artists={artists}
        canEdit={Boolean(token)}
        dragType={DRAG_TYPE}
        dragging={dragging}
        onDragState={onDragState}
        onAssign={managers.assign}
        onChanged={managers.reload}
      />

      {token && (
        <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4 sm:p-5">
          <h2 className="font-heading text-xl font-semibold">Conturile artiștilor</h2>
          {data.accountsError && <p className="text-sm text-destructive">{data.accountsError}</p>}
          {groups.length === 0 && !data.accountsError && <p className="text-sm text-muted-foreground">Label-ul nu a dat încă acces niciunui artist.</p>}
          <ul className="flex flex-col gap-2">
            {groups.map((g) => (
              <li key={g.id} className="flex flex-col gap-3 rounded-lg border border-line p-3 md:flex-row md:items-start">
                <div className="flex items-center gap-3 md:w-52">
                  <ArtistAvatar artist={g.artist ?? { name: "?", image_url: null }} size={44} />
                  <p className="min-w-0 truncate font-medium">{g.artist?.name ?? "Artist necunoscut"}</p>
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  {!g.list.some((a) => a.role === "artist") && (
                    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <span className="opacity-60">
                        <ArtistPill />
                      </span>
                      <span className="flex-1">Fără cont de artist</span>
                      {g.artist && (
                        <Button size="sm" variant="ghost" onClick={() => g.artist && openDialog(g.artist)}>
                          <KeyRound /> Dă acces
                        </Button>
                      )}
                    </div>
                  )}
                  {g.list.map((acc) => (
                    <div key={acc.id} className="flex flex-wrap items-center gap-2 text-sm">
                      {acc.role === "artist" ? (
                        <ArtistPill />
                      ) : (
                        <span className="rounded-full border border-role-manager/50 bg-role-manager/10 px-2 py-0.5 text-xs font-medium text-role-manager">
                          Manager (cont vechi)
                        </span>
                      )}
                      <div className="min-w-0 flex-1 basis-40">
                        <p className="truncate">{isCodeAccount(acc.email) ? "Intră cu cod de acces" : acc.email}</p>
                        <p className="text-xs text-muted-foreground">Ultima conectare: {formatLogin(acc.last_sign_in_at)}</p>
                      </div>
                      <div className="flex gap-2">
                        {acc.role === "artist" && (
                          <Button size="sm" variant="outline" disabled={!g.artist} onClick={() => g.artist && openDialog(g.artist)}>
                            <KeyRound /> Cod nou
                          </Button>
                        )}
                        <Button size="sm" variant="outline" onClick={() => setRemoveFor(acc)}>
                          <Trash2 /> Scoate accesul
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>

          {adminAccounts.length > 0 && (
            <div className="mt-2 flex flex-col gap-2 border-t border-line pt-3">
              <h3 className="flex items-center gap-2 font-heading font-semibold">
                <span className="rounded-full border border-role-label/50 bg-role-label/10 px-2 py-0.5 text-xs text-role-label">Label</span>
                Conturile label-ului
              </h3>
              <p className="text-xs text-muted-foreground">Intră cu email și parolă și nu pot fi scoase de aici.</p>
              <ul className="flex flex-col gap-1 text-sm">
                {adminAccounts.map((a) => (
                  <li key={a.id} className="flex flex-wrap justify-between gap-x-3">
                    <span className="truncate">{a.email}</span>
                    <span className="text-xs text-muted-foreground">Ultima conectare: {formatLogin(a.last_sign_in_at)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {dialog && (
        <ArtistDialog
          key={dialog.id}
          artist={dialog}
          hasAccount={Boolean(access.get(dialog.id)?.artist)}
          managers={managers.state}
          managerId={access.get(dialog.id)?.manager?.id ?? null}
          onAssign={(managerId) => managers.assign(dialog, managerId)}
          onClose={() => setDialog(null)}
          onGenerated={reload}
        />
      )}
      {removeFor && (
        <RemoveDialog
          key={removeFor.id}
          account={removeFor}
          name={removeFor.artist_id ? byId.get(removeFor.artist_id)?.name : undefined}
          onClose={() => setRemoveFor(null)}
          onDone={() => {
            setRemoveFor(null);
            reload();
          }}
        />
      )}
    </>
  );
}

/** Apăsat pe poza unui artist (sau tras pe „Cont de artist”): codul lui de artist și managerul care îl coordonează. */
function ArtistDialog({
  artist,
  hasAccount,
  managers,
  managerId,
  onAssign,
  onClose,
  onGenerated,
}: {
  artist: RosterArtist;
  hasAccount: boolean;
  managers: ManagersState | null;
  managerId: string | null;
  onAssign: (managerId: string | null) => Promise<void>;
  onClose: () => void;
  onGenerated: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ code: string; link: string } | null>(null);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const r = await adminFetch<CodeResult>("/api/admin/accounts", { method: "POST", body: JSON.stringify({ artistId: artist.id }) });
      setResult({ code: r.code, link: codeLink(r.code) });
      toast.success(r.renewed ? `Cod nou pentru ${artist.name}. Cel vechi nu mai merge.` : `Label-ul i-a dat acces lui ${artist.name}`);
      onGenerated();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Nu am putut genera codul";
      setError(message);
      toast.error(message, { duration: message === MANAGERS_SQL_MISSING ? 15000 : 5000 });
    } finally {
      setBusy(false);
    }
  }

  async function pickManager(value: string) {
    setMoving(true);
    await onAssign(value === NO_MANAGER ? null : value);
    setMoving(false);
  }

  const list = managers?.list ?? [];
  const current = list.find((m) => m.id === managerId) ?? null;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{result ? "Codul de artist" : artist.name}</DialogTitle>
          <DialogDescription>
            {result
              ? `Pentru ${artist.name}. Trimite-i codul pe privat sau lasă-l să scaneze QR-ul. Codul e ca o parolă: cine îl are intră în cont.`
              : "Contul de artist (videoclipurile) și managerul care îi face fan page-urile."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3">
          <ArtistAvatar artist={artist} size={56} />
          <div className="min-w-0">
            <p className="truncate text-lg font-medium">{artist.name}</p>
            <ArtistPill />
          </div>
        </div>

        {!result && (
          <div className="flex flex-col gap-2 rounded-xl border border-role-artist/50 p-3">
            <p className="flex items-center gap-2 font-medium text-role-artist">
              <Clapperboard className="size-4" /> Cont de artist
            </p>
            <p className="text-sm text-muted-foreground">
              {hasAccount
                ? "Are deja cont. Un cod nou îl înlocuiește pe cel vechi, care nu mai merge."
                : "Artistul face videoclipurile: piesa, filmările, clipurile. Intră doar cu un cod, fără email și parolă."}
            </p>
            <Button onClick={() => void generate()} disabled={busy} className="self-start">
              {busy ? <Loader2 className="animate-spin" /> : <KeyRound />}
              {hasAccount ? "Generează un cod nou" : "Generează codul de acces"}
            </Button>
          </div>
        )}

        {!result && managers && (
          <div className="flex flex-col gap-2 rounded-xl border border-role-manager/50 p-3">
            <p className="flex items-center gap-2 font-medium text-role-manager">
              <Users className="size-4" /> Managerul lui
            </p>
            {managers.sqlMissing ? (
              <p className="text-sm text-muted-foreground">{MANAGERS_SQL_MISSING}</p>
            ) : managers.error ? (
              <p className="text-sm text-destructive">{managers.error}</p>
            ) : (
              <div className="flex min-w-0 items-center gap-2">
                {current ? (
                  <ManagerAvatar manager={current} size={32} />
                ) : (
                  <span className="size-8 shrink-0 rounded-full border-2 border-dashed border-role-manager/40" />
                )}
                <Select value={managerId ?? NO_MANAGER} onValueChange={(v) => void pickManager(v)} disabled={moving}>
                  <SelectTrigger className="min-w-0 flex-1" aria-label={`Managerul lui ${artist.name}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_MANAGER}>Fără manager</SelectItem>
                    {list.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                        {m.focus ? ` · ${m.focus}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {moving && <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />}
              </div>
            )}
          </div>
        )}

        {error && (
          <p className="rounded-lg border border-destructive/50 p-3 text-sm text-destructive">
            {error}
          </p>
        )}

        {result && <CodeReveal code={result.code} link={result.link} title={`Codul de acces pentru ${artist.name}`} />}

        <DialogFooter>
          {result ? (
            <>
              <Button variant="outline" onClick={onClose}>
                Gata
              </Button>
              <Button onClick={() => void copyText(result.code, "Codul e copiat")}>
                <Copy /> Copiază codul
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={onClose}>
              Închide
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RemoveDialog({ account, name, onClose, onDone }: { account: Account; name?: string; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const who = account.role === "manager" ? `Contul vechi de manager al lui ${name ?? "artist"}` : (name ?? "Artistul");

  async function remove() {
    setBusy(true);
    try {
      await adminFetch("/api/admin/accounts", { method: "DELETE", body: JSON.stringify({ userId: account.id }) });
      toast.success("Accesul a fost scos");
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nu am putut scoate accesul");
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Scoți accesul?</DialogTitle>
          <DialogDescription>{who} nu se mai poate conecta, iar codul nu mai merge. Label-ul îi poate da oricând acces din nou.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Renunță
          </Button>
          <Button variant="destructive" onClick={() => void remove()} disabled={busy}>
            {busy ? "Se scoate…" : "Scoate accesul"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
