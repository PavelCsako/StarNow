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

Trei zone cu cont, fiecare cu culoarea ei în antet (`components/layout/section-header.tsx`), plus zona publică a fan page-urilor:

| Ruta | Folder | Cine o folosește | Cine o construiește |
|---|---|---|---|
| `/label` (Portofoliu: dashboard pe fiecare artist) și `/label/acces` (coduri) | `app/label/`, `components/label/` | Label-ul (rolul `admin`, auriu) | Vlad |
| `/manager` (Fan page-uri), `/manager/drop`, `/manager/rezultate` | `app/manager/`, `components/manager/` | Managerul (albastru): fan page-urile artiștilor lui, câte unul pe rând | Alex (fan page-uri, rezultate), Vlad (drop) |
| `/artist` (campania, snippeturi, clipuri, calendar, `/artist/istoric`) | `app/artist/` | Artistul (verde) | Vlad |
| `/fan` | `app/fan/` | Fan page-urile, fără cont | Alex |

Linkurile vechi merg în continuare (`next.config.ts`): `/dashboard` → `/label`, `/manager/artisti` → `/label/acces`, `/artist/drop` → `/manager/drop`.

Comun, cu un singur proprietar (Vlad): `package.json`, `app/layout.tsx`, `app/globals.css`, `lib/`.

- `lib/supabase.ts`: clientul Supabase (`null` dacă lipsesc cheile)
- `lib/types.ts`: tipurile tabelelor și valorile fixe din contracte, plus textele în română
- `lib/demo.ts`: ID-urile campaniei demo (INNA, „Flashbacks”) și `DEMO_MODE`
- `lib/fictional.ts`: statisticile fictive ale fiecărui artist din roster (dashboard-urile label-ului, arhiva din istoricul artistului), generate determinist din slug. Ecranele care le arată au eticheta „Date fictive”.
- `components/campaign/`: campania curentă (`CampaignProvider`, `CampaignGate`, `CampaignSelect`), comună pentru `/artist` și `/manager`
- `components/auth/use-artist-scope.ts`: ce artist e în lucru. Artistul vede artistul din codul lui, managerul pe unul dintre artiștii lui (ales în antet), label-ul pe cel ales în `/label`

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

## Calendarul: FullCalendar v7
`@fullcalendar/react` 7 conține tot: core-ul, plugin-urile și temele. Nu instalați pachetele `@fullcalendar/core`, `daygrid` sau `interaction`, care sunt de la v6 și nu merg cu el. Exemplul complet e în `app/artist/calendar/_components/calendar-view.tsx`.

```ts
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import listPlugin from "@fullcalendar/react/list";
import interactionPlugin from "@fullcalendar/react/interaction";
import classicTheme from "@fullcalendar/react/themes/classic"; // tema e un plugin
import roLocale from "@fullcalendar/react/locales/ro";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "@fullcalendar/react/themes/classic/palette.css";
```

- `plugins={[dayGridPlugin, listPlugin, interactionPlugin, classicTheme]}` și `locale={roLocale}`. Fără plugin-ul de temă și fără cele trei fișiere CSS, calendarul apare fără stil.
- Componenta cu FullCalendar stă într-un fișier separat, încărcat doar în browser: `dynamic(() => import("./calendar-view"), { ssr: false })`, apelat dintr-o componentă client.
- Evenimentele cu `display: "block"` apar ca blocuri colorate. Fundalurile (de exemplu ferestrele pentru fani) au nevoie de `display: "background"` și `allDay: true`, iar `end` e exclusiv.
- Față de v6: `eventClassNames` a devenit `eventClass`. La mutare, `eventDrop({ event, revert })`.
- Culorile temei se schimbă prin variabilele `--fc-classic-*` (vezi `calendar.css`).

**Calendarul artistului e privat.** Calendarul fan page-ului (ecranul 9) citește doar `scheduled_posts` cu `fan_page_id`-ul paginii și `posting_windows`, fără postările oficiale.

## Conturile (login)
- **Roluri** (tabela `profiles`, `supabase/auth.sql`):
  - `admin` = **label-ul** (șefii): vede toți artiștii, dashboard-urile lor și dă acces. Adresele sunt predefinite în `admin_emails`, iar label-ul intră cu email și parolă.
  - `manager`: se ocupă de fan page-urile artiștilor lui (aprobări, drop, rezultate). Un manager coordonează mai mulți artiști; un artist are cel mult un manager.
  - `artist`: face videoclipurile (piesa, filmările, snippeturi, clipuri, calendar, istoric).
  - Artistul e legat de un artist (`profiles.artist_id`), managerul de un manager (`profiles.manager_id` → `manager_artists`). Aplicația îi detectează din codul cu care au intrat și le arată doar datele lor; managerul își alege artistul din antet.
- **Accesul:** label-ul intră în **Label → Acces** și trage cerculețul artistului (lista vine de pe globalrecords.com) pe „Cont de artist”, ca să primească un **cod de acces** de forma `INNA-7K3P-Q9XM-2DFA`. Îl trimite pe privat, ca text sau ca QR de pe ecran, iar codul se scrie pe `/login`. „Cod nou” îl înlocuiește pe cel vechi.
- **Managerii:** tot în **Label → Acces**, fiecare manager are un card (albastru, cu poza sau inițialele în cerc, „rostul” lui și artiștii pe care îi coordonează). Tragi un artist pe card ca să i-l dai (trece de la managerul vechi), „Cod de acces” îi face contul (`MGR-IOANA-STAN-7K3P-Q9XM-2DFA`), „Manager nou” adaugă unul (nume, rost, poză, artiști). Cei șase manageri din demo sunt **fictivi** (nume inventate, marcați „demo”), cu artiștii puși din `supabase/auth.sql`. API: `app/api/admin/managers/` (listă, manager nou, mutare, ștergere) și `app/api/admin/managers/code/`.
- **Codul** (`lib/access-code.ts`): în Supabase Auth, contul are emailul intern `{slug}@starnow.invalid` (managerul: `mgr-{slug}@starnow.invalid`; domeniul `.invalid` nu primește emailuri), iar parola e partea aleatorie a codului, 12 caractere. Codul nu folosește 0/O și 1/I/L, ca să nu se confunde la dictat.
- **Comutatorul:** cu `NEXT_PUBLIC_AUTH_REQUIRED=true`, `/label`, `/manager` și `/artist` cer login, fiecare pentru rolul lui (label-ul intră peste tot). `/fan` rămâne deschis, pentru QR. Cu `false`, aplicația merge ca înainte, pe artistul ales în `/label` (implicit artista demo).
- **Protecția** stă în pagini (`<AuthGate roles={[...]}>` din `components/auth/`), nu în layout-uri. Next.js 16 cere ca layout-ul să randeze mereu `{children}`.
- **Pe server:** `SUPABASE_SERVICE_ROLE_KEY`, fără `NEXT_PUBLIC_`, pentru `app/api/admin/accounts` (crearea conturilor) și `app/api/roster/sync`. Pe Vercel o pui în **Settings → Environment Variables**. După ce schimbi o variabilă `NEXT_PUBLIC_`, faci redeploy.
- **Roster-ul:** `/api/roster/sync` citește globalrecords.com/our-artists o dată pe zi (Vercel Cron, `vercel.json`), iar label-ul îl poate porni și din butonul „Actualizează lista”. Pozele se afișează de pe site, nu se copiază.

### Pornirea conturilor
1. Supabase → SQL Editor:
   - mai întâi `insert into admin_emails (email) values ('adresa-adminului@gmail.com');`
   - apoi tot `supabase/auth.sql` → **Run** (rulează-l din nou și pe o bază veche: adaugă rolul `manager`, tabelele `managers` și `manager_artists` și managerii fictivi)
2. Supabase → **Authentication → Users → Add user → Create new user**: același email, o parolă, bifezi **Auto Confirm User**.
3. `web/.env.local` (și Vercel): `SUPABASE_SERVICE_ROLE_KEY=...` și `NEXT_PUBLIC_AUTH_REQUIRED=true`.
4. Intri pe `/login` cu contul label-ului, apoi **Label → Acces → Actualizează lista** și dai acces primului artist; din cardul unui manager îi generezi codul.
5. Recomandat: Supabase → **Authentication → Sign In / Providers** → oprești „Allow new users to sign up”. Conturile le creează doar label-ul, prin API.

**Pentru demo e suficient, dar nu e securitate completă:** tabelele campaniei au încă politica deschisă `demo_all`. În producție primesc reguli pe `auth.uid()`: artistul doar pe `artist_id`-ul lui, iar fan page-ul doar pe livrările lui.
