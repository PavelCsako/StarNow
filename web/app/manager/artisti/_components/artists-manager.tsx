"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, KeyRound, Loader2, RefreshCw, Search, Trash2, UserPlus } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { adminFetch, type Account } from "@/lib/accounts";
import { isCodeAccount } from "@/lib/access-code";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

// Manager → Artiști: roster-ul Global Records și accesul artiștilor.
// Managerul trage un artist pe „Dă acces” (sau apasă pe el) și primește un cod de acces, pe care i-l trimite
// artistului (text sau QR). Artistul intră doar cu codul. „Cod nou” îl înlocuiește pe cel vechi.

type Artist = {
  id: string;
  name: string;
  slug: string | null;
  image_url: string | null;
  profile_url: string | null;
  label: string | null;
  synced_at: string | null;
};

type Loaded = { artists: Artist[]; sqlMissing: boolean; error: string | null; accounts: Account[]; accountsError: string | null };

const DRAG_TYPE = "text/starnow-artist";

// Interogări fără setState: se apelează din efect și din handlere.
async function fetchAll(withAccounts: boolean): Promise<Loaded> {
  const out: Loaded = { artists: [], sqlMissing: false, error: null, accounts: [], accountsError: null };
  if (!supabase) return { ...out, error: "Supabase nu e configurat." };
  const res = await supabase.from("artists").select("id, name, slug, image_url, profile_url, label, synced_at").order("name");
  if (res.error) {
    if (/column|schema cache/i.test(res.error.message)) out.sqlMissing = true;
    else out.error = res.error.message;
  } else {
    out.artists = (res.data ?? []) as Artist[];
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

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
}

function Avatar({ artist, size = 80 }: { artist: Pick<Artist, "name" | "image_url">; size?: number }) {
  const style = { width: size, height: size };
  if (artist.image_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={artist.image_url} alt={artist.name} style={style} className="shrink-0 rounded-full object-cover" draggable={false} />
    );
  }
  return (
    <span style={{ ...style, fontSize: size / 3 }} className="flex shrink-0 items-center justify-center rounded-full bg-muted font-medium text-muted-foreground">
      {initials(artist.name)}
    </span>
  );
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

export function ArtistsManager() {
  const { session } = useAuth();
  const token = session?.access_token ?? null;
  const [data, setData] = useState<Loaded | null>(null);
  const [tick, setTick] = useState(0);
  const [query, setQuery] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [overDrop, setOverDrop] = useState(false);
  const [codeFor, setCodeFor] = useState<Artist | null>(null);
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
  const accounts = data?.accounts ?? [];
  const artistAccounts = accounts.filter((a) => a.role === "artist");
  const adminAccounts = accounts.filter((a) => a.role === "admin");
  const byArtist = useMemo(() => new Map(artists.map((a) => [a.id, a])), [artists]);
  const withAccount = new Set(artistAccounts.map((a) => a.artist_id));
  const visible = artists.filter((a) => a.name.toLowerCase().includes(query.trim().toLowerCase()));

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

  function openCode(artist: Artist) {
    if (!token) {
      toast.error("Conectează-te ca admin ca să dai acces");
      return;
    }
    setCodeFor(artist);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setOverDrop(false);
    const artist = byArtist.get(e.dataTransfer.getData(DRAG_TYPE));
    if (artist) openCode(artist);
  }

  if (!data) return <p className="text-sm text-muted-foreground">Se încarcă…</p>;

  return (
    <>
      {data.sqlMissing && (
        <p className="rounded-xl border border-line bg-card p-4 text-sm text-muted-foreground">Rulează supabase/auth.sql în Supabase.</p>
      )}
      {data.error && <p className="rounded-xl border border-destructive/50 bg-card p-4 text-sm text-destructive">{data.error}</p>}
      {!token && (
        <p className="rounded-xl border border-line bg-card p-4 text-sm text-muted-foreground">
          Conectează-te ca admin ca să dai acces.{" "}
          <Link href="/login" className="text-brand underline-offset-4 hover:underline">
            Mergi la autentificare
          </Link>
        </p>
      )}

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 basis-48">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Caută un artist" className="pl-8" />
          </div>
          <Button variant="outline" onClick={() => void sync()} disabled={syncing}>
            <RefreshCw className={cn(syncing && "animate-spin")} /> Actualizează lista de pe globalrecords.com
          </Button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setOverDrop(true);
          }}
          onDragLeave={() => setOverDrop(false)}
          onDrop={onDrop}
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-5 text-center text-sm transition-all duration-200",
            overDrop ? "scale-[1.01] border-brand bg-brand/15 text-brand" : "border-line text-muted-foreground",
          )}
        >
          <UserPlus className="size-5 shrink-0" />
          <span>Dă acces: trage aici un artist (sau apasă pe poza lui)</span>
        </div>

        {visible.length === 0 ? (
          <p className="text-sm text-muted-foreground">{artists.length ? "Niciun artist găsit." : "Nu există artiști în listă."}</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
            {visible.map((a) => {
              const has = withAccount.has(a.id);
              return (
                <li key={a.id} className="min-w-0">
                  <button
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(DRAG_TYPE, a.id);
                      e.dataTransfer.effectAllowed = "copy";
                    }}
                    onClick={() => openCode(a)}
                    title={has ? `${a.name}: are acces. Apasă pentru un cod nou.` : `${a.name}: trage pe „Dă acces” sau apasă`}
                    className="group flex w-full cursor-grab flex-col items-center gap-1.5 rounded-xl p-2 text-center outline-none transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 active:cursor-grabbing"
                  >
                    <span
                      className={cn(
                        "relative rounded-full p-0.5 ring-2 transition-all duration-200 ease-out",
                        "group-hover:-translate-y-1 group-hover:scale-110 group-hover:shadow-[0_8px_28px_-6px_var(--brand)]",
                        "group-focus-visible:-translate-y-1 group-focus-visible:scale-110 group-active:scale-95",
                        has ? "ring-brand" : "ring-transparent group-hover:ring-brand/60 group-focus-visible:ring-brand/60",
                      )}
                    >
                      <Avatar artist={a} />
                      {has && (
                        <span className="absolute -right-0.5 bottom-0 flex size-5 items-center justify-center rounded-full bg-brand text-background">
                          <Check className="size-3.5" />
                        </span>
                      )}
                    </span>
                    <span className="w-full truncate text-sm transition-colors group-hover:text-brand">{a.name}</span>
                    <span className="text-[11px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                      {has ? "Cod nou" : "Dă acces"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {token && (
        <section className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4">
          <h2 className="font-heading text-xl font-semibold">Conturile artiștilor</h2>
          {data.accountsError && <p className="text-sm text-destructive">{data.accountsError}</p>}
          {artistAccounts.length === 0 && !data.accountsError && (
            <p className="text-sm text-muted-foreground">Niciun artist nu are încă acces.</p>
          )}
          <ul className="flex flex-col gap-2">
            {artistAccounts.map((acc) => {
              const artist = acc.artist_id ? byArtist.get(acc.artist_id) : undefined;
              return (
                <li key={acc.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-line p-3">
                  <Avatar artist={artist ?? { name: acc.email, image_url: null }} size={44} />
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="truncate font-medium">{artist?.name ?? "Artist necunoscut"}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {isCodeAccount(acc.email) ? "Intră cu cod de acces" : acc.email}
                    </p>
                    <p className="text-xs text-muted-foreground">Ultima conectare: {formatLogin(acc.last_sign_in_at)}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" disabled={!artist} onClick={() => artist && setCodeFor(artist)}>
                      <KeyRound /> Cod nou
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setRemoveFor(acc)}>
                      <Trash2 /> Scoate accesul
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          {adminAccounts.length > 0 && (
            <p className="text-xs text-muted-foreground">Admini: {adminAccounts.map((a) => a.email).join(", ")}</p>
          )}
        </section>
      )}

      {codeFor && (
        <CodeDialog
          key={codeFor.id}
          artist={codeFor}
          hasAccess={withAccount.has(codeFor.id)}
          onClose={() => setCodeFor(null)}
          onGenerated={reload}
        />
      )}
      {removeFor && (
        <RemoveDialog
          key={removeFor.id}
          account={removeFor}
          name={removeFor.artist_id ? byArtist.get(removeFor.artist_id)?.name : undefined}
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
  hasAccess,
  onClose,
  onGenerated,
}: {
  artist: Artist;
  hasAccess: boolean;
  onClose: () => void;
  onGenerated: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);

  async function generate() {
    setBusy(true);
    try {
      const r = await adminFetch<{ code: string; renewed: boolean }>("/api/admin/accounts", {
        method: "POST",
        body: JSON.stringify({ artistId: artist.id }),
      });
      setCode(r.code);
      // QR-ul deschide pagina de login cu codul completat (după #, deci nu ajunge în log-urile serverului).
      setLink(`${window.location.origin}/login#cod=${encodeURIComponent(r.code)}`);
      toast.success(r.renewed ? `Cod nou pentru ${artist.name}. Cel vechi nu mai merge.` : `${artist.name} are acces`);
      onGenerated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nu am putut genera codul");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{code ? "Codul de acces" : hasAccess ? "Cod nou de acces" : "Dă acces artistului"}</DialogTitle>
          <DialogDescription>
            {code
              ? "Trimite-i codul pe privat sau lasă-l să scaneze QR-ul de pe ecran. Codul e ca o parolă: cine îl are intră în contul artistului."
              : hasAccess
                ? "Artistul are deja acces. Un cod nou îl înlocuiește pe cel vechi, care nu mai merge."
                : "Artistul intră în StarNow doar cu un cod, fără email și parolă."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3">
          <Avatar artist={artist} size={56} />
          <p className="min-w-0 truncate text-lg font-medium">{artist.name}</p>
        </div>

        {code ? (
          <div className="flex flex-col items-center gap-3">
            <p className="w-full select-all rounded-lg border border-brand/60 bg-muted px-3 py-3 text-center font-mono text-xl font-semibold tracking-wider break-all">
              {code}
            </p>
            {link && (
              <div className="rounded-xl bg-white p-2">
                <QRCodeSVG value={link} size={168} marginSize={1} title={`Codul de acces pentru ${artist.name}`} />
              </div>
            )}
            <p className="text-center text-xs text-muted-foreground">Scanat cu telefonul, QR-ul îl conectează direct.</p>
          </div>
        ) : null}

        <DialogFooter>
          {code ? (
            <>
              <Button variant="outline" onClick={onClose}>
                Gata
              </Button>
              <Button onClick={() => void copyText(code, "Codul e copiat")}>
                <Copy /> Copiază codul
              </Button>
            </>
          ) : (
            <Button onClick={() => void generate()} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <KeyRound />}
              {hasAccess ? "Generează un cod nou" : "Generează codul de acces"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RemoveDialog({
  account,
  name,
  onClose,
  onDone,
}: {
  account: Account;
  name?: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);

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
          <DialogDescription>
            {name ?? "Artistul"} nu se mai poate conecta, iar codul lui nu mai merge. Îi poți da oricând acces din nou.
          </DialogDescription>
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
