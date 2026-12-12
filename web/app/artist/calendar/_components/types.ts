import type { ScheduledPost } from "@/lib/types";

// Rândul din scheduled_posts, cu fan page-ul și clipul atașate (embedding PostgREST).
export type CalendarPost = ScheduledPost & {
  fan_page: { handle: string; platform: string } | null;
  clip: {
    kind: string | null;
    caption: string | null;
    hashtags: string[] | null;
    file_song: string | null;
    status: string;
  } | null;
};

export const POST_SELECT =
  "*, fan_page:fan_pages(handle, platform), clip:clips(kind, caption, hashtags, file_song, status)";

export const POST_STATUS_LABEL: Record<string, string> = {
  scheduled: "Programat",
  published: "Publicat",
  reminder_sent: "Notificare trimisă",
};
