"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { DEMO_CAMPAIGN_ID } from "@/lib/demo";
import type { Drop, DropDelivery, Upload } from "@/lib/types";
import { MyUploads } from "./my-uploads";
import { UploadForm, type Material } from "./upload-form";

// Ecranul 8 întreg: formularul + lista postărilor mele. Citește o singură dată (fără Realtime):
// lista se reîmprospătează după fiecare salvare.
export function UploadScreen({ fanPageId, active }: { fanPageId: string; active: boolean }) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase) return;
    const [uploadsRes, deliveriesRes, dropsRes] = await Promise.all([
      supabase
        .from("uploads")
        .select("*")
        .eq("campaign_id", DEMO_CAMPAIGN_ID)
        .eq("fan_page_id", fanPageId)
        .order("created_at", { ascending: false }),
      supabase.from("drop_deliveries").select("*").eq("fan_page_id", fanPageId),
      supabase.from("drops").select("id, title").eq("campaign_id", DEMO_CAMPAIGN_ID),
    ]);
    const failed = uploadsRes.error ?? deliveriesRes.error ?? dropsRes.error;
    if (failed) {
      setError(failed.message);
      return;
    }
    setError(null);
    setUploads(uploadsRes.data as Upload[]);

    // Fișierele din livrările mele, cu numele drop-ului în față, ca să le deosebesc (două drop-uri pot avea același nume de fișier).
    const titles = new Map((dropsRes.data as Pick<Drop, "id" | "title">[]).map((d) => [d.id, d.title]));
    const list: Material[] = [];
    for (const delivery of deliveriesRes.data as DropDelivery[]) {
      const files = Array.isArray(delivery.files) ? delivery.files : [];
      for (const path of files) {
        // Același fișier din kit vine în mai multe drop-uri; îl arătăm o singură dată.
        if (list.some((m) => m.path === path)) continue;
        list.push({ path, label: `${titles.get(delivery.drop_id) ?? "Drop"} · ${path.split("/").pop()}` });
      }
    }
    setMaterials(list);
  }, [fanPageId]);

  // Citim la deschiderea paginii și de fiecare dată când tabul Încarcă devine activ,
  // ca un drop primit între timp să apară printre fișierele din kit.
  useEffect(() => {
    if (!active) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load, active]);

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <p className="rounded-lg border border-destructive/50 p-3 text-sm text-destructive">
          Nu pot citi postările: {error}
        </p>
      )}
      <UploadForm fanPageId={fanPageId} materials={materials} onSaved={load} />
      <MyUploads items={uploads} />
    </div>
  );
}
