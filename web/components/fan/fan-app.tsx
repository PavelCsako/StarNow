"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import type { FanPageStatus } from "@/lib/types";
import { ApplyForm } from "./apply-form";

const STORAGE_KEY = "starnow.fanPageId";

// localStorage poate lipsi sau arunca erori (mod privat, date blocate): pagina trebuie să meargă și fără el.
function readSavedId(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
function saveId(id: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* fără localStorage, aplicarea rămâne valabilă doar cât stă pagina deschisă */
  }
}
function clearSavedId() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* nimic de făcut */
  }
}

type MyPage = { id: string; handle: string; status: FanPageStatus };
type Phase = "loading" | "form" | "page" | "error";

// Decide ce vede telefonul: formularul de aplicare, așteptarea, sau aplicația aprobată.
export function FanApp() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [page, setPage] = useState<MyPage | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  // Caută în baza de date pagina al cărei ID e salvat pe telefon.
  // Dacă rândul nu mai există (de ex. după reset_demo.sql), uită ID-ul și arată din nou formularul.
  const loadSaved = useCallback(async () => {
    const id = readSavedId();
    if (!id) {
      setPhase("form");
      return;
    }
    if (!supabase) return;
    const { data, error } = await supabase
      .from("fan_pages")
      .select("id, handle, status")
      .eq("id", id)
      .maybeSingle();
    if (error) {
      setErrorMessage(error.message);
      setPhase("error");
      return;
    }
    if (!data) {
      clearSavedId();
      setPhase("form");
      return;
    }
    setPage(data as MyPage);
    setPhase("page");
  }, []);

  useEffect(() => {
    // Funcția e async: setările de stare se întâmplă după răspunsul bazei de date, nu sincron în efect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadSaved();
  }, [loadSaved]);

  // Cât timp aplicarea e în așteptare, verificăm din 5 în 5 secunde dacă managerul a aprobat-o.
  const waiting = page?.status === "pending";
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(loadSaved, 5000);
    return () => clearInterval(timer);
  }, [waiting, loadSaved]);

  function handleSubmitted(id: string) {
    saveId(id);
    setPhase("loading");
    loadSaved();
  }

  if (!supabaseConfigured) {
    return (
      <p className="rounded-lg border border-line bg-card p-4 text-sm text-muted-foreground">
        Lipsesc cheile Supabase din <code>web/.env.local</code>, deci nu pot salva aplicarea.
      </p>
    );
  }

  if (phase === "loading") {
    return <div className="mx-auto h-96 w-full max-w-md animate-pulse rounded-xl bg-muted" />;
  }

  if (phase === "error") {
    return (
      <Card className="mx-auto w-full max-w-md border border-destructive/50">
        <CardHeader>
          <CardTitle>Nu mă pot conecta</CardTitle>
          <CardDescription>{errorMessage}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            size="lg"
            className="h-12 w-full"
            onClick={() => {
              setPhase("loading");
              loadSaved();
            }}
          >
            Încearcă din nou
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (phase === "form" || !page) {
    return <ApplyForm onSubmitted={handleSubmitted} />;
  }

  if (page.status === "approved") {
    return (
      <Card className="mx-auto w-full max-w-md border border-line">
        <CardHeader>
          <CardTitle className="font-heading text-2xl">Bine ai venit, {page.handle}!</CardTitle>
          <CardDescription>
            Ești aprobat. Aici vor apărea drop-urile de la NOVA (urmează în pasul următor).
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (page.status === "rejected") {
    return (
      <Card className="mx-auto w-full max-w-md border border-line">
        <CardHeader>
          <CardTitle className="font-heading text-2xl">Aplicare respinsă</CardTitle>
          <CardDescription>
            Managerul nu a aprobat pagina {page.handle} de data aceasta. Mulțumim pentru interes!
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="mx-auto w-full max-w-md border border-line">
      <CardHeader>
        <CardTitle className="font-heading text-2xl">Aplicare trimisă</CardTitle>
        <CardDescription>
          Pagina {page.handle} așteaptă aprobarea managerului. Poți lăsa pagina deschisă: se actualizează singură.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}
