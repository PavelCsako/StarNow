# StarNow · aplicația web

Next.js 16 (App Router) + Tailwind 4 + shadcn/ui (Watermelon UI se adaugă cu shadcn CLI) + Supabase.

## Pornire

```bash
cd web
cp .env.example .env.local   # pe Windows: copy .env.example .env.local, apoi completezi cheile
npm install
npm run dev                  # http://localhost:3000
```

Pe pagina principală vezi dacă te-ai conectat la Supabase și dacă datele fictive sunt încărcate.

## Unde lucrează fiecare

| Ruta | Folder | Cine |
|---|---|---|
| `/artist` | `app/artist/` | Vlad |
| `/manager` | `app/manager/` | Alex |
| `/fan` | `app/fan/` | Alex |
| `/dashboard` | `app/dashboard/` | Alex |

Comun, cu un singur proprietar (Vlad): `package.json`, `app/layout.tsx`, `app/globals.css`, `lib/`.

- `lib/supabase.ts`: clientul Supabase (`null` dacă lipsesc cheile)
- `lib/types.ts`: tipurile tabelelor și valorile fixe din contracte, plus textele în română
- `lib/demo.ts`: ID-urile campaniei demo (NOVA, „Neon pe asfalt”) și `DEMO_MODE`

Culorile StarNow sunt disponibile ca `bg-brand` / `text-brand` (#3CB371), `bg-fan` (#228B22) și `border-line` (#2F4F4F). Titlurile folosesc Space Grotesk, textul Inter.

## Componente Watermelon UI / shadcn

```bash
npx shadcn@latest add card tabs badge input dialog
```

Componentele ajung în `components/ui/`.

## Atenție: Next.js 16.5 are „Cache Components” pornit

`next.config.ts` are `cacheComponents: true`. Asta înseamnă că o componentă server care citește date la fiecare cerere trebuie pusă într-un `<Suspense>`, altfel `npm run build` dă eroare. Pentru hackathon e mai simplu să citiți și să scrieți datele Supabase în **componente client** (`"use client"`, plus `useEffect` sau handler-e), ca în `components/connection-check.tsx`. Realtime-ul pentru drop-uri merge oricum doar în client.

Rulați `npm run build` înainte de merge în `main`, fiindcă Vercel face build din `main`.

## Realtime (drop-urile pe telefon)

Ascultarea pornește abia după ce serverul trimite mesajul `system` „Subscribed to PostgreSQL” (1–3 secunde). Ce s-a inserat înainte de el nu mai ajunge. Pe proiectul nostru, un drop ajunge apoi în aproximativ 1,5 secunde.

```ts
const channel = supabase
  .channel("drops")
  .on("system", {}, (p) => { if (p.extension === "postgres_changes" && p.status === "ok") setConnected(true); })
  .on("postgres_changes", { event: "INSERT", schema: "public", table: "drops" }, (p) => onDrop(p.new))
  .subscribe();
// la ieșire: supabase.removeChannel(channel)
```

Ca rezervă, verificați și la 5 secunde dacă a apărut un drop nou.

Reguli: upload-urile merg direct din browser în Supabase Storage (o cerere prin API-ul Next.js pe Vercel are maximum 4,5 MB). Cheile stau doar în `.env.local`.
