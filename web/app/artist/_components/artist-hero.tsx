"use client";

import Link from "next/link";
import { History, Plus, QrCode } from "lucide-react";
import { useCampaign } from "@/components/campaign/campaign-context";
import { daysUntil, formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";

// Pagina principală a artistului, ca în prototip: numele mare pe fundal, cu poza din roster-ul Global Records
// (o afișăm, nu o copiem), o lumină care mătură încet fundalul și un egalizator lângă nume.
// Fără poză în roster: fundal cu luminile verzi ale aplicației.

const ON_PHOTO = "border-white/40 bg-black/35 text-white backdrop-blur hover:border-white hover:bg-black/55 hover:text-white";

export function ArtistHero({ onQr }: { onQr: () => void }) {
  const { artist, campaign, campaigns } = useCampaign();
  if (!artist) return null;

  // Numele se micșorează după lungime, ca „Carla's Dreams” să încapă la fel de bine ca „INNA”.
  const letters = Math.max(4, artist.name.length);
  const nameSize = `clamp(3.25rem, ${Math.min(26, 190 / letters).toFixed(1)}cqw, 15rem)`;
  const until = campaign ? daysUntil(campaign.release_date, new Date()) : null;
  const songs = campaigns.slice(0, 4).map((c) => c.song_title);

  return (
    <section
      className="relative isolate grid min-h-[min(72vh,640px)] content-end overflow-hidden rounded-[28px] bg-black text-white"
      style={{ containerType: "inline-size" }}
      aria-label={`Pagina lui ${artist.name}`}
    >
      {artist.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={artist.image_url} alt="" className="absolute inset-0 -z-20 size-full object-cover object-top" />
      ) : (
        <div
          className="absolute inset-0 -z-20"
          style={{
            background:
              "radial-gradient(60% 70% at 20% 10%, rgba(60,179,113,.55), transparent 70%), radial-gradient(50% 60% at 90% 30%, rgba(34,139,34,.5), transparent 70%), radial-gradient(70% 60% at 50% 110%, rgba(47,79,79,.9), transparent 70%), #000",
          }}
          aria-hidden
        />
      )}
      <div
        className="absolute inset-0 -z-10"
        style={{ background: "linear-gradient(180deg, rgba(0,0,0,0) 30%, rgba(0,0,0,.82) 100%)" }}
        aria-hidden
      />
      <div className="sn-sweep" aria-hidden />

      <div className="grid gap-4 px-5 pt-24 pb-7 sm:px-10 sm:pb-9">
        {songs.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Campaniile din StarNow">
            {songs.map((song) => (
              <li key={song} className="rounded-full border border-white/30 bg-black/35 px-3 py-1.5 text-[13px] backdrop-blur">
                {song}
              </li>
            ))}
          </ul>
        )}
        <h1 className="font-display leading-[0.85] font-normal uppercase [overflow-wrap:anywhere]" style={{ fontSize: nameSize }}>
          {artist.name}
          <span className="sn-eq" aria-hidden>
            <i />
            <i />
            <i />
            <i />
          </span>
        </h1>
        <p className="max-w-[40em] text-lg text-white/85">
          {campaign ? (
            <>
              Lansezi „{campaign.song_title}” pe {formatDate(campaign.release_date)}
              {until !== null && (until > 0 ? `, peste ${until} ${until === 1 ? "zi" : "zile"}` : until === 0 ? ", azi" : "")}.
              {" "}
              {artist.label ?? "Global Records"}.
            </>
          ) : (
            <>Încarcă piesa și filmările, iar AI-ul face clipurile și kitul pentru fani.</>
          )}
        </p>
        <div className="flex flex-wrap gap-2.5">
          <Button asChild size="lg">
            <Link href="/artist/campanie/noua">
              <Plus data-icon="inline-start" />
              Campanie nouă
            </Link>
          </Button>
          <Button size="lg" variant="outline" className={ON_PHOTO} onClick={onQr}>
            <QrCode data-icon="inline-start" />
            Codul tău QR
          </Button>
          <Button asChild size="lg" variant="outline" className={ON_PHOTO}>
            <Link href="/artist/istoric">
              <History data-icon="inline-start" />
              Istoricul videoclipurilor
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
