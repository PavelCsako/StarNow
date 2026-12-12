// Codul de acces, de forma INNA-7K3P-Q9XM-2DFA (artist) sau INNA-MGR-7K3P-Q9XM-2DFA (managerul artistului):
// slug-ul contului + 12 caractere aleatorii. În Supabase Auth, contul are emailul intern {slug}@starnow.invalid
// (domeniul .invalid e rezervat, nu primește emailuri), iar parola e partea aleatorie.
// Artistul și managerul scriu doar codul; label-ul îl poate genera din nou oricând.

export const CODE_EMAIL_DOMAIN = "starnow.invalid";

// Fără 0/O și 1/I/L, ca să nu se confunde la dictat. 12 caractere din 31 ≈ 59 de biți: nu se poate ghici.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const SECRET_LENGTH = 12;

export function slugify(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
  return slug || "artist";
}

/** Partea secretă a codului. Se apelează în handlere sau pe server, nu la randare. */
export function newSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(SECRET_LENGTH));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** Slug-ul contului: al artistului, sau cu „-mgr” pentru managerul lui. */
export function accountSlug(artistSlug: string, role: "artist" | "manager"): string {
  return role === "manager" ? `${artistSlug}-mgr` : artistSlug;
}

export function codeEmail(slug: string): string {
  return `${slug}@${CODE_EMAIL_DOMAIN}`;
}

export function isCodeAccount(email: string | null | undefined): boolean {
  return Boolean(email?.endsWith(`@${CODE_EMAIL_DOMAIN}`));
}

export function formatCode(slug: string, secret: string): string {
  return `${slug.toUpperCase()}-${secret.slice(0, 4)}-${secret.slice(4, 8)}-${secret.slice(8, 12)}`;
}

/** „inna-7k3p q9xm-2dfa” → emailul intern și parola. null dacă nu arată ca un cod. */
export function parseCode(input: string): { email: string; password: string } | null {
  const clean = input.trim().toUpperCase().replace(/\s+/g, "");
  const match = clean.match(/^([A-Z0-9-]+?)-?([A-Z0-9]{4})-?([A-Z0-9]{4})-?([A-Z0-9]{4})$/);
  if (!match) return null;
  const slug = match[1].replace(/-+$/, "").toLowerCase();
  if (!slug) return null;
  return { email: codeEmail(slug), password: match[2] + match[3] + match[4] };
}
