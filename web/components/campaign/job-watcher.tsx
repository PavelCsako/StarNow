"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useOptionalCampaign } from "@/components/campaign/campaign-context";
import { friendlyJobError } from "@/lib/job-error";
import { supabase } from "@/lib/supabase";
import { clipAudience, type Clip, type Job } from "@/lib/types";

// Urmărește montajul campaniei oriunde ești în aplicație. Când se termină generarea clipurilor,
// apare o notificare care rămâne pe ecran, cu butonul „Vezi reel-urile”.
const POLL_MS = 4000;
// Notificările montajului apar jos, în dreapta (al doilea <Toaster id="jobs"> din app/layout.tsx).
const JOBS_TOASTER = "jobs";

type JobRow = Pick<Job, "id" | "type" | "status" | "error">;

function fetchJobs(campaignId: string): Promise<JobRow[]> {
  if (!supabase) return Promise.resolve([]);
  return Promise.resolve(
    supabase
      .from("jobs")
      .select("id, type, status, error")
      .eq("campaign_id", campaignId)
      .order("created_at", { ascending: false })
      .limit(6),
  ).then(({ data }) => (data ?? []) as JobRow[], () => []);
}

function fetchClipCounts(campaignId: string): Promise<{ artist: number; fan: number }> {
  if (!supabase) return Promise.resolve({ artist: 0, fan: 0 });
  return Promise.resolve(supabase.from("clips").select("*").eq("campaign_id", campaignId)).then(
    ({ data }) => {
      // doar reel-urile făcute de AI la ultimul montaj (au `checks.stil`), nu clipurile demo sau cele vechi
      const all = ((data ?? []) as Clip[]).filter(
        (c) => typeof (c.checks as Record<string, unknown> | null)?.stil === "string",
      );
      const newest = Math.max(0, ...all.map((c) => Date.parse(c.created_at)));
      const clips = all.filter((c) => newest - Date.parse(c.created_at) < 15 * 60 * 1000);
      const fan = clips.filter((c) => clipAudience(c) === "fan").length;
      return { artist: clips.length - fan, fan };
    },
    () => ({ artist: 0, fan: 0 }),
  );
}

function systemNotify(title: string, body: string) {
  // Și o notificare a sistemului, dacă fereastra e în spate și browserul a primit voie
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (!document.hidden || Notification.permission !== "granted") return;
  try {
    new Notification(title, { body });
  } catch {
    /* unele browsere nu permit notificări din pagină */
  }
}

/** Motivul eșecului pe înțeles; când nu știm motivul, doar îndemnul de a reîncerca (titlul spune deja că n-a mers). */
function failureDetail(error: string | null): string {
  const reason = friendlyJobError(error);
  return reason === friendlyJobError(null) ? "Încearcă din nou în câteva momente." : reason;
}

/** Cere voie pentru notificările sistemului (apelat la apăsarea butonului care pornește montajul). */
export function askNotificationPermission() {
  if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
    void Notification.requestPermission();
  }
}

export function JobWatcher({ clipsHref = "/artist/noi" }: { clipsHref?: string }) {
  const ctx = useOptionalCampaign();
  const campaignId = ctx?.campaign?.id ?? null;
  const router = useRouter();
  const known = useRef<Map<string, string> | null>(null);

  useEffect(() => {
    if (!campaignId) return;
    known.current = null;
    let cancelled = false;

    const check = () => {
      void fetchJobs(campaignId).then((jobs) => {
        if (cancelled) return;
        const before = known.current;
        known.current = new Map(jobs.map((j) => [j.id, j.status]));
        if (!before) return; // prima citire: doar ținem minte ce era deja terminat
        for (const job of jobs) {
          const was = before.get(job.id);
          if (was === job.status) continue;
          if (job.status === "done" && job.type === "render") {
            void fetchClipCounts(campaignId).then(({ artist, fan }) => {
              if (cancelled) return;
              const total = artist + fan;
              const description = total
                ? `${total} reel-uri noi: ${artist} pentru contul tău, ${fan} pentru fan page-uri.`
                : "Montajul s-a terminat.";
              toast.success("Reel-urile sunt gata", {
                id: `render-${job.id}`,
                toasterId: JOBS_TOASTER,
                description,
                duration: Infinity,
                action: { label: "Vezi reel-urile", onClick: () => router.push(clipsHref) },
              });
              systemNotify("Reel-urile sunt gata", description);
            });
          } else if (job.status === "done" && job.type === "analyze") {
            toast.info("Filmările sunt analizate", {
              id: `analyze-${job.id}`,
              toasterId: JOBS_TOASTER,
              description: "Acum se montează reel-urile. Te anunțăm când sunt gata.",
            });
          } else if (job.status === "failed") {
            toast.error(job.type === "render" ? "Montajul nu a mers" : "Analiza filmărilor nu a mers", {
              id: `failed-${job.id}`,
              toasterId: JOBS_TOASTER,
              description: failureDetail(job.error),
            });
          }
        }
      });
    };

    check();
    const timer = window.setInterval(check, POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [campaignId, clipsHref, router]);

  return null;
}
