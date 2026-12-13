"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeftRight, Check, Download, Loader2, Sparkles, X } from "lucide-react";
import { friendlyError, supabase } from "@/lib/supabase";
import { formatSeconds } from "@/lib/format";
import { clipAudience, LABELS, type ClipAudience, type ClipStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  checksOf,
  ClipVideo,
  downloadUrl,
  hasAiLabel,
  kindLabel,
  ScoreBadge,
  styleLabel,
  VariantToggle,
  type ClipRow,
} from "./clip-shared";

const MAX_HASHTAGS = 5; // plan/algoritmi.md: maximum 5 hashtag-uri specifice pe Instagram

function parseHashtags(text: string): string[] {
  const tags = text
    .split(/[\s,]+/)
    .map((t) => t.trim().replace(/^#+/, ""))
    .filter(Boolean)
    .map((t) => `#${t}`);
  return [...new Set(tags)];
}

export function ClipDetails({
  clip,
  open,
  onOpenChange,
  onSaved,
  onStatus,
  onMove,
}: {
  clip: ClipRow;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (patch: Partial<ClipRow>) => void;
  onStatus: (next: ClipStatus) => void;
  onMove: (next: ClipAudience) => void;
}) {
  const [variant, setVariant] = useState<"song" | "nosong">("song");
  const [caption, setCaption] = useState(clip.caption ?? "");
  const [hashtagText, setHashtagText] = useState(clip.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" "));
  const [hooks, setHooks] = useState<string[]>(clip.hooks);
  const [saving, setSaving] = useState(false);

  const checks = checksOf(clip);
  const songOnly = clip.checks?.demo_reel === true;
  const tags = parseHashtags(hashtagText);
  const path = songOnly || variant === "song" ? clip.file_song : clip.file_nosong;
  const locked = clip.status === "scheduled" || clip.status === "published";
  const forFans = clipAudience(clip) === "fan";
  const style = styleLabel(checks.stil);
  const reasons = checks.motive ?? [];
  const effects = checks.efecte ?? [];

  async function save() {
    if (!supabase) return;
    setSaving(true);
    const patch = { caption: caption.trim() || null, hashtags: tags.slice(0, MAX_HASHTAGS), hooks };
    const { error } = await supabase.from("clips").update(patch).eq("id", clip.id);
    setSaving(false);
    if (error) {
      toast.error("Nu am putut salva textele", { description: friendlyError(error.message) });
      return;
    }
    onSaved(patch);
    toast.success("Textele clipului sunt salvate");
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            {kindLabel(clip.kind)} <ScoreBadge score={clip.potential_score} />
          </SheetTitle>
          <SheetDescription>
            {forFans ? "Pentru fan page-uri" : "Pentru contul tău"}
            {style && ` · stil ${style}`} · {clip.phase ? LABELS.phase[clip.phase] : "Fără fază"} ·{" "}
            {LABELS.clipStatus[clip.status]}
            {clip.duration_s !== null && ` · ${formatSeconds(Number(clip.duration_s), 1)}`}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-5 px-4 pb-4">
          {clip.potential_score !== null && (
            <p className="text-xs text-muted-foreground">
              Scorul e orientativ: arată cât respectă clipul regulile platformelor (format, hook, durată, zona sigură), nu câte
              vizualizări va avea. Rezultatele reale apar în dashboard.
            </p>
          )}
          <div className="flex flex-col items-center gap-2">
            <div className="aspect-[9/16] w-56 overflow-hidden rounded-xl bg-black">
              <ClipVideo key={path ?? "none"} path={path} />
            </div>
            {!songOnly && <VariantToggle value={variant} onChange={setVariant} />}
          </div>

          {(reasons.length > 0 || effects.length > 0) && (
            <section className="flex flex-col gap-2 rounded-xl border border-line p-3">
              {reasons.length > 0 && (
                <>
                  <Label>De ce are scorul ăsta</Label>
                  <ul className="flex flex-col gap-1 text-sm">
                    {reasons.map((reason) => (
                      <li key={reason} className="flex gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-brand" />
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {effects.length > 0 && (
                <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <Sparkles className="size-3.5" aria-hidden /> Efecte:
                  {effects.map((effect) => (
                    <Badge key={effect} variant="outline">
                      {effect}
                    </Badge>
                  ))}
                </p>
              )}
            </section>
          )}

          <section className="flex flex-col gap-1 text-sm">
            {clip.scene && (
              <p>
                <span className="text-muted-foreground">Scena: </span>
                {clip.scene.type ? LABELS.scene[clip.scene.type] : "—"}
                {clip.scene.energy !== null && ` · energie ${clip.scene.energy}/5`} · {clip.scene.source_file}{" "}
                {formatSeconds(Number(clip.scene.start_s), 0)}–{formatSeconds(Number(clip.scene.end_s), 0)}
              </p>
            )}
            {clip.scene?.description && <p className="text-muted-foreground">{clip.scene.description}</p>}
            <p>
              <span className="text-muted-foreground">Sunetul: </span>
              {songOnly ? "INNA — Flashbacks" : clip.snippet
                ? `${LABELS.snippet[clip.snippet.type]} ${formatSeconds(Number(clip.snippet.start_s), 0)}–${formatSeconds(Number(clip.snippet.end_s), 0)}`
                : "sunetul original al filmării"}
              {typeof checks.lipsync === "number" && ` · buze sincronizate ${Math.round(checks.lipsync * 100)}%`}
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <Label htmlFor="clip-caption">Caption</Label>
            <Textarea id="clip-caption" value={caption} onChange={(e) => setCaption(e.target.value)} rows={4} />
            {!hasAiLabel(caption) && (
              <button
                type="button"
                onClick={() => setCaption((c) => `${c.trim()}\n\nEditat cu AI`.trim())}
                className="w-fit text-xs text-amber-700 dark:text-amber-400 underline-offset-4 hover:underline"
              >
                Lipsește eticheta „Editat cu AI” (Art. 9.2 din regulament): adaug-o
              </button>
            )}
          </section>

          <section className="flex flex-col gap-2">
            <Label htmlFor="clip-tags">Hashtag-uri</Label>
            <Input id="clip-tags" value={hashtagText} onChange={(e) => setHashtagText(e.target.value)} placeholder="#inna #flashbacks" />
            <p className={cn("text-xs", tags.length > MAX_HASHTAGS ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
              {tags.length} din maximum {MAX_HASHTAGS}
              {tags.length > MAX_HASHTAGS && ": se salvează doar primele 5"}
            </p>
          </section>

          {hooks.length > 0 && (
            <section className="flex flex-col gap-2">
              <Label>Hook-ul din primele 2 secunde</Label>
              <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="Hook-ul principal">
                {hooks.map((hook, index) => (
                  <button
                    key={`${hook}-${index}`}
                    type="button"
                    role="radio"
                    aria-checked={index === 0}
                    onClick={() => setHooks((list) => [list[index], ...list.filter((_, i) => i !== index)])}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                      index === 0 ? "border-brand bg-brand/10" : "border-line text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {hook}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Primul hook e cel principal. Se aplică la următoarea randare.</p>
            </section>
          )}

          {(checks.lista?.length ?? 0) > 0 && (
            <section className="flex flex-col gap-2">
              <Label>Regulile platformelor</Label>
              <ul className="flex flex-col gap-1.5 text-sm">
                {checks.lista!.map((rule) => (
                  <li key={rule.regula} className="flex gap-2">
                    {rule.ok ? (
                      <Check className="mt-0.5 size-4 shrink-0 text-brand" />
                    ) : (
                      <X className={cn("mt-0.5 size-4 shrink-0", rule.obligatoriu === false ? "text-amber-700 dark:text-amber-400" : "text-destructive")} />
                    )}
                    <span>
                      {rule.regula}
                      {rule.detalii && <span className="text-muted-foreground"> · {rule.detalii}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {(checks.lista?.length ?? 0) === 0 && (checks.probleme?.length ?? 0) > 0 && (
            <section className="flex flex-col gap-1 text-sm text-amber-700 dark:text-amber-400">
              {checks.probleme!.map((p) => (
                <p key={p}>• {p}</p>
              ))}
            </section>
          )}

          <section className="flex flex-wrap gap-2">
            {clip.file_song && (
              <Button asChild size="sm" variant="outline">
                <a href={downloadUrl(clip.file_song, `${clip.kind ?? "clip"}-cu-piesa.mp4`)} download={clip.file_song.startsWith("/reels/") ? `${clip.kind ?? "clip"}-cu-piesa.mp4` : undefined}>
                  <Download data-icon="inline-start" /> Cu piesă
                </a>
              </Button>
            )}
            {!songOnly && clip.file_nosong && (
              <Button asChild size="sm" variant="outline">
                <a href={downloadUrl(clip.file_nosong, `${clip.kind ?? "clip"}-fara-piesa.mp4`)}>
                  <Download data-icon="inline-start" /> Fără piesă
                </a>
              </Button>
            )}
          </section>
        </div>

        <SheetFooter className="sticky bottom-0 flex-row flex-wrap gap-2 border-t border-line bg-background">
          <Button onClick={() => void save()} disabled={saving}>
            {saving && <Loader2 data-icon="inline-start" className="animate-spin" />}
            Salvează textele
          </Button>
          {forFans ? (
            <Button variant="outline" onClick={() => onMove("artist")}>
              <ArrowLeftRight data-icon="inline-start" />
              Ia-l pe contul tău
            </Button>
          ) : locked ? (
            <Badge className="self-center">{LABELS.clipStatus[clip.status]}</Badge>
          ) : clip.status === "approved" ? (
            <Button variant="outline" onClick={() => onStatus("draft")}>
              Înapoi la ciornă
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => onStatus("approved")}>
              Aprobă
            </Button>
          )}
          {!forFans && !locked && (
            <Button variant="ghost" onClick={() => onMove("fan")}>
              <ArrowLeftRight data-icon="inline-start" />
              Dă-l la fan page-uri
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
