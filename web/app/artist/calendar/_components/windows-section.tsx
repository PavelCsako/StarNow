"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { friendlyError, supabase } from "@/lib/supabase";
import { newId } from "@/lib/id";
import { formatDay, formatTime } from "@/lib/format";
import type { PostingWindow } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const ALLOWED = [
  { value: "kit", label: "Kit" },
  { value: "snippet", label: "Snippet" },
] as const;

// Ferestrele în care au voie fan page-urile să posteze: listă + formular de adăugare.
export function WindowsSection({
  campaignId,
  windows,
  onChanged,
}: {
  campaignId: string;
  windows: PostingWindow[];
  onChanged: () => Promise<void>;
}) {
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [allowed, setAllowed] = useState<string[]>(["kit"]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return toast.error("Alege începutul și sfârșitul ferestrei");
    if (end <= start) return toast.error("Sfârșitul trebuie să fie după început");
    if (allowed.length === 0) return toast.error("Alege cel puțin ce au voie să posteze: kit sau snippet");
    setBusy(true);
    const { error } = await supabase.from("posting_windows").insert({
      id: newId(),
      campaign_id: campaignId,
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      allowed,
      note: note.trim() || null,
    });
    if (error) {
      toast.error(`Nu am putut adăuga fereastra: ${friendlyError(error.message)}`);
    } else {
      toast.success("Fereastră adăugată");
      setStartsAt("");
      setEndsAt("");
      setNote("");
      await onChanged();
    }
    setBusy(false);
  }

  async function remove(id: string) {
    if (!supabase) return;
    const { error } = await supabase.from("posting_windows").delete().eq("id", id);
    if (error) return toast.error(`Nu am putut șterge fereastra: ${friendlyError(error.message)}`);
    toast.success("Fereastră ștearsă");
    await onChanged();
  }

  function toggle(value: string, on: boolean) {
    setAllowed((current) => (on ? [...new Set([...current, value])] : current.filter((v) => v !== value)));
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ferestrele pentru fani</CardTitle>
        <CardDescription>Intervalele în care au voie fan page-urile să posteze. În afara lor, calendarul fanilor nu permite programări.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {windows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nicio fereastră definită.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {windows.map((w) => (
              <li key={w.id} className="flex items-start justify-between gap-3 rounded-lg border border-line p-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">
                    {formatDay(w.starts_at)} {formatTime(w.starts_at)} – {formatDay(w.ends_at)} {formatTime(w.ends_at)}
                  </p>
                  <p className="text-muted-foreground">
                    Permis: {w.allowed.length ? w.allowed.map((a) => (a === "kit" ? "kit" : a === "snippet" ? "snippet" : a)).join(", ") : "nimic"}
                    {w.note ? ` · ${w.note}` : ""}
                  </p>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label="Șterge fereastra" onClick={() => void remove(w.id)}>
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={(e) => void add(e)} className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="win-start">De la</Label>
            <Input id="win-start" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="win-end">Până la</Label>
            <Input id="win-end" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} required />
          </div>
          <div className="flex items-center gap-4 sm:col-span-2">
            <span className="text-sm text-muted-foreground">Au voie să posteze:</span>
            {ALLOWED.map((a) => (
              <Label key={a.value} className="flex items-center gap-2">
                <Checkbox checked={allowed.includes(a.value)} onCheckedChange={(on) => toggle(a.value, on === true)} />
                {a.label}
              </Label>
            ))}
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="win-note">Notă</Label>
            <Input id="win-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="De exemplu: fără snippet înainte de lansare" />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Plus />}
              Adaugă fereastra
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
