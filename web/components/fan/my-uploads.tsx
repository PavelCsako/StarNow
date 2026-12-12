"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Upload } from "@/lib/types";
import { formatDate } from "./drop-card";

// Lista postărilor pe care le-am încărcat deja, cele mai noi primele.
export function MyUploads({ items }: { items: Upload[] }) {
  if (items.length === 0) return null;
  return (
    <Card className="border border-line">
      <CardHeader>
        <CardTitle className="font-heading text-lg">Postările mele</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {items.map((u) => (
          <div key={u.id} className="flex flex-col gap-1 border-b border-line pb-3 text-sm last:border-b-0 last:pb-0">
            {u.post_url && (
              <a
                href={u.post_url}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-brand underline-offset-2 hover:underline"
              >
                {u.post_url}
              </a>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {u.hashtag && <Badge variant="outline">{u.hashtag}</Badge>}
              {u.file_path && <Badge variant="outline">cu clip</Badge>}
              <span>{formatDate(u.created_at)}</span>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
