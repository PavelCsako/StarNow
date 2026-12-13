"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Session } from "@supabase/supabase-js";
import { DEMO_ARTIST_ID } from "@/lib/demo";
import { DEMO_MANAGER_ID, getDemoRole, setDemoRole, subscribeDemoRole } from "@/lib/demo-role";
import { supabase, supabaseConfigured } from "@/lib/supabase";

// Sesiunea (Supabase Auth) și profilul din tabela profiles (supabase/auth.sql).
// Paginile cer cont doar când NEXT_PUBLIC_AUTH_REQUIRED=true; altfel aplicația merge ca înainte, pe artistul demo.
// Fără un cont real, vizitatorul poate fi în contul demo (lib/demo-role.ts): profilul e atunci unul fix, al rolului ales.

export const AUTH_REQUIRED = process.env.NEXT_PUBLIC_AUTH_REQUIRED === "true";

// admin = label-ul (șefii): vede toți artiștii și dă acces. manager = se ocupă de fan page-urile artiștilor lui
// (profiles.manager_id → manager_artists). artist = face videoclipurile (profiles.artist_id). Ultimii doi intră cu cod.
export type Role = "admin" | "manager" | "artist";

export const ROLE_LABEL: Record<Role, string> = { admin: "Label", manager: "Manager", artist: "Artist" };
export type Profile = { id: string; email: string; role: Role; artist_id: string | null; manager_id: string | null };

type AuthValue = {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  /** Contul demo, fără parolă: rolul ales când nu e conectat niciun cont real. null altfel. */
  demoRole: Role | null;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

/** Profilul fix al contului demo: artista INNA pentru artist, managera ei (Ioana Stan) pentru manager. */
function demoProfile(role: Role): Profile {
  return {
    id: `demo-${role}`,
    email: `demo-${role}@starnow.invalid`,
    role,
    artist_id: role === "artist" ? DEMO_ARTIST_ID : null,
    manager_id: role === "manager" ? DEMO_MANAGER_ID : null,
  };
}

async function fetchProfile(userId: string): Promise<Profile | null> {
  if (!supabase) return null;
  const full = await supabase.from("profiles").select("id, email, role, artist_id, manager_id").eq("id", userId).maybeSingle();
  if (!full.error) return (full.data as Profile | null) ?? null;
  // Înainte de auth.sql cu managerii, coloana manager_id nu există.
  const { data } = await supabase.from("profiles").select("id, email, role, artist_id").eq("id", userId).maybeSingle();
  return data ? { ...(data as Omit<Profile, "manager_id">), manager_id: null } : null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(supabaseConfigured);
  const storedDemo = useSyncExternalStore(subscribeDemoRole, getDemoRole, () => null);

  useEffect(() => {
    if (!supabase) return;
    const db = supabase;
    let cancelled = false;
    let lastUser: string | null | undefined;

    const apply = (next: Session | null) => {
      const userId = next?.user.id ?? null;
      if (userId === lastUser) {
        setSession(next); // același cont, doar tokenul s-a reînnoit
        return;
      }
      lastUser = userId;
      if (userId && getDemoRole()) setDemoRole(null); // un cont real înlocuiește contul demo
      void (userId ? fetchProfile(userId) : Promise.resolve(null)).then((nextProfile) => {
        if (cancelled) return;
        setSession(next);
        setProfile(nextProfile);
        setLoading(false);
      });
    };

    void db.auth.getSession().then(({ data }) => apply(data.session));
    // supabase-js recomandă să nu apelezi alte funcții Supabase direct din callback: le amânăm.
    const { data: listener } = db.auth.onAuthStateChange((_event, next) => {
      setTimeout(() => apply(next), 0);
    });
    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    setDemoRole(null);
    await supabase?.auth.signOut();
  }, []);

  // Contul demo contează doar fără un cont real și după ce s-a verificat sesiunea.
  const demoRole: Role | null = AUTH_REQUIRED && !loading && !session ? storedDemo : null;
  const shownProfile = useMemo(() => (session ? profile : demoRole ? demoProfile(demoRole) : null), [session, profile, demoRole]);

  const value = useMemo(
    () => ({ session, profile: shownProfile, loading, demoRole, signOut }),
    [session, shownProfile, loading, demoRole, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth() trebuie folosit în interiorul <AuthProvider>");
  return value;
}

/** Pagina de start a unui rol, după login. */
export function homeFor(role: Role | undefined): string {
  if (role === "admin") return "/label";
  if (role === "manager") return "/manager";
  return "/artist";
}
