"use client";

import { useState } from "react";
import { publicUrl } from "@/lib/storage";
import { formatDay, formatTime } from "@/lib/format";
import { LABELS, type Platform } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { POST_STATUS_LABEL, type CalendarPost } from "./types";

// Detaliile unei postări: platformă, oră, status, clipul (caption, hashtag-uri, preview 9:16) sau pagina de fan.
export function PostSheet({ post, onClose }: { post: CalendarPost | null; onClose: () => void }) {
  return (
    <Sheet open={post !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="overflow-y-auto sm:max-w-md">{post && <PostDetails key={post.id} post={post} />}</SheetContent>
    </Sheet>
  );
}

function PostDetails({ post }: { post: CalendarPost }) {
  const official = post.account_type === "official";
  const clip = post.clip;
  return (
    <>
      <SheetHeader>
        <SheetTitle>{LABELS.platform[post.platform as Platform] ?? post.platform}</SheetTitle>
        <SheetDescription>
          {formatDay(post.scheduled_at, true)}, ora {formatTime(post.scheduled_at)}
        </SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-4 pb-6 text-sm">
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline" className={official ? "text-brand" : "text-fan"}>
            {official ? "Cont oficial" : "Fan page"}
          </Badge>
          <Badge variant="secondary">{POST_STATUS_LABEL[post.status] ?? post.status}</Badge>
        </div>

        {!official && post.fan_page && (
          <p>
            Pagina: <span className="font-medium">@{post.fan_page.handle}</span>
          </p>
        )}

        {clip ? (
          <>
            <ClipPreview path={clip.file_song} />
            {clip.kind && <p className="text-muted-foreground">Tip clip: {clip.kind}</p>}
            {clip.caption && <p className="whitespace-pre-wrap">{clip.caption}</p>}
            {clip.hashtags && clip.hashtags.length > 0 && (
              <p className="text-brand">{clip.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ")}</p>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">{official ? "Postarea nu are un clip atașat." : "Postare încărcată de pagina de fan."}</p>
        )}
      </div>
    </>
  );
}

function ClipPreview({ path }: { path: string | null }) {
  const [failed, setFailed] = useState(false);
  if (!path || failed) {
    return (
      <div className="flex aspect-[9/16] max-h-80 items-center justify-center rounded-xl border border-dashed border-line bg-muted p-4 text-center text-muted-foreground">
        Fișierul video nu e disponibil (date demo).
      </div>
    );
  }
  return (
    <video
      src={publicUrl(path)}
      controls
      playsInline
      preload="metadata"
      onError={() => setFailed(true)}
      className="aspect-[9/16] max-h-96 w-full rounded-xl bg-black object-contain"
    />
  );
}
