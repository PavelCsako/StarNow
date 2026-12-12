"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Film, Loader2, Music, Send } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { listFiles } from "@/lib/storage";
import { formatDate, formatTime } from "@/lib/format";
import { LABELS, type Campaign, type Drop, type FanPage, type Scene } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCampaign } from "../../_components/campaign-context";

type KitScene = Pick<Scene, "id" | "type" | "energy" | "description"> & { rendered: boolean };
type DropRow = Drop & { drop_deliveries: { downloaded_at: string | null }[] };
type Data = {
  scenes: KitScene[];
  snippetRendered: boolean;
  pages: FanPage[];
  drops: DropRow[];
};
type Result = { id: string; handle: string; platform: FanPage["platform"]; count: number }[];

async function fetchData(campaign: Campaign): Promise<Data | null> {
  if (!supabase) return null;
  const id = campaign.id;
  const [sceneRows, sceneFiles, kitFiles, pages, drops] = await Promise.all([
    supabase
      .from("scenes")
      .select("id, type, energy, description")
      .eq("campaign_id", id)
      .eq("destination", "kit")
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
  ]);
  const names = new Set(sceneFiles.map((f) => f.name));
  return {
    scenes: ((sceneRows.data ?? []) as Omit<KitScene, "rendered">[]).map((s) => ({ ...s, rendered: names.has(`${s.id}.mp4`) })),
    snippetRendered: kitFiles.some((f) => f.name === "snippet.mp3"),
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

/** Combinația de scene a paginii i: până la 4, prin rotație. */
function pickScenes(paths: string[], i: number): string[] {
  const n = paths.length;
  if (n === 0) return [];
  const start = (i * 3) % n;
  return Array.from({ length: Math.min(4, n) }, (_, k) => paths[(start + k) % n]);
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
  const nothingRendered = data !== null && !data.snippetRendered && !scenes.some((s) => s.rendered);
  const titleValue = title ?? `Behind the scenes · partea ${drops.length + 1}`;
  const customInvalid = mode === "custom" && !custom;
  const canSend = data !== null && pages.length > 0 && !busy && !customInvalid && titleValue.trim().length > 0;

  async function send() {
    if (!supabase || !campaign || !data) return;
    setBusy(true);
    try {
      await sendDrop(supabase, campaign, data);
    } catch (error) {
      toast.error("Drop-ul nu a plecat", { description: error instanceof Error ? error.message : String(error) });
    } finally {
      // butonul nu rămâne blocat, orice s-ar întâmpla
      setBusy(false);
    }
  }

  async function sendDrop(db: NonNullable<typeof supabase>, campaign: Campaign, data: Data) {
    const kitPaths = data.scenes.map((s) => `kits/${campaign.id}/scenes/${s.id}.mp4`);
    const snippetPath = `kits/${campaign.id}/snippet.mp3`;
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
        files: [snippetPath, ...kitPaths],
        embargo_until: embargo,
        expires_at: expires,
      })
      .select("id")
      .single();
    if (error || !drop) {
      toast.error("Nu am putut crea drop-ul", { description: error?.message });
      return;
    }
    const rows = data.pages.map((page, i) => ({
      drop_id: drop.id as string,
      fan_page_id: page.id,
      files: [snippetPath, ...pickScenes(kitPaths, i)],
    }));
    const { error: deliveryError } = await db.from("drop_deliveries").insert(rows);
    if (deliveryError) {
      // Fără livrări drop-ul n-are rost: îl scoatem, ca să nu rămână gol în istoric.
      await db.from("drops").delete().eq("id", drop.id);
      toast.error("Nu am putut trimite livrările", { description: deliveryError.message });
      return;
    }
    toast.success(`Drop trimis la ${rows.length} ${rows.length === 1 ? "pagină" : "pagini"}`);
    setResult(data.pages.map((p, i) => ({ id: p.id, handle: p.handle, platform: p.platform, count: rows[i].files.length })));
    setTitle(null);
    setDescription("");
    await load();
  }

  return (
    <>
      <section className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold">Trimite drop</h1>
        <p className="text-sm text-muted-foreground">
          Kitul din „{campaign.song_title}” pleacă la fan page-urile aprobate, cu link care expiră.
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Kitul</CardTitle>
            <CardDescription>Scenele din filmări marcate pentru fani, plus snippetul din refren.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {data === null ? (
              <p className="text-sm text-muted-foreground">Se încarcă…</p>
            ) : (
              <>
                {nothingRendered && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <span>Kitul nu e randat încă (îl face worker-ul). Poți trimite oricum, cu căile planificate.</span>
                  </div>
                )}
                <ul className="flex flex-col gap-2 text-sm">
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
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Destinatarii</CardTitle>
            <CardDescription>
              {data === null ? "Se încarcă…" : `${pages.length} ${pages.length === 1 ? "pagină aprobată" : "pagini aprobate"}`}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {pages.length > 0 && (
              <ul className="flex max-h-56 flex-col divide-y divide-line overflow-y-auto text-sm">
                {pages.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 py-1.5">
                    <span className="min-w-0 flex-1 truncate font-medium text-fan">{p.handle}</span>
                    <span className="text-xs text-muted-foreground">{LABELS.platform[p.platform]}</span>
                    <span className="w-16 text-right text-xs tabular-nums text-muted-foreground">
                      {new Intl.NumberFormat("ro-RO").format(p.followers)}
                    </span>
                    <Badge variant="outline">{p.trust_score ?? "–"}</Badge>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-sm text-muted-foreground">Fiecare pagină primește altă combinație de scene, ca postările să fie originale.</p>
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
                Trimite drop
              </Button>
              <p className="text-xs text-muted-foreground">Pe scenă: apasă doar după ce telefoanele arată „Conectat”.</p>
            </div>
            {data !== null && pages.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Nu ai pagini aprobate, deci nu e cui trimite. Aprobă pagini în{" "}
                <Link href="/manager" className="text-brand underline underline-offset-2">
                  aplicația managerului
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
                    <span className="shrink-0 text-muted-foreground">{r.count} fișiere</span>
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
