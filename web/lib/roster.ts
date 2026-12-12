// Roster-ul Global Records, citit din pagina publică https://globalrecords.com/our-artists/
// (pluginul WordPress „The Grid”: fiecare artist e un <article class="tg-item"> cu poză, link și nume).

export const ROSTER_SOURCE = "https://globalrecords.com/our-artists/";
export const ROSTER_LABEL = "Global Records";

export type RosterArtist = { name: string; slug: string; image_url: string | null; profile_url: string };

const ENTITIES: Record<string, string> = { "&amp;": "&", "&rsquo;": "’", "&#8217;": "’", "&#039;": "'", "&quot;": '"', "&nbsp;": " " };

function decode(text: string): string {
  return text.replace(/&[a-z#0-9]+;/gi, (entity) => ENTITIES[entity] ?? entity).trim();
}

export function parseRoster(html: string): RosterArtist[] {
  const artists = new Map<string, RosterArtist>();
  for (const card of html.split('<article class="tg-item').slice(1)) {
    const profileUrl = card.match(/href="(https:\/\/globalrecords\.com\/our-artists\/([^/"]+)\/?)"/);
    const name = card.match(/<h2 class="tg-item-title[^"]*">([^<]+)<\/h2>/);
    if (!profileUrl || !name) continue;
    const image = card.match(/tg-item-image"\s+style="background-image:\s*url\(([^)]+)\)/);
    const slug = profileUrl[2].toLowerCase();
    artists.set(slug, {
      name: decode(name[1]),
      slug,
      image_url: image ? image[1].replace(/^['"]|['"]$/g, "") : null,
      profile_url: profileUrl[1],
    });
  }
  return [...artists.values()].sort((a, b) => a.name.localeCompare(b.name, "ro"));
}
