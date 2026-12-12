"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, Copy, Eye, EyeOff, KeyRound, RefreshCw, Search, Trash2, UserPlus, Wand2 } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminFetch, generatePassword, MIN_PASSWORD, type Account } from "@/lib/accounts";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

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
  return new Date(iso).toLocaleString("ro-RO", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

async function copyText(text: string, ok: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(ok);
  } catch {
    toast.error("Nu am putut copia");
  }
}

function PasswordField({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const [shown, setShown] = useState(true);
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>Parola</Label>
      <div className="flex gap-1.5">
        <Input id={id} type={shown ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="new-password" className="min-w-0 flex-1 font-mono" />
        <Button type="button" variant="outline" size="icon" onClick={() => setShown((s) => !s)} aria-label={shown ? "Ascunde parola" : "Arată parola"}>
          {shown ? <EyeOff /> : <Eye />}
        </Button>
        <Button type="button" variant="outline" size="icon" onClick={() => void copyText(value, "Parola e copiată")} aria-label="Copiază parola" disabled={!value}>
          <Copy />
        </Button>
      </div>
      <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => onChange(generatePassword())}>
        <Wand2 /> Generează
      </Button>
    </div>
  );
}

export function ArtistsManager() {
  const { session } = useAuth();
  const token = session?.access_token ?? null;
  const [data, setData] = useState<Loaded | null>(null);
  const [tick, setTick] = useState(0);
  const [query, setQuery] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [overDrop, setOverDrop] = useState(false);
  const [grant, setGrant] = useState<Artist | null>(null);
  const [created, setCreated] = useState<{ artist: string; email: string; password: string } | null>(null);
  const [resetFor, setResetFor] = useState<Account | null>(null);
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
      toast.success(
        r.added.length ? `${r.total} artiști. Noi: ${r.added.join(", ")}` : `${r.total} artiști, niciunul nou`,
      );
      reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Nu am putut actualiza lista");
    } finally {
      setSyncing(false);
    }
  }

  function openGrant(artist: Artist) {
    if (!token) {
      toast.error("Conectează-te ca admin ca să dai acces");
      return;
    }
    setGrant(artist);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setOverDrop(false);
    const artist = byArtist.get(e.dataTransfer.getData(DRAG_TYPE));
    if (artist) openGrant(artist);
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
            "flex items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-5 text-center text-sm transition-colors",
            overDrop ? "border-brand bg-brand/15 text-brand" : "border-line text-muted-foreground",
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
                    onClick={() => openGrant(a)}
                    className="flex w-full cursor-grab flex-col items-center gap-1.5 rounded-lg p-2 text-center hover:bg-muted/50 active:cursor-grabbing"
                  >
                    <span className={cn("relative rounded-full p-0.5", has ? "ring-2 ring-brand" : "ring-2 ring-transparent")}>
                      <Avatar artist={a} />
                      {has && (
                        <span className="absolute -right-0.5 bottom-0 flex size-5 items-center justify-center rounded-full bg-brand text-background">
                          <Check className="size-3.5" />
                        </span>
                      )}
                    </span>
                    <span className="w-full truncate text-sm">{a.name}</span>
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
                    <p className="truncate text-sm text-muted-foreground">{acc.email}</p>
                    <p className="text-xs text-muted-foreground">Ultima conectare: {formatLogin(acc.last_sign_in_at)}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setResetFor(acc)}>
                      <KeyRound /> Parolă nouă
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
            <p className="text-xs text-muted-foreground">
              Admini: {adminAccounts.map((a) => a.email).join(", ")}
            </p>
          )}
        </section>
      )}

      {created && (
        <section className="flex flex-col gap-2 rounded-xl border border-brand/60 bg-card p-4">
          <p className="font-medium">Contul pentru {created.artist} e creat</p>
          <p className="text-sm">
            Email: <span className="font-mono">{created.email}</span>
            <br />
            Parolă: <span className="font-mono">{created.password}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => void copyText(`Email: ${created.email}\nParolă: ${created.password}`, "Datele sunt copiate")}>
              <Copy /> Copiază datele de conectare
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setCreated(null)}>
              Închide
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Trimite-i-le artistului pe privat. Își poate schimba parola din cont.</p>
        </section>
      )}

      {grant && (
        <GrantDialog
          key={grant.id}
          artist={grant}
          onClose={() => setGrant(null)}
          onDone={(c) => {
            setGrant(null);
            setCreated(c);
            reload();
          }}
        />
      )}
      {resetFor && (
        <ResetDialog
          key={resetFor.id}
          account={resetFor}
          name={resetFor.artist_id ? byArtist.get(resetFor.artist_id)?.name : undefined}
          onClose={() => setResetFor(null)}
        />
      )}
      {removeFor && (
        <RemoveDialog
          key={removeFor.id}
          account={removeFor}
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

function GrantDialog({
  artist,
  onClose,
  onDone,
}: {
  artist: Artist;
  onClose: () => void;
  onDone: (c: { artist: string; email: string; password: string }) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState(() => generatePassword());
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await adminFetch<{ id: string; email: string; artist: string }>("/api/admin/accounts", {
        method: "POST",
        body: JSON.stringify({ artistId: artist.id, email, password }),
      });
      toast.success(`Cont creat pentru ${r.artist}`);
      onDone({ artist: r.artist, email: r.email, password });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nu am putut crea contul");
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Dă acces artistului</DialogTitle>
            <DialogDescription>Contul se creează cu parola de mai jos; nu o salvăm nicăieri.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-3">
            <Avatar artist={artist} size={56} />
            <p className="min-w-0 truncate text-lg font-medium">{artist.name}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="grant-email">Email (cu el se conectează)</Label>
            <Input id="grant-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
          </div>
          <PasswordField id="grant-password" value={password} onChange={setPassword} />
          <DialogFooter>
            <Button type="submit" disabled={busy || !email || password.length < MIN_PASSWORD}>
              {busy ? "Se creează…" : "Creează contul"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ResetDialog({ account, name, onClose }: { account: Account; name?: string; onClose: () => void }) {
  const [password, setPassword] = useState(() => generatePassword());
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await adminFetch("/api/admin/accounts", { method: "PATCH", body: JSON.stringify({ userId: account.id, password }) });
      toast.success("Parola e schimbată");
      setDone(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nu am putut schimba parola");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Parolă nouă</DialogTitle>
            <DialogDescription>
              {name ? `${name}, ` : ""}
              {account.email}
            </DialogDescription>
          </DialogHeader>
          <PasswordField id="reset-password" value={password} onChange={(v) => { setPassword(v); setDone(false); }} />
          {done && <p className="text-sm text-brand">Salvată. Copiaz-o și trimite-i-o artistului pe privat.</p>}
          <DialogFooter>
            <Button type="submit" disabled={busy || done || password.length < MIN_PASSWORD}>
              {busy ? "Se salvează…" : "Schimbă parola"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RemoveDialog({ account, onClose, onDone }: { account: Account; onClose: () => void; onDone: () => void }) {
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
          <DialogDescription>Contul {account.email} se șterge și artistul nu se mai poate conecta.</DialogDescription>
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
