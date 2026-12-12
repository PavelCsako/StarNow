import { supabase } from "@/lib/supabase";

// Fișierele din Supabase Storage. Căile sunt cele din plan/hackathon.md → „Contractele dintre părți”:
// raw/{campaign_id}/… (privat) · clips/{campaign_id}/… (public) · kits/{campaign_id}/… (privat).

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Supabase Free primește maximum 50 MB pe fișier (limita e setată și pe bucket-uri, în schema.sql).
export const MAX_UPLOAD_MB = 50;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

/**
 * Urcă un fișier direct din browser în Storage și raportează progresul (0–100).
 * Nu trece prin API-ul Next.js, fiindcă pe Vercel o cerere are maximum 4,5 MB.
 * Suprascrie fișierul dacă există deja (x-upsert).
 */
export function uploadWithProgress(
  bucket: string,
  path: string,
  file: Blob,
  onProgress?: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!url || !key) {
      reject(new Error("Lipsesc cheile Supabase din web/.env.local"));
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${url}/storage/v1/object/${bucket}/${encodePath(path)}`);
    xhr.setRequestHeader("Authorization", `Bearer ${key}`);
    xhr.setRequestHeader("apikey", key);
    xhr.setRequestHeader("x-upsert", "true");
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(readError(xhr.responseText) ?? `Upload-ul a eșuat (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error("Conexiunea s-a întrerupt în timpul upload-ului"));
    xhr.send(file);
  });
}

/** Link temporar pentru un fișier dintr-un bucket privat (raw, kits). null dacă fișierul nu există. */
export async function signedUrl(bucket: string, path: string, seconds = 3600): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, seconds);
  return error ? null : data.signedUrl;
}

/** Fișierele dintr-un folder al unui bucket (fără subfoldere). */
export async function listFiles(bucket: string, folder: string): Promise<{ name: string; size: number }[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.storage.from(bucket).list(folder, { limit: 200, sortBy: { column: "name", order: "asc" } });
  if (error || !data) return [];
  return data
    .filter((item) => item.id !== null) // folderele vin cu id null
    .map((item) => ({ name: item.name, size: Number(item.metadata?.size ?? 0) }));
}

/** URL-ul public al unui clip. `fullPath` conține bucket-ul, de exemplu `clips/{campaign_id}/{clip_id}_song.mp4`. */
export function publicUrl(fullPath: string): string {
  if (fullPath.startsWith("/reels/")) return fullPath;
  return `${url}/storage/v1/object/public/${encodePath(fullPath)}`;
}

/** Nume de fișier sigur pentru Storage: fără diacritice, spații sau caractere speciale. */
export function safeFileName(name: string): string {
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  const clean = base
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "fisier";
  return ext ? `${clean}.${ext}` : clean;
}

/** Extensia unui fișier, cu litere mici (mp3, wav, mp4, mov). */
export function fileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

function readError(body: string): string | null {
  try {
    const parsed = JSON.parse(body) as { message?: string; error?: string };
    return parsed.message ?? parsed.error ?? null;
  } catch {
    return null;
  }
}
