"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Clapperboard, Copy, KeyRound, Loader2, RefreshCw, Search, Trash2, Users } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { adminFetch, type Account, type CodeResult, type CodeRole } from "@/lib/accounts";
import { isCodeAccount } from "@/lib/access-code";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { ArtistAvatar, RosterGrid, accessByArtist, type RosterArtist } from "./roster";

// Label → Acces: label-ul dă acces artiștilor și managerilor lor.
// Trage un artist pe „Cont de artist” (face videoclipurile) sau pe „Cont de manager” (se ocupă de fan page-uri),
// ori apasă pe poza lui și alege. Primești un cod de acces (text + QR), pe care îl trimiți pe privat.
// „Cod nou” îl înlocuiește pe cel vechi; „Scoate accesul” șterge contul.

type Loaded = { artists: RosterArtist[]; sqlMissing: boolean; error: string | null; accounts: Account[]; accountsError: string | null };

const DRAG_TYPE = "text/starnow-artist";

const ROLE = {
  artist: {
    title: "Cont de artist",
    text: "Artistul face videoclipurile: piesa, filmările, clipurile.",
    icon: Clapperboard,
    pill: "border-role-artist/50 bg-role-artist/10 text-role-artist",
    drop: "border-role-artist/50 text-role-artist",
    over: "scale-[1.01] border-role-artist bg-role-artist/15",
  },
  manager: {
    title: "Cont de manager",
    text: "Managerul se ocupă de fan page-uri: aprobări, drop-uri, rezultate.",
    icon: Users,
    pill: "border-role-manager/50 bg-role-manager/10 text-role-manager",
    drop: "border-role-manager/50 text-role-manager",
    over: "scale-[1.01] border-role-manager bg-role-manager/15",
  },
} as const;

/** „INNA” sau „managerul lui INNA”: pentru cine e codul. */
const whoFor = (role: CodeRole, name: string) => (role === "artist" ? name : `managerul lui ${name}`);

async function fetchAll(withAccounts: boolean): Promise<Loaded> {
  const out: Loaded = { artists: [], sqlMissing: false, error: null, accounts: [], accountsError: null };
  if (!supabase) return { ...out, error: "Supabase nu e configurat." };
  const res = await supabase.from("artists").select("id, name, slug, image_url, profile_url, label").order("name");
  if (res.error) {
    if (/column|schema cache/i.test(res.error.message)) out.sqlMissing = true;
    else out.error = res.error.message;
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

function formatLogin(iso: string | null) {
  if (!iso) return "încă nu a intrat";
  return new Date(iso).toLocaleString("ro-RO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

async function copyText(text: string, ok: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(ok);
  } catch {
    toast.error("Nu am putut copia");
  }
}

function RolePill({ role }: { role: CodeRole }) {
  return (
    <span className={cn("rounded-full border px-2 py-0.5 text-xs font-medium", ROLE[role].pill)}>{role === "artist" ? "Artist" : "Manager"}</span>
  );
}

type DialogState = { artist: RosterArtist; role: CodeRole | null };

export function AccessManager() {
  const { session } = useAuth();
  const token = session?.access_token ?? null;
  const [data, setData] = useState<Loaded | null>(null);
  const [tick, setTick] = useState(0);
  const [query, setQuery] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [over, setOver] = useState<CodeRole | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [removeFor, setRemoveFor] = useState<Account | null>(null);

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
  const byId = useMemo(() => new Map(artists.map((a) => [a.id, a])), [artists]);
  const access = useMemo(() => accessByArtist(accounts), [accounts]);
  const adminAccounts = accounts.filter((a) => a.role === "admin");
  // Conturile de artist și de manager, grupate pe artist (în ordinea numelui).
  const groups = useMemo(() => {
    const map = new Map<string, Account[]>();
    for (const acc of accounts) {
      if (acc.role === "admin") continue;
      const key = acc.artist_id ?? "?";
      map.set(key, [...(map.get(key) ?? []), acc]);
    }
    return [...map.entries()]
      .map(([id, list]) => ({ id, artist: byId.get(id), list }))
      .sort((a, b) => (a.artist?.name ?? "~").localeCompare(b.artist?.name ?? "~", "ro"));
  }, [accounts, byId]);

  const q = query.trim().toLowerCase();
  const visible = q ? artists.filter((a) => a.name.toLowerCase().includes(q)) : artists;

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

  function openDialog(artist: RosterArtist, role: CodeRole | null) {
    if (!token) {
      toast.error("Intră cu contul label-ului ca să dai acces");
      return;
    }
    setDialog({ artist, role });
  }

  function onDrop(e: React.DragEvent, role: CodeRole) {
    e.preventDefault();
    setOver(null);
    setDragging(false);
    const artist = byId.get(e.dataTransfer.getData(DRAG_TYPE));
    if (artist) openDialog(artist, role);
  }

  if (!data) return <p className="text-sm text-muted-foreground">Se încarcă…</p>;

  return (
    <>
      {data.sqlMissing && <p className="rounded-[20px] border border-line bg-card p-4 text-sm text-muted-foreground">Rulează supabase/auth.sql în Supabase.</p>}
      {data.error && <p className="rounded-xl border border-destructive/50 bg-card p-4 text-sm text-destructive">{data.error}</p>}
      {!token && (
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

        <div className="grid gap-3 sm:grid-cols-2">
          {(["artist", "manager"] as const).map((role) => {
            const r = ROLE[role];
            const Icon = r.icon;
            return (
              <div
                key={role}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(role);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
                }}
                onDrop={(e) => onDrop(e, role)}
                className={cn(
                  "flex items-center gap-3 rounded-xl border-2 border-dashed px-4 py-4 transition-all duration-200",
                  r.drop,
                  over === role ? r.over : dragging && "animate-pulse",
                )}
              >
                <Icon className="size-7 shrink-0" />
                <div className="min-w-0">
                  <p className="font-heading text-lg font-semibold">{r.title}</p>
                  <p className="text-sm text-muted-foreground">{r.text}</p>
                  <p className="text-xs text-muted-foreground">Trage aici un artist, sau apasă pe poza lui și alege.</p>
                </div>
              </div>
            );
          })}
        </div>

        {visible.length === 0 ? (
          <p className="text-sm text-muted-foreground">{artists.length ? "Niciun artist găsit." : "Nu există artiști în listă."}</p>
        ) : (
          <RosterGrid
            artists={visible}
            access={access}
            onPick={(a) => openDialog(a, null)}
            hint={(_, flags) => (flags?.artist || flags?.manager ? "Cod nou sau alt cont" : "Dă acces")}
            dragType={DRAG_TYPE}
            onDragState={(d) => {
              setDragging(d);
              if (!d) setOver(null);
            }}
          />
        )}
      </section>

      {token && (
        <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4 sm:p-5">
          <h2 className="font-heading text-xl font-semibold">Conturile artiștilor și ale managerilor</h2>
          {data.accountsError && <p className="text-sm text-destructive">{data.accountsError}</p>}
          {groups.length === 0 && !data.accountsError && <p className="text-sm text-muted-foreground">Label-ul nu a dat încă acces nimănui.</p>}
          <ul className="flex flex-col gap-2">
            {groups.map((g) => (
              <li key={g.id} className="flex flex-col gap-3 rounded-lg border border-line p-3 md:flex-row md:items-start">
                <div className="flex items-center gap-3 md:w-52">
                  <ArtistAvatar artist={g.artist ?? { name: "?", image_url: null }} size={44} />
                  <p className="min-w-0 truncate font-medium">{g.artist?.name ?? "Artist necunoscut"}</p>
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  {(["artist", "manager"] as const).map((role) => {
                    const list = g.list.filter((a) => a.role === role);
                    if (list.length === 0) {
                      return (
                        <div key={role} className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                          <span className="opacity-60">
                            <RolePill role={role} />
                          </span>
                          <span className="flex-1">Fără cont de {role}</span>
                          {g.artist && (
                            <Button size="sm" variant="ghost" onClick={() => g.artist && openDialog(g.artist, role)}>
                              <KeyRound /> Dă acces
                            </Button>
                          )}
                        </div>
                      );
                    }
                    return list.map((acc) => (
                      <div key={acc.id} className="flex flex-wrap items-center gap-2 text-sm">
                        <RolePill role={role} />
                        <div className="min-w-0 flex-1 basis-40">
                          <p className="truncate">{isCodeAccount(acc.email) ? "Intră cu cod de acces" : acc.email}</p>
                          <p className="text-xs text-muted-foreground">Ultima conectare: {formatLogin(acc.last_sign_in_at)}</p>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" disabled={!g.artist} onClick={() => g.artist && openDialog(g.artist, role)}>
                            <KeyRound /> Cod nou
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setRemoveFor(acc)}>
                            <Trash2 /> Scoate accesul
                          </Button>
                        </div>
                      </div>
                    ));
                  })}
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
        <CodeDialog
          key={dialog.artist.id}
          artist={dialog.artist}
          initialRole={dialog.role}
          has={access.get(dialog.artist.id) ?? { artist: false, manager: false }}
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

function CodeDialog({
  artist,
  initialRole,
  has,
  onClose,
  onGenerated,
}: {
  artist: RosterArtist;
  initialRole: CodeRole | null;
  has: { artist: boolean; manager: boolean };
  onClose: () => void;
  onGenerated: () => void;
}) {
  const [role, setRole] = useState<CodeRole | null>(initialRole);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ code: string; link: string; role: CodeRole } | null>(null);

  async function generate(forRole: CodeRole) {
    setBusy(true);
    setError(null);
    try {
      const r = await adminFetch<CodeResult>("/api/admin/accounts", {
        method: "POST",
        body: JSON.stringify({ artistId: artist.id, role: forRole }),
      });
      // QR-ul deschide pagina de login cu codul completat (după #, deci nu ajunge în log-urile serverului).
      setResult({ code: r.code, link: `${window.location.origin}/login#cod=${encodeURIComponent(r.code)}`, role: forRole });
      const who = whoFor(forRole, artist.name);
      toast.success(r.renewed ? `Cod nou pentru ${who}. Cel vechi nu mai merge.` : `Label-ul i-a dat acces lui ${who}`);
      onGenerated();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Nu am putut genera codul";
      setError(message);
      toast.error(message, { duration: /auth\.sql/.test(message) ? 15000 : 5000 });
    } finally {
      setBusy(false);
    }
  }

  const renew = role ? has[role] : false;
  const title = result
    ? `Codul de ${result.role === "artist" ? "artist" : "manager"}`
    : role
      ? `${renew ? "Cod nou" : "Dă acces"}: ${ROLE[role].title.toLowerCase()}`
      : "Ce acces îi dai?";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {result
              ? `Pentru ${whoFor(result.role, artist.name)}. Trimite-i codul pe privat sau lasă-l să scaneze QR-ul. Codul e ca o parolă: cine îl are intră în cont.`
              : role
                ? renew
                  ? `Contul există deja. Un cod nou pentru ${whoFor(role, artist.name)} îl înlocuiește pe cel vechi, care nu mai merge.`
                  : `${ROLE[role].text} Intră doar cu un cod, fără email și parolă.`
                : `Label-ul alege ce cont primește ${artist.name}. Fiecare intră cu codul lui.`}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3">
          <ArtistAvatar artist={artist} size={56} />
          <div className="min-w-0">
            <p className="truncate text-lg font-medium">{(result?.role ?? role) === "manager" ? `Managerul lui ${artist.name}` : artist.name}</p>
            {(result?.role ?? role) && <RolePill role={(result?.role ?? role) as CodeRole} />}
          </div>
        </div>

        {!role && !result && (
          <div className="grid gap-2">
            {(["artist", "manager"] as const).map((r) => {
              const Icon = ROLE[r].icon;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={cn("flex items-start gap-3 rounded-xl border p-3 text-left transition-colors hover:bg-muted/40", ROLE[r].drop)}
                >
                  <Icon className="mt-0.5 size-5 shrink-0" />
                  <span className="min-w-0">
                    <span className="block font-medium">{ROLE[r].title}</span>
                    <span className="block text-sm text-muted-foreground">{ROLE[r].text}</span>
                    <span className="block text-xs text-muted-foreground">{has[r] ? "Are deja cont: primește un cod nou." : "Fără cont încă."}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {error && (
          <p className="rounded-lg border border-destructive/50 p-3 text-sm text-destructive">
            {error}
            {/auth\.sql/.test(error) && <span className="mt-1 block text-muted-foreground">Rulează supabase/auth.sql în Supabase → SQL Editor, apoi încearcă din nou.</span>}
          </p>
        )}

        {result && (
          <div className="flex flex-col items-center gap-3">
            <p className="w-full rounded-lg border border-role-label/60 bg-muted px-3 py-3 text-center font-mono text-xl font-semibold tracking-wider break-all select-all">
              {result.code}
            </p>
            <div className="rounded-xl bg-white p-2">
              <QRCodeSVG value={result.link} size={168} marginSize={1} title={`Codul de acces pentru ${whoFor(result.role, artist.name)}`} />
            </div>
            <p className="text-center text-xs text-muted-foreground">Scanat cu telefonul, QR-ul îl conectează direct.</p>
          </div>
        )}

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
          ) : role ? (
            <>
              {!initialRole && (
                <Button variant="ghost" onClick={() => setRole(null)} disabled={busy}>
                  <ArrowLeft /> Alt cont
                </Button>
              )}
              <Button onClick={() => void generate(role)} disabled={busy}>
                {busy ? <Loader2 className="animate-spin" /> : <KeyRound />}
                {renew ? "Generează un cod nou" : "Generează codul de acces"}
              </Button>
            </>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RemoveDialog({ account, name, onClose, onDone }: { account: Account; name?: string; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const who = account.role === "manager" ? `Managerul lui ${name ?? "artist"}` : (name ?? "Artistul");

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
