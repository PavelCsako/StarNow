"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, ImagePlus, KeyRound, Loader2, Plus, Search, Trash2, X } from "lucide-react";
import { refreshManagerArtists } from "@/components/auth/use-artist-scope";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { adminFetch } from "@/lib/accounts";
import { MANAGERS_SQL_MISSING, fetchManagers, isManagersSqlMissing, type ManagerCodeResult, type ManagerEntry } from "@/lib/managers";
import { cn } from "@/lib/utils";
import { CodeReveal, codeLink, copyText, formatLogin } from "./code-reveal";
import { ArtistAvatar, ManagerAvatar, type RosterArtist } from "./roster";
import { FictionalBadge } from "./viz";
import { plural } from "./viz-theme";

// Label → Acces → Managerii: cardurile managerilor Global Records, cu artiștii pe care îi coordonează.
// Un artist tras pe cardul unui manager trece la el; „Cod de acces” îi dă managerului contul lui;
// „Manager nou” adaugă unul (nume, rost, poză, artiști). Managerii demo sunt fictivi.

export type ManagersState = {
  list: ManagerEntry[];
  /** Tabelele de manageri nu există încă (auth.sql nerulat). */
  sqlMissing: boolean;
  error: string | null;
  /** true = lista vine din API-ul label-ului (cu conturile managerilor). */
  withAccounts: boolean;
};

const FOCUS_SUGGESTIONS = ["Pop internațional", "Dance & DJ", "Urban & hip-hop", "Trupe & live", "Artiști noi", "Turnee & evenimente"];
const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

async function fetchManagerState(withAccounts: boolean): Promise<ManagersState> {
  if (withAccounts) {
    try {
      const r = await adminFetch<{ managers: ManagerEntry[] }>("/api/admin/managers");
      return { list: r.managers, sqlMissing: false, error: null, withAccounts: true };
    } catch (e) {
      const message = e instanceof Error ? e.message : "Nu am putut citi managerii";
      const missing = message === MANAGERS_SQL_MISSING || isManagersSqlMissing(message);
      return { list: [], sqlMissing: missing, error: missing ? null : message, withAccounts: true };
    }
  }
  // Fără sesiunea label-ului: doar lista publică, fără conturi.
  const r = await fetchManagers();
  return { list: r.managers.map((m) => ({ ...m, account: null })), sqlMissing: r.sqlMissing, error: r.error, withAccounts: false };
}

/** Managerii (cu artiștii și conturile lor) și mutarea unui artist de la un manager la altul. */
export function useManagers(token: string | null) {
  const [state, setState] = useState<ManagersState | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void fetchManagerState(Boolean(token)).then((s) => {
      if (!cancelled) setState(s);
    });
    return () => {
      cancelled = true;
    };
  }, [tick, token]);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  /** Artistul trece la managerul dat (managerId null = rămâne fără manager). */
  const assign = useCallback(
    async (artist: Pick<RosterArtist, "id" | "name">, managerId: string | null) => {
      const list = state?.list ?? [];
      const prev = list.find((m) => m.artist_ids.includes(artist.id)) ?? null;
      const next = managerId ? (list.find((m) => m.id === managerId) ?? null) : null;
      if ((prev?.id ?? null) === managerId) {
        if (prev) toast(`${artist.name} e deja la ${prev.name}`);
        return;
      }
      try {
        await adminFetch("/api/admin/managers", { method: "PATCH", body: JSON.stringify({ artistId: artist.id, managerId }) });
        setState((s) =>
          s && {
            ...s,
            list: s.list.map((m) => {
              const rest = m.artist_ids.filter((id) => id !== artist.id);
              return { ...m, artist_ids: m.id === managerId ? [...rest, artist.id] : rest };
            }),
          },
        );
        toast.success(next ? `${artist.name} trece la ${next.name}` : `${artist.name} nu mai e la ${prev?.name ?? "manager"}`);
        // Antetul zonei de manager (în același browser) citește din nou artiștii.
        for (const id of [prev?.id, managerId]) if (id) refreshManagerArtists(id);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Nu am putut muta artistul");
      }
    },
    [state],
  );

  return { state, reload, assign };
}

export function ManagersBoard({
  state,
  artists,
  canEdit,
  dragType,
  dragging,
  onDragState,
  onAssign,
  onChanged,
}: {
  state: ManagersState | null;
  artists: readonly RosterArtist[];
  /** Doar label-ul conectat poate schimba ceva. */
  canEdit: boolean;
  dragType: string;
  dragging: boolean;
  onDragState: (dragging: boolean) => void;
  onAssign: (artist: RosterArtist, managerId: string | null) => Promise<void>;
  onChanged: () => void;
}) {
  const byId = useMemo(() => new Map(artists.map((a) => [a.id, a])), [artists]);
  const [over, setOver] = useState<string | null>(null);
  const [codeFor, setCodeFor] = useState<ManagerEntry | null>(null);
  const [deleteFor, setDeleteFor] = useState<ManagerEntry | null>(null);
  const [creating, setCreating] = useState(false);

  function onDrop(e: React.DragEvent, manager: ManagerEntry) {
    e.preventDefault();
    setOver(null);
    onDragState(false);
    const artist = byId.get(e.dataTransfer.getData(dragType));
    if (!artist) return;
    if (!canEdit) {
      toast.error("Intră cu contul label-ului ca să muți artiștii");
      return;
    }
    void onAssign(artist, manager.id);
  }

  return (
    <section className="flex flex-col gap-4 rounded-[20px] border border-role-manager/30 bg-card p-4 sm:p-5">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-xl font-semibold">Managerii Global Records</h2>
          <FictionalBadge>Managerii demo sunt fictivi: nume inventate, fără poze reale</FictionalBadge>
        </div>
        <p className="text-sm text-muted-foreground">
          Fiecare manager coordonează mai mulți artiști și se ocupă de fan page-urile lor: aprobări, drop-uri, rezultate. Trage un artist pe cardul unui manager
          ca să treacă la el, sau apasă pe poza artistului și alege „Managerul lui”.
        </p>
      </div>

      {!state ? (
        <p className="text-sm text-muted-foreground">Se încarcă managerii…</p>
      ) : state.sqlMissing ? (
        <p className="rounded-xl border border-role-manager/40 bg-role-manager/10 p-4 text-sm">
          Rulează din nou supabase/auth.sql în Supabase → SQL Editor ca să apară managerii.
        </p>
      ) : state.error ? (
        <p className="rounded-xl border border-destructive/50 p-4 text-sm text-destructive">{state.error}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {state.list.map((m) => {
            const list = m.artist_ids.map((id) => byId.get(id)).filter((a): a is RosterArtist => Boolean(a));
            return (
              <li
                key={m.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (over !== m.id) setOver(m.id);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
                }}
                onDrop={(e) => onDrop(e, m)}
                className={cn(
                  "relative flex min-w-0 flex-col gap-4 overflow-hidden rounded-[24px] border border-role-manager/40 bg-linear-to-br from-role-manager/15 via-card to-card p-4 transition-all duration-200",
                  over === m.id ? "scale-[1.01] border-role-manager ring-2 ring-role-manager" : dragging && "border-dashed border-role-manager",
                )}
              >
                <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-role-manager" />
                <div className="flex items-start gap-3">
                  <ManagerAvatar manager={m} size={64} className="ring-2 ring-role-manager ring-offset-2 ring-offset-card" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-heading text-lg leading-tight font-semibold">{m.name}</p>
                    <p className="truncate text-sm font-medium text-role-manager">{m.focus ?? "Fără rost ales"}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full border border-role-manager/40 bg-role-manager/10 px-2 py-0.5 text-[11px] leading-4 font-medium">
                        {plural(list.length, "artist", "artiști")}
                      </span>
                      {m.demo && (
                        <span className="rounded-full border border-foreground/30 px-2 py-0.5 text-[11px] leading-4 font-medium" title="Manager inventat pentru demo">
                          Demo · fictiv
                        </span>
                      )}
                    </div>
                  </div>
                  {canEdit && (
                    <Button size="icon-sm" variant="ghost" aria-label={`Șterge managerul ${m.name}`} title="Șterge managerul" onClick={() => setDeleteFor(m)}>
                      <Trash2 />
                    </Button>
                  )}
                </div>

                {list.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-role-manager/40 px-3 py-3 text-center text-xs text-muted-foreground">
                    Trage aici artiștii pe care îi coordonează.
                  </p>
                ) : (
                  <ul className="flex flex-wrap gap-1.5">
                    {list.map((a) => (
                      <li
                        key={a.id}
                        draggable={canEdit}
                        onDragStart={(e) => {
                          e.dataTransfer.setData(dragType, a.id);
                          e.dataTransfer.effectAllowed = "copyMove";
                          onDragState(true);
                        }}
                        onDragEnd={() => onDragState(false)}
                        className={cn("flex max-w-full min-w-0 items-center gap-1.5 rounded-full border border-line bg-card py-0.5 pr-1 pl-0.5", canEdit && "cursor-grab")}
                      >
                        <ArtistAvatar artist={a} size={26} />
                        <span className="min-w-0 truncate text-xs font-medium">{a.name}</span>
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => void onAssign(a, null)}
                            aria-label={`Scoate-l pe ${a.name} de la ${m.name}`}
                            title={`Scoate de la ${m.name}`}
                            className="flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <X className="size-3" />
                          </button>
                        ) : (
                          <span className="w-1" />
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {state.withAccounts && (
                  <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-role-manager/20 pt-3">
                    <p className="min-w-0 flex-1 basis-36 text-xs text-muted-foreground">
                      {m.account ? (
                        <>
                          <span className="font-medium text-foreground">Cont activ</span> · ultima intrare: {formatLogin(m.account.last_sign_in_at)}
                        </>
                      ) : (
                        "Fără cont încă"
                      )}
                    </p>
                    <Button size="sm" variant="outline" className="border-role-manager/50 hover:bg-role-manager/10" onClick={() => setCodeFor(m)}>
                      <KeyRound /> {m.account ? "Cod nou" : "Cod de acces"}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}

          <li className="min-w-0">
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => setCreating(true)}
              className="flex size-full min-h-44 flex-col items-center justify-center gap-2 rounded-[24px] border-2 border-dashed border-role-manager/40 p-4 text-center text-role-manager transition-colors hover:bg-role-manager/10 focus-visible:bg-role-manager/10 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="flex size-12 items-center justify-center rounded-full border-2 border-dashed border-current">
                <Plus className="size-6" />
              </span>
              <span className="font-heading text-lg font-semibold">Manager nou</span>
              <span className="text-xs text-muted-foreground">Nume, rost, poză și artiștii pe care îi coordonează</span>
            </button>
          </li>
        </ul>
      )}

      {codeFor && <ManagerCodeDialog key={codeFor.id} manager={codeFor} onClose={() => setCodeFor(null)} onGenerated={onChanged} />}
      {deleteFor && (
        <DeleteManagerDialog
          key={deleteFor.id}
          manager={deleteFor}
          onClose={() => setDeleteFor(null)}
          onDone={() => {
            setDeleteFor(null);
            onChanged();
          }}
        />
      )}
      {creating && state && (
        <NewManagerDialog
          artists={artists}
          managers={state.list}
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            onChanged();
          }}
        />
      )}
    </section>
  );
}

function ManagerCodeDialog({ manager, onClose, onGenerated }: { manager: ManagerEntry; onClose: () => void; onGenerated: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ code: string; link: string } | null>(null);
  const renew = Boolean(manager.account);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const r = await adminFetch<ManagerCodeResult>("/api/admin/managers/code", { method: "POST", body: JSON.stringify({ managerId: manager.id }) });
      setResult({ code: r.code, link: codeLink(r.code) });
      toast.success(r.renewed ? `Cod nou pentru ${manager.name}. Cel vechi nu mai merge.` : `Label-ul i-a dat acces lui ${manager.name}`);
      refreshManagerArtists(manager.id);
      onGenerated();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Nu am putut genera codul";
      setError(message);
      toast.error(message, { duration: /auth\.sql/.test(message) ? 15000 : 5000 });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{result ? "Codul de manager" : renew ? "Cod nou de manager" : "Cod de acces pentru manager"}</DialogTitle>
          <DialogDescription>
            {result
              ? `Pentru ${manager.name}. Trimite-i codul pe privat sau lasă-l să scaneze QR-ul. Codul e ca o parolă: cine îl are intră în cont.`
              : renew
                ? `Contul există deja. Un cod nou îl înlocuiește pe cel vechi, care nu mai merge.`
                : `Managerul intră doar cu un cod, fără email și parolă, și vede fan page-urile tuturor artiștilor lui.`}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3">
          <ManagerAvatar manager={manager} size={56} className="ring-2 ring-role-manager ring-offset-2 ring-offset-popover" />
          <div className="min-w-0">
            <p className="truncate text-lg font-medium">{manager.name}</p>
            <p className="truncate text-sm text-role-manager">{manager.focus ?? "Manager"}</p>
          </div>
        </div>

        {error && <p className="rounded-lg border border-destructive/50 p-3 text-sm text-destructive">{error}</p>}
        {result && <CodeReveal code={result.code} link={result.link} title={`Codul de acces pentru ${manager.name}`} accent="border-role-manager/60" />}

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
            <Button onClick={() => void generate()} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <KeyRound />}
              {renew ? "Generează un cod nou" : "Generează codul de acces"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteManagerDialog({ manager, onClose, onDone }: { manager: ManagerEntry; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    try {
      await adminFetch("/api/admin/managers", { method: "DELETE", body: JSON.stringify({ managerId: manager.id }) });
      toast.success(`${manager.name} nu mai e manager`);
      refreshManagerArtists(manager.id);
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nu am putut șterge managerul");
      setBusy(false);
    }
  }

  const count = manager.artist_ids.length;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ștergi managerul?</DialogTitle>
          <DialogDescription>
            {manager.name} dispare din StarNow{manager.account ? ", contul lui nu mai merge" : ""}
            {count ? `, iar ${count === 1 ? "artistul lui rămâne" : `cei ${plural(count, "artist", "artiști")} ai lui rămân`} fără manager.` : "."}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Renunță
          </Button>
          <Button variant="destructive" onClick={() => void remove()} disabled={busy}>
            {busy ? "Se șterge…" : "Șterge managerul"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Nu am putut citi poza"));
    reader.readAsDataURL(file);
  });
}

function NewManagerDialog({
  artists,
  managers,
  onClose,
  onCreated,
}: {
  artists: readonly RosterArtist[];
  managers: readonly ManagerEntry[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [focus, setFocus] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const managerOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of managers) for (const id of m.artist_ids) map.set(id, m.name);
    return map;
  }, [managers]);
  const q = query.trim().toLowerCase();
  const visible = q ? artists.filter((a) => a.name.toLowerCase().includes(q)) : artists;

  async function onPhoto(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      setError("Poza trebuie să fie JPG, PNG sau WebP.");
      return;
    }
    if (file.size > PHOTO_MAX_BYTES) {
      setError("Poza e prea mare (maximum 2 MB).");
      return;
    }
    try {
      setPhoto(await readAsDataUrl(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nu am putut citi poza");
    }
  }

  function toggle(id: string) {
    setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError("Scrie numele managerului.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await adminFetch<{ manager: ManagerEntry }>("/api/admin/managers", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), focus: focus.trim() || undefined, photo: photo ?? undefined, artistIds: picked }),
      });
      toast.success(`${r.manager.name} e acum manager la Global Records`);
      // Managerii de la care au plecat artiștii aleși își citesc din nou lista.
      const affected = new Set([r.manager.id, ...managers.filter((m) => m.artist_ids.some((id) => picked.includes(id))).map((m) => m.id)]);
      for (const id of affected) refreshManagerArtists(id);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nu am putut adăuga managerul");
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Manager nou</DialogTitle>
          <DialogDescription>Un manager Global Records coordonează mai mulți artiști. Îi dai apoi un cod de acces de pe cardul lui.</DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void submit(e)} className="flex min-w-0 flex-col gap-4">
          <div className="flex items-center gap-4">
            <label className="group relative shrink-0 cursor-pointer" title="Alege o poză">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt="Poza managerului" className="size-20 rounded-full object-cover ring-2 ring-role-manager ring-offset-2 ring-offset-popover" />
              ) : name.trim() ? (
                <ManagerAvatar manager={{ name, photo_url: null }} size={80} className="ring-2 ring-role-manager ring-offset-2 ring-offset-popover" />
              ) : (
                <span className="flex size-20 items-center justify-center rounded-full border-2 border-dashed border-role-manager/50 text-role-manager">
                  <ImagePlus className="size-7" />
                </span>
              )}
              <input type="file" accept={PHOTO_TYPES.join(",")} className="sr-only" onChange={(e) => void onPhoto(e.target.files?.[0])} />
            </label>
            <div className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
              <span>Poza în cerculeț (opțională): JPG, PNG sau WebP, maximum 2 MB.</span>
              {photo && (
                <button type="button" onClick={() => setPhoto(null)} className="w-fit text-role-manager underline-offset-4 hover:underline">
                  Scoate poza
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="mgr-name" className="text-sm font-medium">
              Nume
            </label>
            <Input id="mgr-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Prenume Nume" maxLength={60} required autoFocus />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="mgr-focus" className="text-sm font-medium">
              Rostul lui la label
            </label>
            <Input id="mgr-focus" value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="de ex. Pop internațional" maxLength={60} />
            <div className="flex flex-wrap gap-1.5">
              {FOCUS_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setFocus(s)}
                  aria-pressed={focus === s}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs transition-colors",
                    focus === s ? "border-role-manager bg-role-manager text-role-manager-ink" : "border-role-manager/40 hover:bg-role-manager/10",
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="text-sm font-medium">
              Artiștii lui <span className="font-normal text-muted-foreground">(opțional{picked.length ? `, ${plural(picked.length, "ales", "aleși")}` : ""})</span>
            </p>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Caută un artist" className="pl-8" aria-label="Caută un artist" />
            </div>
            <ul className="grid max-h-56 grid-cols-1 gap-1 overflow-y-auto rounded-xl border border-line p-1 min-[420px]:grid-cols-2">
              {visible.map((a) => {
                const on = picked.includes(a.id);
                const now = managerOf.get(a.id);
                return (
                  <li key={a.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => toggle(a.id)}
                      aria-pressed={on}
                      className={cn(
                        "flex w-full min-w-0 items-center gap-2 rounded-lg border px-1.5 py-1 text-left transition-colors",
                        on ? "border-role-manager bg-role-manager/15" : "border-transparent hover:bg-muted/50",
                      )}
                    >
                      <ArtistAvatar artist={a} size={28} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm">{a.name}</span>
                        {now && <span className="block truncate text-[11px] text-muted-foreground">acum la {now}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
              {visible.length === 0 && <li className="p-2 text-xs text-muted-foreground">Niciun artist găsit.</li>}
            </ul>
            {picked.some((id) => managerOf.has(id)) && (
              <p className="text-xs text-muted-foreground">Artiștii care au deja manager trec la cel nou.</p>
            )}
          </div>

          {error && <p className="rounded-lg border border-destructive/50 p-3 text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              Renunță
            </Button>
            <Button type="submit" disabled={busy || name.trim().length < 2}>
              {busy ? <Loader2 className="animate-spin" /> : <Plus />} Adaugă managerul
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
