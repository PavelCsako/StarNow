"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { DEMO_ARTIST_ID } from "@/lib/demo";
import { LABELS, PLATFORMS, type Platform } from "@/lib/types";
import { officialLabel, useArtistInfo, type ArtistInfo } from "./use-artist-info";

const MIN_FOLLOWERS = 1000; // criteriul din README: minimum 1.000 de urmăritori

// Cele cinci puncte ale acordului (plan/prompturi/alex.md, punctul 1). Handle-ul artistului vine din baza de date.
const AGREEMENT_COUNT = 5;
function buildAgreement(info: ArtistInfo) {
  return [
    "Nu redistribui snippetul din piesă.",
    "Respect ferestrele de postare stabilite de artist.",
    `Îl menționez pe artist (${info.artistHandle}) în postări.`,
    "Folosesc sunetul oficial pe TikTok.",
    `Pun eticheta „${officialLabel(info)}”.`,
  ];
}

type AgeChoice = "adult" | "parents" | null;

// Ecranul 6: formularul de aplicare. Când inserarea reușește, cheamă onSubmitted cu ID-ul noii pagini.
export function ApplyForm({ onSubmitted }: { onSubmitted: (id: string) => void }) {
  const info = useArtistInfo();
  const agreement = buildAgreement(info);
  const [handle, setHandle] = useState("");
  const [platform, setPlatform] = useState<Platform>("tiktok");
  const [followers, setFollowers] = useState("");
  const [age, setAge] = useState<AgeChoice>(null);
  const [agreed, setAgreed] = useState<boolean[]>(Array.from({ length: AGREEMENT_COUNT }, () => false));
  const [saving, setSaving] = useState(false);

  // În baza de date handle-urile sunt fără „@” (ca în seed.sql); îl scoatem dacă l-a scris fanul.
  const cleanHandle = handle.trim().replace(/^@+/, "").replace(/\s+/g, "");
  const followersNumber = Number.parseInt(followers, 10);
  const followersValid = Number.isFinite(followersNumber) && followersNumber >= 0;
  const allAgreed = agreed.every(Boolean);
  const belowThreshold = followersValid && followersNumber < MIN_FOLLOWERS;
  const canSubmit = cleanHandle.length > 0 && followersValid && age !== null && allAgreed && !saving;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    if (!supabase) {
      toast.error("Aplicația nu e conectată la Supabase (lipsesc cheile din .env.local).");
      return;
    }
    setSaving(true);
    const { data, error } = await supabase
      .from("fan_pages")
      .insert({
        artist_id: DEMO_ARTIST_ID,
        handle: cleanHandle,
        platform,
        followers: followersNumber,
        source: "application",
        // Mereu „În așteptare”, și în modul demo: aprobarea o dă managerul, pe ecranul lui.
        status: "pending",
        agreement_accepted_at: new Date().toISOString(),
        age_confirmed: true,
        // initial_status rămâne null, ca reset_demo.sql să știe că aplicarea e de ștears.
        flags: belowThreshold ? ["below_threshold"] : [],
      })
      .select("id")
      .single();
    setSaving(false);
    if (error || !data) {
      toast.error(`Nu s-a putut trimite aplicarea: ${error?.message ?? "răspuns gol"}`);
      return;
    }
    onSubmitted(data.id);
  }

  return (
    <Card className="mx-auto w-full max-w-4xl">
      <CardHeader>
        <CardTitle className="font-display text-4xl font-normal uppercase">Aplică ca fan page</CardTitle>
        <CardDescription>
          Primești materiale oficiale de la {info.artistName} înainte de lansare. Durează un minut.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-8 md:grid-cols-2 md:gap-10">
          <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <Label htmlFor="handle">Handle-ul paginii</Label>
            <Input
              id="handle"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="@pagina.ta"
              autoCapitalize="none"
              autoCorrect="off"
              className="h-12 text-base"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label>Platforma</Label>
            <div className="grid grid-cols-2 gap-2">
              {PLATFORMS.map((p) => (
                <Button
                  key={p}
                  type="button"
                  size="lg"
                  variant={platform === p ? "default" : "outline"}
                  aria-pressed={platform === p}
                  className="h-12 text-base"
                  onClick={() => setPlatform(p)}
                >
                  {LABELS.platform[p]}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="followers">Număr aproximativ de urmăritori</Label>
            <Input
              id="followers"
              type="number"
              inputMode="numeric"
              min={0}
              value={followers}
              onChange={(e) => setFollowers(e.target.value)}
              placeholder="ex. 5400"
              className="h-12 text-base"
            />
            {belowThreshold && (
              <p className="text-sm text-muted-foreground">
                Criteriul e de minimum {MIN_FOLLOWERS.toLocaleString("ro-RO")} de urmăritori. Poți aplica oricum;
                decide managerul.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label>Vârsta</Label>
            <div className="grid gap-2">
              <Button
                type="button"
                size="lg"
                variant={age === "adult" ? "default" : "outline"}
                aria-pressed={age === "adult"}
                className="h-auto min-h-12 whitespace-normal py-2 text-base"
                onClick={() => setAge("adult")}
              >
                Am cel puțin 16 ani
              </Button>
              <Button
                type="button"
                size="lg"
                variant={age === "parents" ? "default" : "outline"}
                aria-pressed={age === "parents"}
                className="h-auto min-h-12 whitespace-normal py-2 text-base"
                onClick={() => setAge("parents")}
              >
                Am sub 16 ani și părinții sunt de acord
              </Button>
            </div>
          </div>

          </div>

          <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <Label>Acordul</Label>
            {/* „Accept toate” bifează sau debifează cele cinci puncte deodată, ca aplicarea să meargă repede pe scenă. */}
            <label className="flex items-start gap-3 rounded-lg border border-line p-3 text-sm font-medium leading-snug">
              <Checkbox
                checked={allAgreed}
                onCheckedChange={(v) => setAgreed(Array.from({ length: AGREEMENT_COUNT }, () => v === true))}
                className="mt-0.5 size-5"
              />
              <span>Accept toate</span>
            </label>
            {agreement.map((text, i) => (
              // <label> în jurul checkbox-ului face tot rândul apăsabil, nu doar pătrățelul mic.
              <label key={i} className="flex items-start gap-3 text-sm leading-snug">
                <Checkbox
                  checked={agreed[i]}
                  onCheckedChange={(v) => setAgreed((prev) => prev.map((a, j) => (j === i ? v === true : a)))}
                  className="mt-0.5 size-5"
                />
                <span>{text}</span>
              </label>
            ))}
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={!canSubmit}
            className="h-14 bg-brand text-base font-semibold text-white hover:bg-brand/90"
          >
            {saving ? "Se trimite…" : "Trimite aplicarea"}
          </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
