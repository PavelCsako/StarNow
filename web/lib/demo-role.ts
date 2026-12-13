// Contul demo, fără parolă. Pe prima pagină vizitatorul (de exemplu juriul) apasă „Intră ca Label / Manager / Artist”
// și intră direct, cu datele demo: artista INNA și managera ei, Ioana Stan. Nu se creează nicio sesiune Supabase:
// AuthProvider dă un profil fix pentru rolul ales, iar citirile merg cu cheia publică, exact ca până acum.
// Rolul ales stă în browser (localStorage), ca un tab nou sau un refresh să rămână în același cont. Fiecare tab îl ține
// apoi în memorie, ca două taburi deschise pe zone diferite să nu se schimbe unul pe altul. Fără localStorage
// (unele ferestre private) ține până la refresh, iar AuthGate îl alege din nou după pagina deschisă.
// Ca datele demo să rămână la fel pentru toți, în demo se opresc scrierile din zona artistului (lib/supabase.ts),
// montajul și upload-urile (lib/start-montage.ts, lib/storage.ts) și schimbările de acces (lib/accounts.ts).
// Fluxurile managerului și ale fan page-urilor merg: supabase/reset_demo.sql le readuce la starea inițială.
// Conturile reale (codurile de acces, emailul și parola label-ului) merg ca înainte, din /login.

export type DemoRole = "admin" | "manager" | "artist";

/** Managera demo (supabase/auth.sql): Ioana Stan, care se ocupă de INNA. */
export const DEMO_MANAGER_ID = "00000000-0000-0000-0000-0000000000e1";

/** Rolul în texte: „Cont demo de manager”. */
export const DEMO_ROLE_NAME: Record<DemoRole, string> = { admin: "label", manager: "manager", artist: "artist" };

export const DEMO_NO_SAVE = "În contul demo, modificările de aici nu se salvează.";
export const DEMO_NO_MONTAGE = "În contul demo, montajul nu pornește. Reel-urile de aici sunt deja făcute de StarNow.";
export const DEMO_NO_ACCESS = "În contul demo nu se generează coduri de acces și nu se schimbă managerii.";

/** Tabelele în care se poate scrie și din demo: aprobările, drop-urile, simulările și aplicările fan page-urilor. */
export const DEMO_WRITABLE_TABLES: ReadonlySet<string> = new Set(["fan_pages", "drops", "drop_deliveries", "uploads", "stats"]);

/** Codul erorii întoarse când o scriere e oprită în demo. */
export const DEMO_BLOCKED = "STARNOW_DEMO";

const AUTH_REQUIRED = process.env.NEXT_PUBLIC_AUTH_REQUIRED === "true";
const STORAGE_KEY = "starnow.demo.role";
const EVENT = "starnow:demo-role";
const ROLES: readonly string[] = ["admin", "manager", "artist"];

let current: DemoRole | null | undefined; // undefined = încă necitit din localStorage
let exitOnHome = false;

function isDemoRole(value: unknown): value is DemoRole {
  return typeof value === "string" && ROLES.includes(value);
}

/** Rolul demo ales în browserul ăsta, sau null. Doar când aplicația cere cont (altfel totul e deschis oricum). */
export function getDemoRole(): DemoRole | null {
  if (!AUTH_REQUIRED || typeof window === "undefined") return null;
  if (current === undefined) {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      current = isDemoRole(stored) ? stored : null;
    } catch {
      current = null;
    }
  }
  return current;
}

/** Intră în contul demo al rolului (null = ieși din demo). Se apelează din handlere sau efecte, nu la randare. */
export function setDemoRole(role: DemoRole | null) {
  if (typeof window === "undefined") return;
  current = role;
  try {
    if (role) window.localStorage.setItem(STORAGE_KEY, role);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // fără localStorage: rolul ține până la refresh
  }
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeDemoRole(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}

/**
 * „Ieși din contul demo”: rolul se șterge abia pe prima pagină (HubSections), ca pagina din care pleci
 * să nu redeschidă contul demo cât timp se face navigarea.
 */
export function exitDemoOnHome() {
  exitOnHome = true;
}

/** true o singură dată după exitDemoOnHome(). */
export function takeDemoExit(): boolean {
  const pending = exitOnHome;
  exitOnHome = false;
  return pending;
}

/** Contul demo potrivit unei pagini: cel mai specific dintre rolurile permise (label-ul are voie oricum peste tot). */
export function demoRoleFor(roles: readonly DemoRole[]): DemoRole {
  return roles.find((role) => role !== "admin") ?? "admin";
}
