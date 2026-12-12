"use client";

import type { Account } from "@/lib/accounts";
import { cn } from "@/lib/utils";

// Roster-ul Global Records, comun pentru Portofoliu și Acces: poza (cerc), numele și ce conturi are artistul.

export type RosterArtist = {
  id: string;
  name: string;
  slug: string | null;
  image_url: string | null;
  profile_url: string | null;
  label: string | null;
};

export type AccessFlags = { artist: boolean; manager: boolean };

/** Ce conturi (artist / manager) are fiecare artist, după lista de conturi din API. */
export function accessByArtist(accounts: readonly Account[]): Map<string, AccessFlags> {
  const map = new Map<string, AccessFlags>();
  for (const acc of accounts) {
    if (!acc.artist_id || (acc.role !== "artist" && acc.role !== "manager")) continue;
    const flags = map.get(acc.artist_id) ?? { artist: false, manager: false };
    flags[acc.role] = true;
    map.set(acc.artist_id, flags);
  }
  return map;
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
}

export function ArtistAvatar({
  artist,
  size = 80,
  className,
}: {
  artist: Pick<RosterArtist, "name" | "image_url">;
  size?: number;
  className?: string;
}) {
  const style = { width: size, height: size };
  if (artist.image_url) {
    // Poza vine de pe globalrecords.com (o afișăm, nu o copiem): <img> simplu, fără next/image.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={artist.image_url} alt={artist.name} style={style} className={cn("shrink-0 rounded-full object-cover", className)} draggable={false} />;
  }
  return (
    <span style={{ ...style, fontSize: size / 3 }} className={cn("flex shrink-0 items-center justify-center rounded-full bg-muted font-medium text-muted-foreground", className)}>
      {initials(artist.name)}
    </span>
  );
}

/** Insignele „Artist” (verde) și „Manager” (albastru) pentru conturile existente. */
export function AccessPills({ flags, className }: { flags?: AccessFlags; className?: string }) {
  return (
    <span className={cn("flex h-4 items-center justify-center gap-1", className)}>
      {flags?.artist && (
        <span className="rounded-full border border-role-artist/50 bg-role-artist/10 px-1.5 text-[10px] leading-3.5 text-role-artist" title="Are cont de artist">
          Artist
        </span>
      )}
      {flags?.manager && (
        <span className="rounded-full border border-role-manager/50 bg-role-manager/10 px-1.5 text-[10px] leading-3.5 text-role-manager" title="Are cont de manager">
          Manager
        </span>
      )}
    </span>
  );
}

/** Grila cu pozele artiștilor. La hover poza se ridică, crește și primește inelul auriu al zonei. */
export function RosterGrid({
  artists,
  access,
  onPick,
  hint,
  dragType,
  onDragState,
}: {
  artists: readonly RosterArtist[];
  access?: Map<string, AccessFlags>;
  onPick: (artist: RosterArtist) => void;
  /** Textul de sub nume, la hover (ce face click-ul). */
  hint: (artist: RosterArtist, flags?: AccessFlags) => string;
  /** Pe pagina de acces pozele se pot trage pe ținte. */
  dragType?: string;
  onDragState?: (dragging: boolean) => void;
}) {
  return (
    <ul className="grid grid-cols-2 gap-2 min-[420px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
      {artists.map((a) => {
        const flags = access?.get(a.id);
        const text = hint(a, flags);
        return (
          <li key={a.id} className="min-w-0">
            <button
              type="button"
              draggable={Boolean(dragType)}
              onDragStart={(e) => {
                if (!dragType) return;
                e.dataTransfer.setData(dragType, a.id);
                e.dataTransfer.effectAllowed = "copy";
                onDragState?.(true);
              }}
              onDragEnd={() => onDragState?.(false)}
              onClick={() => onPick(a)}
              title={`${a.name}: ${text}`}
              className={cn(
                "group flex w-full flex-col items-center gap-1.5 rounded-xl p-2 text-center outline-none transition-colors hover:bg-muted/40 focus-visible:bg-muted/40",
                dragType && "cursor-grab active:cursor-grabbing",
              )}
            >
              <span
                className={cn(
                  "rounded-full p-0.5 ring-2 ring-transparent transition-all duration-200 ease-out motion-reduce:transition-none",
                  "group-hover:-translate-y-1 group-hover:scale-110 group-hover:ring-role-label/70 group-hover:shadow-[0_8px_28px_-6px_var(--role-label)]",
                  "group-focus-visible:-translate-y-1 group-focus-visible:scale-110 group-focus-visible:ring-role-label/70 group-active:scale-95",
                )}
              >
                <ArtistAvatar artist={a} />
              </span>
              <span className="w-full truncate font-display text-lg leading-tight tracking-wide uppercase transition-colors group-hover:text-role-label">{a.name}</span>
              <AccessPills flags={flags} />
              <span className="text-[11px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                {text}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
