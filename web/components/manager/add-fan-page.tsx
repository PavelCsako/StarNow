"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { useArtistScope } from "@/components/auth/use-artist-scope";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { friendlyError, supabase } from "@/lib/supabase";
import { LABELS, PLATFORMS, type Platform } from "@/lib/types";

// „Adaugă manual”: managerul (sau artistul) trece direct în listă o pagină pe care o știe deja, după contul ei,
// și o activează pe loc (aprobată). Primește kitul la următorul drop, ca orice pagină aprobată.
export function AddFanPage({ onAdded }: { onAdded: () => void }) {
  const { artistId } = useArtistScope();
  const [handle, setHandle] = useState("");
  const [platform, setPlatform] = useState<Platform>("tiktok");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const clean = handle.trim().replace(/^@+/, "").replace(/\s+/g, "");
    if (!supabase || !artistId || !clean) return;
    setBusy(true);
    const { error } = await supabase.from("fan_pages").insert({
      artist_id: artistId,
      handle: clean,
      platform,
      source: "invitation",
      status: "approved",
      reasons: ["Adăugată manual și activată de manager"],
    });
    setBusy(false);
    if (error) {
      toast.error("Nu am putut adăuga pagina", { description: friendlyError(error.message) });
      return;
    }
    toast.success(`@${clean} e activată și primește kitul la următorul drop`);
    setHandle("");
    onAdded();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2">
      <p className="text-sm font-medium">Adaugă manual un fan page pe care îl știi</p>
      <div className="flex flex-wrap gap-2">
        <Input
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          placeholder="@inna.daily"
          aria-label="Contul fan page-ului"
          autoComplete="off"
          spellCheck={false}
          className="h-11 min-w-48 flex-1"
          required
        />
        <select
          value={platform}
          onChange={(e) => setPlatform(e.target.value as Platform)}
          aria-label="Platforma"
          className="h-11 rounded-full border border-input bg-card px-4 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {PLATFORMS.map((p) => (
            <option key={p} value={p}>
              {LABELS.platform[p]}
            </option>
          ))}
        </select>
        <Button type="submit" size="lg" variant="outline" disabled={busy || !artistId}>
          {busy ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Plus data-icon="inline-start" />}
          Adaugă și activează
        </Button>
      </div>
    </form>
  );
}
