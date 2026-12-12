// Date fictive pentru demo: statisticile fiecărui artist din roster, generate determinist din slug.
// Aceleași cifre la fiecare deschidere și pe orice calculator, fără nimic scris în baza de date.
// NU sunt cifrele reale ale artiștilor: orice ecran care le arată poartă eticheta FICTIONAL_NOTE.
// Le folosesc dashboard-urile label-ului (/label) și arhiva din istoricul artistului (/artist/istoric).

export const FICTIONAL_NOTE = "Date fictive, generate pentru demo";
/** „Azi” pentru datele fictive (ziua jurizării). Fix, ca randarea să rămână deterministă. */
export const FICTIONAL_ANCHOR = "2026-12-13";
/** Minute de editare economisite pe clip (aceeași ipoteză ca în dashboard-ul campaniei). */
export const MINUTES_SAVED_PER_VIDEO = 30;

export const FICTIONAL_PLATFORMS = ["tiktok", "instagram", "youtube", "facebook"] as const;
export type FictionalPlatform = (typeof FICTIONAL_PLATFORMS)[number];

export const VIDEO_KINDS = ["teaser", "lipsync", "dance", "bts", "pov", "lyrics", "countdown"] as const;
export type FictionalVideoKind = (typeof VIDEO_KINDS)[number];
export const VIDEO_KIND_LABEL: Record<FictionalVideoKind, string> = {
  teaser: "Teaser",
  lipsync: "Lip-sync",
  dance: "Dans",
  bts: "Behind the scenes",
  pov: "POV",
  lyrics: "Versuri",
  countdown: "Countdown",
};

export type FictionalVideo = {
  id: string;
  campaignId: string;
  campaignTitle: string;
  title: string;
  kind: FictionalVideoKind;
  platform: FictionalPlatform;
  postedBy: "official" | "fan";
  /** Pagina de fan care a postat (doar la postedBy = "fan"), fictivă. */
  fanHandle: string | null;
  publishedAt: string; // ISO
  durationS: number;
  views: number;
  likes: number;
  comments: number;
  shares: number;
};

export type FictionalCampaign = {
  id: string;
  title: string; // titlu fictiv de piesă
  releaseDate: string; // YYYY-MM-DD
  shootDay: string; // YYYY-MM-DD, ziua de filmare
  rawFiles: number; // filmări încărcate în ziua de filmare
  rawMinutes: number; // minute de material brut
  clips: number; // clipuri generate
  published: number; // clipuri publicate
  views: number; // total, oficial + fani
  fanViews: number;
  fanPages: number; // pagini de fani care au postat din kit
};

export type FictionalMonth = {
  month: string; // YYYY-MM
  label: string; // „dec. 2026”
  official: number; // vizualizări pe conturile oficiale
  fans: number; // vizualizări pe fan page-uri
  followers: number; // urmăritori la final de lună, toate platformele
};

export type FictionalArtistStats = {
  slug: string;
  name: string;
  /** Intern: mărimea folosită la generare. Nu-l afișa ca etichetă (ar părea o judecată despre un artist real). */
  tier: "superstar" | "mare" | "în creștere" | "nou";
  followers: Record<FictionalPlatform, number>;
  totalFollowers: number;
  followersGrowthPct: number; // ultimele 30 de zile, procente (ex. 4.2)
  engagementRate: number; // 0..1
  monthly: FictionalMonth[]; // ultimele 12 luni, cronologic
  campaigns: FictionalCampaign[]; // cea mai recentă prima
  videos: FictionalVideo[]; // cele mai văzute clipuri din fiecare campanie, cel mai nou primul
  fanPages: { approved: number; pending: number; discovered: number; rejected: number };
  audience: { country: string; share: number }[]; // top țări + „Altele”, suma = 1
  ages: { range: string; share: number }[]; // suma = 1
  hours: number[]; // 24 de valori 0..1: cât de activ e publicul la fiecare oră
  totals: { views: number; fanViews: number; videos: number; rawFiles: number; hoursSaved: number };
};

// Piese reale ale artiștilor din roster, verificate pe Spotify (profilurile legate din globalrecords.com/our-artists).
// Doar titlurile sunt reale: datele de lansare și toate cifrele campaniilor rămân fictive.
const SONGS: Record<string, readonly string[]> = {
  "adi": ["Rai", "Ultima oară", "Totul meu", "Beau Beau", "Tatuaj"],
  "alina-eremia": ["Cerul Roşu", "Umeri de piatră", "Cum se face", "Când luminile se sting", "Poartă-mă"],
  "ami": ["Te aștept diseară", "Trumpet Lights", "Somnu' nu mă ia", "Enigma", "Mă omoară"],
  "andrei-banuta": ["Afară plouă", "Pe veci și ceva", "Ring Ding Ding", "De la cer la pământ", "Asta Este O Papusa"],
  "andrei-ursu": ["Îndrăgostiți de atâtea ori", "Beau cu timpul", "O nouă viață", "Hai, inimă!", "A cui e vina"],
  "antonia": ["Marabou", "Matame", "Amya", "Iubirea Mea", "Suna-Ma"],
  "bastien": ["Paris to London", "Lady", "Toata vara", "Serenada", "Copiii Care Am Fost", "Strânge-mă în brațe"],
  "bianca-dragomir": ["Așa-i femeia", "O inimă în plus", "Demnitate", "Strânge-mă în brațe, Mama", "Străin"],
  "carlas-dreams": ["Te Rog", "Acele", "Imperfect", "Sub Pielea Mea", "Seara De Seara"],
  "cezar-guna": ["Picasso", "Șefa", "LOIALITATE", "Cerculete", "Aici și Acum"],
  "dayana": ["Before I Die", "Best For You", "Up for Love", "Into The Light", "Redeemer", "Silence"],
  "dj-project": ["Cheia Inimii Mele", "4 Camere", "Miracle Love", "Hotel", "Slăbiciuni"],
  "domino": ["Sacré Lips", "Ghost", "GODO", "Nu ajung acasă", "Bota", "De nu-mi dai iubirea ta"],
  "em44": ["Zburătorul", "Ultima dată", "Fun", "The City", "Control"],
  "erika-isac": ["4 străzi", "Regreți", "Blestem", "Boo Hoo", "Femei", "Lumea toată"],
  "eva-timush": ["Falling", "Știu, scuze", "O Piesă RnB", "Colegi de apartament", "Te-am sunat"],
  "florianrus": ["Pură ficțiune", "Partea mea de vină", "Dă-mi, Doamne", "N-am mai iubit așa pe nimeni", "Dacă m-ai iubit cândva"],
  "gran-error": ["Slow Dance", "Buona sera", "Shukar", "Mezzanine", "Unde mi-am dorit"],
  "holy-molly": ["Shot a friend", "Twinkle Twinkle", "Plouă", "Bang Bang", "5 minute", "C'est la vie"],
  "inna": ["Hot", "Caliente", "Sun Is Up", "Amazing", "UP"],
  "iraida": ["Lume, Lume", "Supernova", "Fool Me", "Ultimul Act De Iubire", "Opriți planeta"],
  "irina-rimes": ["Visele", "Cosmos", "Picătura chinezească", "Să nu uiți cât te-am iubit", "Octombrie Rosu"],
  "killa-fonic": ["Niciun Glonț Nu Doare Cât Dragostea", "Cum Am Știut", "ARD", "Magdalena", "Piesa Noastra"],
  "majii": ["Vineri 13", "Aici", "Tare", "Plângeam când îi vedeam", "Să te întorci", "Amintirea ta"],
  "minelli": ["Rampampam", "MMM", "Nothing Hurts", "Illusion", "Full Option"],
  "nicole-cherry": ["Dansează amândoi", "Cine iubește", "Habar n-ai tu", "Florile Tale", "Scrie-mi pe suflet"],
  "noua-unspe": ["ZODIAC", "PRINCESS", "SPUNE-MI", "Bonnie & Clyde", "REGINA"],
  "randi": ["Ochii Aia Verzi", "Dansam", "Prietena ta", "Spune Tu", "Dincolo de Marte"],
  "rares": ["Sâmbătă seară", "Cel mai fericit de pe pǎmânt", "Azi pot să mor fericit", "Ce te-ai face tu", "Apus de soare"],
  "sickotoy": ["Addicted", "Said and Done", "Too Deep", "Touché", "Nobody"],
  "spania-99": ["Sun la S.O.S", "Verișoara", "Aprinde-L, Tată", "Amantul", "Fara Griji"],
  "stefania": ["Te sun eu", "Tot cu tine aș greși", "Dis-Moi", "Cool Girl", "Langa Tine"],
  "the-motans": ["Înainte Să Ne Fi Născut", "Versus", "Jackpot", "La Nesfârșit", "Gata de zbor", "Poem"],
  "vescan": ["Piesa Mea Preferată", "Absența Ta", "Am Uitat Sa Mai Fim Oameni", "Iartă-mă lume", "Campionul din Tine"],
  "yuka": ["Clipe", "Waste Your Love", "Aripi De Nisip", "Ba e soare, ba e ploaie", "Strada iubirii"],
  "zodier": ["O viață cu tine", "Albastru răsărit", "Fără uși", "Valuri", "Nu te las"],
};
// Pentru un artist adăugat în roster după lista de mai sus.
const TITLES = [
  "Străzi de vară", "Lumini de mai", "Ritm de noapte", "Vară pe repeat", "Inimă de oraș", "Ecou în sticlă",
  "Până la ziuă", "Valuri de catifea", "Aur pe nisip", "Noapte de cristal", "Dans pe acoperiș", "Departe de radar",
  "Semnal slab", "Cer de neon", "Fără frână", "Zbor de hârtie", "Ultimul tren", "Febră de iulie",
];
const COUNTRIES = [
  "Republica Moldova", "Italia", "Spania", "Germania", "Turcia", "Polonia", "Franța", "Marea Britanie", "SUA", "Grecia",
  "Bulgaria", "Ungaria",
];
const FAN_SUFFIXES = ["daily", "fanclub", "updates", "romania", "world", "edits", "vibes", "army"];
const AGE_RANGES = ["13–17", "18–24", "25–34", "35–44", "45+"];
const MONTHS_RO = ["ian.", "feb.", "mar.", "apr.", "mai", "iun.", "iul.", "aug.", "sept.", "oct.", "nov.", "dec."];

// FNV-1a + mulberry32: un generator mic, cu aceeași secvență pentru același text.
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    between: (min: number, max: number) => min + (max - min) * next(),
    int: (min: number, max: number) => Math.floor(min + (max - min + 1) * next()),
    pick: <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)],
    // Fisher–Yates: aceeași ordine în orice browser (un sort cu comparator aleator depinde de motorul JS).
    shuffle: <T,>(list: readonly T[]) => {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

const DAY_MS = 86_400_000;
const toDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const round = (n: number, step: number) => Math.max(0, Math.round(n / step) * step);

function slugOf(artist: { slug?: string | null; name: string }): string {
  return (artist.slug ?? artist.name).toLowerCase().trim();
}

/** Statisticile fictive ale unui artist. Determinist: același artist → aceleași cifre. */
export function fictionalStats(artist: { slug?: string | null; name: string }, anchor = FICTIONAL_ANCHOR): FictionalArtistStats {
  const slug = slugOf(artist);
  const r = rng(hash(slug));
  const anchorMs = Date.parse(`${anchor}T12:00:00Z`);

  // Mărimea artistului: artista demo e cea mai mare, ceilalți ies la întâmplare (dar mereu la fel).
  const roll = r.next();
  const tier: FictionalArtistStats["tier"] =
    slug === "inna" || roll < 0.15 ? "superstar" : roll < 0.5 ? "mare" : roll < 0.85 ? "în creștere" : "nou";
  const scale = { superstar: 1, mare: 0.35, "în creștere": 0.12, nou: 0.04 }[tier] * r.between(0.8, 1.2);

  const followers: Record<FictionalPlatform, number> = {
    tiktok: round(scale * r.between(2_500_000, 6_000_000), 100),
    instagram: round(scale * r.between(2_000_000, 5_000_000), 100),
    youtube: round(scale * r.between(900_000, 4_000_000), 100),
    facebook: round(scale * r.between(700_000, 3_000_000), 100),
  };
  const totalFollowers = FICTIONAL_PLATFORMS.reduce((sum, p) => sum + followers[p], 0);
  const followersGrowthPct = Math.round(r.between(tier === "nou" ? 6 : 1.2, tier === "nou" ? 18 : 7.5) * 10) / 10;

  // Campaniile: 3–6 lansări în ultimii ~2 ani, cea mai recentă cu 3–7 săptămâni înainte de „azi”.
  const campaignCount = r.int(3, 6);
  // Amestecarea se face mereu: consumă din generator, iar fără ea s-ar schimba toate cifrele.
  const shuffled = r.shuffle(TITLES);
  const titles = SONGS[slug] ?? shuffled;
  const campaigns: FictionalCampaign[] = [];
  let releaseMs = anchorMs - r.int(21, 50) * DAY_MS;
  for (let i = 0; i < campaignCount; i++) {
    const rawFiles = r.int(8, 30);
    const clips = r.int(18, 42);
    const published = clips - r.int(0, 6);
    // Campaniile recente (cu StarNow) au mai mulți fani care postează din kit.
    const fanShare = i === 0 ? r.between(0.45, 0.7) : i === 1 ? r.between(0.3, 0.5) : r.between(0.1, 0.25);
    const views = round(scale * r.between(8_000_000, 30_000_000), 1000);
    campaigns.push({
      id: `${slug}-c${i + 1}`,
      title: titles[i],
      releaseDate: toDay(releaseMs),
      shootDay: toDay(releaseMs - r.int(14, 25) * DAY_MS),
      rawFiles,
      rawMinutes: Math.round(rawFiles * r.between(2, 6)),
      clips,
      published,
      views,
      fanViews: round(views * fanShare, 1000),
      fanPages: Math.round(r.between(5, 40) * Math.sqrt(scale) * (i === 0 ? 1.6 : 1)),
    });
    releaseMs -= r.int(70, 140) * DAY_MS;
  }

  // Cele mai văzute clipuri din fiecare campanie (până la 12), cu vizualizările împărțite după o lege de putere.
  const videos: FictionalVideo[] = [];
  for (const c of campaigns) {
    const count = Math.min(c.published, 12);
    const weights = Array.from({ length: count }, (_, k) => r.between(0.6, 1) / (k + 1) ** 0.9);
    const weightSum = weights.reduce((a, b) => a + b, 0);
    const releaseAt = Date.parse(`${c.releaseDate}T12:00:00Z`);
    for (let k = 0; k < count; k++) {
      const kind = r.pick(VIDEO_KINDS);
      const fan = r.next() < (c.fanViews / Math.max(c.views, 1)) * 0.8;
      const views = round(((fan ? c.fanViews : c.views - c.fanViews) * 0.7 * weights[k]) / weightSum, 100);
      const hour = r.pick([12, 14, 17, 18, 19, 19, 20, 20, 21, 21, 22]);
      const publishedMs = releaseAt + r.int(-10, 12) * DAY_MS + (hour - 12) * 3_600_000 + r.int(0, 59) * 60_000;
      videos.push({
        id: `${c.id}-v${k + 1}`,
        campaignId: c.id,
        campaignTitle: c.title,
        title: videoTitle(kind, c.title, r),
        kind,
        platform: r.pick(["tiktok", "tiktok", "instagram", "instagram", "youtube", "facebook"] as const),
        postedBy: fan ? "fan" : "official",
        fanHandle: fan ? `@${slug.replace(/-/g, ".")}.${r.pick(FAN_SUFFIXES)}` : null,
        publishedAt: new Date(publishedMs).toISOString(),
        durationS: r.int(7, 45),
        views,
        likes: Math.round(views * r.between(0.05, 0.12)),
        comments: Math.round(views * r.between(0.002, 0.01)),
        shares: Math.round(views * r.between(0.004, 0.02)),
      });
    }
  }
  videos.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  // Ultimele 12 luni: un nivel de bază plus valul fiecărei lansări (60% în luna lansării, 30% luna următoare, 10% apoi).
  const anchorDate = new Date(anchorMs);
  const monthly: FictionalMonth[] = [];
  for (let back = 11; back >= 0; back--) {
    const d = new Date(Date.UTC(anchorDate.getUTCFullYear(), anchorDate.getUTCMonth() - back, 1));
    const month = d.toISOString().slice(0, 7);
    let official = scale * r.between(1_200_000, 2_400_000);
    let fans = official * (0.04 + 0.25 * ((11 - back) / 11) ** 2);
    for (const c of campaigns) {
      const release = new Date(`${c.releaseDate}T12:00:00Z`);
      const offset = (d.getUTCFullYear() - release.getUTCFullYear()) * 12 + d.getUTCMonth() - release.getUTCMonth();
      const share = offset === 0 ? 0.6 : offset === 1 ? 0.3 : offset === 2 ? 0.1 : 0;
      official += (c.views - c.fanViews) * share;
      fans += c.fanViews * share;
    }
    monthly.push({ month, label: `${MONTHS_RO[d.getUTCMonth()]} ${d.getUTCFullYear()}`, official: round(official, 1000), fans: round(fans, 1000), followers: 0 });
  }
  // Urmăritorii cresc spre totalul de azi; luna curentă = totalFollowers.
  const monthlyGrowth = followersGrowthPct / 100;
  for (let i = monthly.length - 1, value = totalFollowers; i >= 0; i--) {
    monthly[i].followers = round(value, 100);
    value = value / (1 + monthlyGrowth * r.between(0.6, 1.3));
  }

  const fanPages = {
    approved: Math.round(r.between(8, 60) * Math.sqrt(scale) + 3),
    pending: r.int(2, 12),
    discovered: r.int(10, 80),
    rejected: r.int(1, 15),
  };

  // Publicul: România pe primul loc, apoi patru țări, restul „Altele”.
  const home = r.between(0.28, 0.62);
  const others = r.shuffle(COUNTRIES).slice(0, 4);
  let left = 1 - home;
  const audience = [{ country: "România", share: home }];
  for (const country of others) {
    const share = left * r.between(0.18, 0.4);
    audience.push({ country, share });
    left -= share;
  }
  audience.push({ country: "Altele", share: left });

  const ageWeights = [r.between(0.08, 0.2), r.between(0.3, 0.45), r.between(0.2, 0.32), r.between(0.06, 0.15), r.between(0.02, 0.08)];
  const ageSum = ageWeights.reduce((a, b) => a + b, 0);
  const ages = AGE_RANGES.map((range, i) => ({ range, share: ageWeights[i] / ageSum }));

  // Activitatea pe ore: minim noaptea, vârf seara (19–22).
  const rawHours = Array.from({ length: 24 }, (_, h) => {
    const evening = Math.exp(-((h - 20.5) ** 2) / 8);
    const noon = 0.45 * Math.exp(-((h - 13) ** 2) / 6);
    return 0.06 + evening + noon + r.between(0, 0.08);
  });
  const maxHour = Math.max(...rawHours);
  const hours = rawHours.map((v) => Math.round((v / maxHour) * 100) / 100);

  const totalVideos = campaigns.reduce((sum, c) => sum + c.published, 0);
  return {
    slug,
    name: artist.name,
    tier,
    followers,
    totalFollowers,
    followersGrowthPct,
    engagementRate: Math.round(r.between(0.035, 0.11) * 1000) / 1000,
    monthly,
    campaigns,
    videos,
    fanPages,
    audience,
    ages,
    hours,
    totals: {
      views: monthly.reduce((sum, m) => sum + m.official + m.fans, 0),
      fanViews: monthly.reduce((sum, m) => sum + m.fans, 0),
      videos: totalVideos,
      rawFiles: campaigns.reduce((sum, c) => sum + c.rawFiles, 0),
      hoursSaved: Math.round((totalVideos * MINUTES_SAVED_PER_VIDEO) / 60),
    },
  };
}

function videoTitle(kind: FictionalVideoKind, song: string, r: ReturnType<typeof rng>): string {
  switch (kind) {
    case "teaser":
      return `Teaser „${song}”`;
    case "lipsync":
      return r.pick(["Lip-sync pe refren", "Refrenul, din mașină", "Lip-sync în oglindă"]);
    case "dance":
      return r.pick(["Dansul din culise", "Coregrafia refrenului", "Dans pe hook"]);
    case "bts":
      return r.pick(["Behind the scenes", "Pauza de pe platou", "Machiaj și repetiții"]);
    case "pov":
      return r.pick(["POV: prima ascultare", "POV: ești în culise", "POV: e ziua lansării"]);
    case "lyrics":
      return r.pick(["Versurile pe ecran", "Versul preferat", "Cântă cu mine"]);
    case "countdown":
      return r.pick(["3 zile până la lansare", "Mâine apare", "Countdown"]);
  }
}
