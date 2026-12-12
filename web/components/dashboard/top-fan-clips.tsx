import { Badge } from "@/components/ui/badge";
import { LABELS } from "@/lib/types";
import type { FanPost } from "./metrics";

const fmt = (n: number) => n.toLocaleString("ro-RO");
const date = (iso: string) => new Date(iso).toLocaleDateString("ro-RO", { day: "numeric", month: "short" });

// Cele mai bune postări ale fanilor, după share-uri: bune de repostat de către artist.
export function TopFanClips({ posts }: { posts: FanPost[] }) {
  return (
    <div className="flex flex-col gap-3 rounded-[20px] border border-line bg-card p-5">
      <h2 className="font-heading text-xl font-semibold">Top clipuri ale fanilor</h2>
      {posts.length === 0 && <p className="text-sm text-muted-foreground">Nicio postare de fan încă.</p>}
      <ol className="flex flex-col">
        {posts.map((p, i) => (
          <li key={p.id} className="flex items-center gap-3 border-t border-line py-3 first:border-t-0">
            <span className="w-6 text-lg font-semibold text-muted-foreground tabular-nums">{i + 1}</span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-medium">@{p.handle}</span>
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="outline">{LABELS.platform[p.platform]}</Badge>
                {date(p.capturedAt)} · {fmt(p.views)} vizualizări
              </span>
            </div>
            <div className="text-right">
              <p key={p.shares} className="animate-in fade-in text-2xl font-semibold tabular-nums">
                {fmt(p.shares)}
              </p>
              <p className="text-xs text-muted-foreground">share-uri</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
