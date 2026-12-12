"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { DEMO_CAMPAIGN_ID } from "@/lib/demo";
import { useArtistInfo } from "./use-artist-info";
import { useDevFlag } from "./use-dev-flag";

const MAX_FILE_BYTES = 50 * 1024 * 1024; // limita bucket-ului pe Supabase Free

// Un fișier din kit pe care fanul îl poate bifa ca „folosit”.
export type Material = { path: string; label: string };

// Numele din Storage: aleatoriu, ca două fișiere să nu se suprascrie niciodată.
// (crypto.randomUUID() nu există pe http://IP:3000 de pe telefon, deci nu-l folosim.)
function randomName(file: File) {
  const ext = (file.name.split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "mp4";
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}.${ext}`;
}

// Acceptă și „tiktok.com/…” fără https://. Întoarce null dacă nu e un link web valid.
function normalizeUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    return (url.protocol === "http:" || url.protocol === "https:") && url.hostname.includes(".")
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

// Primul cuvânt, cu „#” în față. Campania are un singur hashtag, deci ce vine după spațiu se ignoră.
function normalizeHashtag(input: string): string | null {
  const first = input.trim().split(/\s+/)[0]?.replace(/^#+/, "");
  return first ? `#${first}` : null;
}

// Ecranul 8: linkul postării, hashtag-ul și (opțional) clipul editat.
export function UploadForm({
  fanPageId,
  materials,
  onSaved,
}: {
  fanPageId: string;
  materials: Material[];
  onSaved: () => void;
}) {
  const dev = useDevFlag();
  const fileInput = useRef<HTMLInputElement>(null);
  const [postUrl, setPostUrl] = useState("");
  // Hashtag-ul campaniei vine din titlul ei (use-artist-info.ts). Cât timp fanul n-a scris nimic, câmpul arată valoarea implicită.
  const info = useArtistInfo();
  const [hashtagEdit, setHashtagEdit] = useState<string | null>(null);
  const hashtag = hashtagEdit ?? info.hashtag ?? "";
  const [file, setFile] = useState<File | null>(null);
  const [used, setUsed] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  function pickFile(picked: File | null) {
    setFileError(null);
    if (picked && picked.size > MAX_FILE_BYTES) {
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      setFileError(`Fișierul are ${(picked.size / 1024 / 1024).toFixed(1)} MB. Limita e 50 MB.`);
      return;
    }
    setFile(picked);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const url = normalizeUrl(postUrl);
    if (!url) {
      setUrlError("Pune linkul complet al postării, de ex. https://www.tiktok.com/@pagina/video/123");
      return;
    }
    setUrlError(null);
    if (!supabase) {
      toast.error("Aplicația nu e conectată la Supabase (lipsesc cheile din .env.local).");
      return;
    }
    setSaving(true);

    // 1) Clipul (dacă există) pleacă direct din browser în Storage. Dacă urcarea eșuează, nu salvăm nimic.
    //    Cu ?dev=1 fișierele merg în clips/fan/test/, ca testele să fie ușor de găsit și de șters din dashboard.
    let filePath: string | null = null;
    if (file) {
      const inBucket = `fan/${dev ? "test" : fanPageId}/${randomName(file)}`;
      const { error: uploadError } = await supabase.storage
        .from("clips")
        .upload(inBucket, file, { contentType: file.type || "video/mp4" });
      if (uploadError) {
        setSaving(false);
        toast.error(`Clipul nu s-a putut urca: ${uploadError.message}`);
        return;
      }
      filePath = `clips/${inBucket}`; // convenția din contract: calea începe cu numele bucket-ului
    }

    // 2) Apoi salvăm rândul în `uploads`.
    const { error } = await supabase.from("uploads").insert({
      campaign_id: DEMO_CAMPAIGN_ID,
      fan_page_id: fanPageId,
      file_path: filePath,
      post_url: url,
      hashtag: normalizeHashtag(hashtag),
      material_used: used,
    });
    setSaving(false);
    if (error) {
      toast.error(`Postarea nu s-a salvat: ${error.message}`);
      return;
    }
    toast.success("Postarea a fost salvată");
    setPostUrl("");
    setFile(null);
    setUsed([]);
    if (fileInput.current) fileInput.current.value = "";
    onSaved();
  }

  return (
    <Card className="border border-line">
      <CardHeader>
        <CardTitle className="font-heading text-lg">Încarcă o postare</CardTitle>
        <CardDescription>Pune linkul postării tale și, dacă vrei, clipul editat.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="post-url">Linkul postării</Label>
            <Input
              id="post-url"
              type="text"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              value={postUrl}
              onChange={(e) => setPostUrl(e.target.value)}
              placeholder="https://www.tiktok.com/…"
              aria-invalid={urlError !== null}
              className="h-12 text-base"
            />
            {urlError && <p className="text-sm text-destructive">{urlError}</p>}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="hashtag">Hashtag-ul campaniei</Label>
            <Input
              id="hashtag"
              value={hashtag}
              onChange={(e) => setHashtagEdit(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              className="h-12 text-base"
            />
          </div>

          {materials.length > 0 && (
            <div className="flex flex-col gap-3">
              <Label>Ce material din kit ai folosit? (opțional)</Label>
              {materials.map((m) => (
                <label key={m.path} className="flex items-start gap-3 text-sm leading-snug">
                  <Checkbox
                    checked={used.includes(m.path)}
                    onCheckedChange={(v) =>
                      setUsed((prev) => (v === true ? [...prev, m.path] : prev.filter((p) => p !== m.path)))
                    }
                    className="mt-0.5 size-5"
                  />
                  <span>{m.label}</span>
                </label>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Label>Clipul editat (opțional, maximum 50 MB)</Label>
            <input
              ref={fileInput}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            />
            <Button type="button" variant="outline" size="lg" className="h-12" onClick={() => fileInput.current?.click()}>
              {file ? "Alege alt clip" : "Alege clipul"}
            </Button>
            {file && (
              <p className="truncate text-sm text-muted-foreground">
                {file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB
              </p>
            )}
            {fileError && <p className="text-sm text-destructive">{fileError}</p>}
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={saving || postUrl.trim().length === 0}
            className="h-14 bg-brand text-base font-semibold text-black hover:bg-brand/90"
          >
            {saving ? "Se încarcă…" : "Salvează postarea"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
