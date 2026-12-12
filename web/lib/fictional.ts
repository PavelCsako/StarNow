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

// Piese reale ale artiștilor din roster: [titlu, data lansării]. Data e prima apariție (Apple Music / Spotify),
// confirmată de clipul oficial de pe YouTube. Toate cifrele campaniilor rămân fictive.
// Un artist cu mai puține piese confirmate decât campanii generate arată doar campaniile confirmate.
const SONGS: Record<string, readonly (readonly [string, string])[]> = {
  "adi": [["Când timpul face paşi", "2026-10-29"], ["Lângă tine vreau să stau", "2026-07-22"], ["Ochi de ciocolată", "2026-03-13"], ["Ce ochi albaștri ai", "2025-10-30"]],
  "alina-eremia": [["Nobody", "2026-10-08"], ["Let's Do It", "2026-09-24"], ["Closure", "2026-07-16"], ["Genul ăla", "2026-06-11"], ["Iubirea într-un om", "2026-03-05"]],
  "ami": [["Doar un om pe acest Pământ", "2026-12-04"], ["Sa Danseze Fetele", "2026-05-15"], ["Urăsc să te iubesc", "2025-02-24"], ["INTERSTELAR", "2024-10-03"]],
  "andrei-banuta": [["Decembrie", "2026-12-03"], ["Nimeni", "2026-11-06"], ["Atat de tare", "2026-08-26"]],
  "andrei-ursu": [["Cu tine vreau să îmbătrânesc", "2026-11-27"], ["Aici, acum si atat", "2026-09-30"], ["La bine, la rău", "2026-08-06"], ["Povești în doi", "2026-06-19"], ["Trenul", "2026-05-14"]],
  "antonia": [["Levitate", "2026-05-11"], ["Tiritera", "2025-10-17"], ["S.O.S.", "2025-09-05"], ["Nu mai am pentru tine", "2024-12-13"], ["Ploi de Tequila", "2024-08-16"]],
  "bastien": [["Call my name", "2026-08-28"], ["Toata vara", "2026-07-17"], ["drama.", "2026-04-16"], ["SEMI", "2025-11-14"], ["Gata de zbor", "2024-11-15"], ["Mai bine așa", "2024-04-19"]],
  "bianca-dragomir": [["Demnitate", "2025-10-31"], ["Așa-i femeia", "2024-11-21"], ["Tatuaj", "2024-08-16"], ["O inimă în plus", "2024-04-12"]],
  "carlas-dreams": [["Seara asta", "2026-11-11"], ["Mai e", "2026-10-05"]],
  "cezar-guna": [["FAMIGLIA", "2026-12-04"], ["Mercedes Mafia", "2026-09-25"], ["Ochi de panamera", "2026-08-21"]],
  "dayana": [["Butterfly", "2026-02-20"], ["HOLY", "2025-07-18"], ["Până la Cer", "2025-06-06"], ["Into The Light", "2023-06-02"]],
  "dj-project": [["O întâmplare", "2026-10-29"], ["Ce a fost", "2026-06-18"], ["Inimile noastre", "2026-03-27"]],
  "domino": [["Ela", "2024-10-24"], ["Ai fi vrut să pleci", "2023-04-27"], ["Fetițe dulci", "2022-11-25"], ["Ghost", "2021-04-29"], ["GODO", "2021-03-30"], ["Sacré Lips", "2021-02-18"]],
  "em44": [["Când timpul face paşi", "2026-10-29"], ["Inimă împiedicată", "2026-06-18"], ["În căutarea fericirii", "2026-04-16"], ["Fluturi", "2026-03-24"]],
  "erika-isac": [["Îmi iau greșelile", "2026-12-11"], ["Blestem", "2026-12-04"], ["4 străzi", "2026-11-10"], ["Alintă-mă", "2026-03-20"], ["Push It", "2025-10-24"]],
  "eva-timush": [["Știu, scuze", "2026-05-08"], ["Money", "2025-11-14"], ["Fantasy", "2025-07-03"], ["O Piesă RnB", "2025-03-14"], ["Îmi place ploaia", "2025-02-14"]],
  "florianrus": [["Ceruri Aurii", "2026-12-11"], ["Dă-mi, Doamne", "2026-10-02"], ["Atâtea inimi", "2026-07-03"], ["Fă-mă, fă-mă", "2026-04-28"]],
  "gran-error": [["Feel It in Your Body", "2026-08-21"], ["Unde mi-am dorit", "2026-05-26"], ["Levitate", "2026-05-11"]],
  "holy-molly": [["ascunsă", "2026-11-26"], ["5 minute", "2026-10-22"], ["Anul în care ne-am iubit", "2026-09-10"], ["Free", "2026-07-10"], ["Atâtea inimi", "2026-07-03"], ["Iubirea naște monștri", "2026-04-17"]],
  "inna": [["Morenito", "2026-06-19"], ["Wizz Away", "2026-06-12"], ["Ya Tabtab", "2026-05-22"], ["Dream Out Loud", "2026-05-07"]],
  "iraida": [["Ultimul Act De Iubire", "2025-11-21"], ["Alte lumi", "2025-11-21"], ["Mă topesc", "2025-11-21"], ["Viceversa", "2025-11-21"], ["Arma perfectă", "2025-11-21"]],
  "irina-rimes": [["Picătura chinezească", "2026-11-12"], ["Oare m-ai iubi", "2026-09-25"], ["Există", "2026-05-22"]],
  "killa-fonic": [["S.O.S.", "2025-10-24"], ["Bebesita", "2025-06-20"], ["SHIVA", "2025-05-28"]],
  "majii": [["Nevoie de Aripi", "2026-12-11"], ["Aici", "2024-12-11"], ["Vineri 13", "2023-06-23"]],
  "minelli": [["Ceruri Aurii", "2026-12-11"], ["Full Option", "2026-07-10"], ["Sun Goes Down", "2026-05-22"], ["Yesterday", "2026-04-17"], ["Azucar", "2025-10-31"]],
  "nicole-cherry": [["Habar n-ai tu", "2026-09-25"], ["Infinit", "2026-09-08"], ["No No No", "2026-06-26"]],
  "noua-unspe": [["XS", "2024-12-18"], ["UNDEVA", "2024-07-11"], ["s p e c t a c o l a l b", "2024-04-17"]],
  "randi": [["Îmi place ploaia", "2025-02-14"], ["Somnambul", "2024-06-28"], ["Singur acum", "2023-11-10"], ["Comete", "2023-02-17"], ["Carina", "2022-09-23"]],
  "rares": [["Ai tot ce ai nevoie", "2026-11-04"], ["Azi pot să mor fericit", "2026-10-02"], ["Regele 2", "2026-06-19"], ["Regele pe reggaeton", "2026-05-08"], ["Apus de soare", "2026-04-22"]],
  "sickotoy": [["Nobody", "2026-10-08"], ["Feel It in Your Body", "2026-08-21"], ["Yesterday", "2026-04-17"]],
  "spania-99": [["G Love", "2025-10-02"], ["Verișoara", "2025-03-13"], ["Turbina", "2024-08-30"], ["Vino mai aproape", "2024-06-19"], ["Amantul", "2024-04-26"]],
  "stefania": [["Cool Girl", "2026-11-19"], ["Atat de tare", "2026-08-26"], ["Kiss", "2026-08-13"]],
  "the-motans": [["Minunata lume nouă", "2026-10-23"], ["Oare m-ai iubi", "2026-09-25"], ["Starea mea de bine", "2026-09-04"], ["Telefonul", "2026-06-26"], ["Unde mi-am dorit", "2026-05-26"], ["La Galop", "2026-05-14"]],
  "vescan": [["Absența Ta", "2026-09-05"], ["Indigo", "2026-06-12"], ["Old Friend", "2025-12-09"], ["Campionul din Tine", "2023-08-04"]],
  "yuka": [["Cu tine vreau să îmbătrânesc", "2026-11-27"], ["Cioburi", "2025-10-15"], ["Delulu", "2025-09-18"], ["Mare îndrăgosteală", "2025-08-21"], ["Fraiere", "2025-04-24"]],
  "zodier": [["O crimă", "2026-09-24"], ["Anul în care ne-am iubit", "2026-09-10"], ["Telefonul", "2026-06-26"], ["Ciao, Ciao", "2026-04-30"]],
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
  const songs = SONGS[slug];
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
      title: songs?.[i]?.[0] ?? shuffled[i],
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

  // Data reală a piesei înlocuiește data generată (ziua de filmare rămâne la aceeași distanță de ea).
  // Se face după generare, ca cifrele fiecărei campanii să nu se schimbe.
  if (songs) {
    campaigns.forEach((c, i) => {
      const date = songs[i]?.[1];
      if (!date) return;
      const shootGap = Date.parse(c.releaseDate) - Date.parse(c.shootDay);
      c.releaseDate = date;
      c.shootDay = toDay(Date.parse(date) - shootGap);
    });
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
      const plannedMs = releaseAt + r.int(-10, 12) * DAY_MS + (hour - 12) * 3_600_000 + r.int(0, 59) * 60_000;
      // Niciun clip „publicat” în viitor, la piesele lansate de curând.
      const publishedMs = Math.min(plannedMs, anchorMs - DAY_MS);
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

  // Campaniile fără o piesă confirmată ies abia acum, după ce generatorul a fost consumat ca înainte.
  if (songs && songs.length < campaigns.length) {
    const dropped = new Set(campaigns.splice(songs.length).map((c) => c.id));
    videos.splice(0, videos.length, ...videos.filter((v) => !dropped.has(v.campaignId)));
  }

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
