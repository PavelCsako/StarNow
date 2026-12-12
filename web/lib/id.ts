/**
 * UUID v4 generat în browser. `crypto.randomUUID()` merge doar pe https și localhost;
 * pe http din rețeaua locală (de exemplu un telefon pe 192.168.x.x:3000) folosim getRandomValues.
 * Se apelează doar în event handlere, nu în timpul randării.
 */
export function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
