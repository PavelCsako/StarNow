"use client";

import type { Account } from "@/lib/accounts";
import { managerInitials, type Manager, type ManagerWithArtists } from "@/lib/managers";
import { cn } from "@/lib/utils";
import { artistImage, fallbackToOriginal } from "@/lib/artist-image";

// Roster-ul Global Records, comun pentru Portofoliu și Acces: poza (cerc), numele, contul de artist și managerul lui.

export type RosterArtist = {
  id: string;
  name: string;
  slug: string | null;
  image_url: string | null;
  profile_url: string | null;
  label: string | null;
};

/** Managerul unui artist, cât trebuie pentru insignă și pentru eticheta din dashboard. */
export type ManagerRef = Pick<Manager, "id" | "name" | "focus" | "photo_url" | "demo">;

/** artist = are cont de artist; manager = managerul care îl coordonează (manager_artists), dacă are. */
export type AccessFlags = { artist: boolean; manager: ManagerRef | null };

/** Contul de artist (din lista de conturi) și managerul (din manager_artists) pentru fiecare artist. */
export function accessByArtist(accounts: readonly Account[], managers: readonly ManagerWithArtists[] = []): Map<string, AccessFlags> {
  const map = new Map<string, AccessFlags>();
  const flagsFor = (id: string) => {
    const flags = map.get(id) ?? { artist: false, manager: null };
    map.set(id, flags);
    return flags;
  };
  for (const acc of accounts) {
    if (acc.artist_id && acc.role === "artist") flagsFor(acc.artist_id).artist = true;
  }
  for (const m of managers) {
    const ref: ManagerRef = { id: m.id, name: m.name, focus: m.focus, photo_url: m.photo_url, demo: m.demo };
    for (const id of m.artist_ids) flagsFor(id).manager = ref;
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
    return <img src={artistImage(artist.image_url, size <= 40 ? 96 : 256)} onError={fallbackToOriginal(artist.image_url)} alt={artist.name} loading="lazy" decoding="async" style={style} className={cn("shrink-0 rounded-full object-cover", className)} draggable={false} />;
  }
  return (
    <span style={{ ...style, fontSize: size / 3 }} className={cn("flex shrink-0 items-center justify-center rounded-full bg-muted font-medium text-muted-foreground", className)}>
      {initials(artist.name)}
    </span>
  );
}

/** Insigna „Artist” (verde) când artistul are cont de artist. */
export function AccessPills({ flags, className }: { flags?: AccessFlags; className?: string }) {
  return (
    <span className={cn("flex h-4 items-center justify-center gap-1", className)}>
      {flags?.artist && (
        <span className="rounded-full border border-role-artist/50 bg-role-artist/10 px-1.5 text-[10px] leading-3.5 text-role-artist" title="Are cont de artist">
          Artist
        </span>
      )}
    </span>
  );
}

/** Cercul managerului: poza lui sau inițialele pe un gradient albastru. */
export function ManagerAvatar({
  manager,
  size = 64,
  className,
}: {
  manager: Pick<Manager, "name" | "photo_url">;
  size?: number;
  className?: string;
}) {
  const style = { width: size, height: size };
  if (manager.photo_url) {
    // Poza e în bucket-ul public „clips”: <img> simplu.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={manager.photo_url} alt={manager.name} style={style} className={cn("shrink-0 rounded-full object-cover", className)} draggable={false} />;
  }
  return (
    <span
      style={{ ...style, fontSize: Math.max(9, size / 2.8) }}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-linear-135 from-role-manager via-role-manager/80 to-role-manager/45 font-heading font-semibold tracking-wide text-role-manager-ink",
        className,
      )}
      aria-label={manager.name}
    >
      {managerInitials(manager.name)}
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
                <span className="relative block">
                  <ArtistAvatar artist={a} />
                  {flags?.manager && (
                    <span title={`Manager: ${flags.manager.name}`} className="absolute -right-1 -bottom-1 rounded-full ring-2 ring-card">
                      <ManagerAvatar manager={flags.manager} size={26} />
                    </span>
                  )}
                </span>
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
