# Prompt pentru Claude: partea lui Alex

Pornești Claude Code din folderul repo-ului, pe branch-ul `alex/fan`, și îi scrii:

> Citește `plan/prompturi/alex.md` și urmează instrucțiunile de acolo.

Sau copiezi direct tot textul de sub linie.

---

Lucrez la **StarNow**, proiectul echipei noastre pentru hackathonul HACKSTAGE. Deadline-ul e **duminică, 13 decembrie, la 10:00**. Sunt Alex și construiesc partea de **fan page-uri**: aplicația de pe telefon (`/fan`), ecranul managerului (`/manager`) și rezultatele campaniei, ca tab în manager (`/manager/rezultate`), care înlocuiește dashboard-ul. `/dashboard` trimite automat acolo.

## Înainte de cod, citește
- `README.md`: specificația produsului, mai ales „Fan page-ul (telefon)”, „Fan page-uri: descoperire, lista de așteptare, aprobare”, „Drop-uri”, „KPI-uri” și „Toate ecranele”
- `plan/hackathon.md`: rolul meu, „Contractele dintre părți”, „Modul demo”, „Reguli de lucru”
- `plan/tehnic.md` → „Fan Radar”. Scorul de încredere și motivele sunt deja calculate în baza de date.
- `plan/algoritmi.md` → „Ce înseamnă pentru fan page-uri”: ghidul de postare pentru fani
- `web/README.md` și `web/AGENTS.md`: e Next.js 16.5, cu Cache Components pornit, plus exemplul de Realtime
- `web/lib/types.ts`, `web/lib/supabase.ts`, `web/lib/demo.ts`, `supabase/schema.sql`, `supabase/seed.sql`

## Reguli
- Lucrez doar pe branch-ul `alex/fan` și doar în `web/app/fan` și `web/app/manager` (inclusiv `manager/rezultate`), plus componente noi în `web/components/fan`, `web/components/manager` și `web/components/dashboard`. Antetul cu tab-uri al managerului (`web/app/manager/layout.tsx` și `web/app/manager/_components/`) e al lui Vlad. Paginile din manager sunt îmbrăcate în `<AuthGate>` (contul obligatoriu, `components/auth/`): îl păstrez când modific `page.tsx`. Tab-ul „Artiști” (`/manager/artisti`) e tot al lui Vlad. Numele și contul artistei demo vin din `DEMO_ARTIST_NAME` și `DEMO_ARTIST_HANDLE` (`lib/demo.ts`): nu le scriu de mână în texte.
- **Nu modific fișierele comune:** `package.json`, `app/layout.tsx`, `app/globals.css`, `lib/`, `supabase/schema.sql`. Dacă am nevoie de o schimbare acolo (un pachet nou, o coloană nouă), îmi spui și o cer eu lui Vlad.
- Componentele UI sunt deja instalate în `web/components/ui`: button, card, tabs, badge, input, label, checkbox, dialog, sheet, select, textarea, table, progress, separator, skeleton, tooltip, avatar, sonner. Notificări: `import { toast } from "sonner"`. Grafice: `recharts`. QR: `qrcode.react`. Toate sunt deja în `package.json`.
- Datele le citesc și le scriu în **componente client** (`"use client"`), cu clientul din `lib/supabase.ts`. Nu citesc date în componente server, fiindcă Cache Components ar cere `<Suspense>`.
- Textele din interfață sunt în română. Folosește `LABELS` din `lib/types.ts`.
- Culorile: `bg-brand` și `text-brand` pentru artist și butoane (pe verde, text negru), `bg-fan` pentru fan page-uri, `border-line` pentru chenare. Titlurile au deja fontul Space Grotesk.
- `/fan` e pentru telefon: mobile-first, `max-w-md`, butoane mari.
- `localStorage` doar cu `try/catch`. Pagina trebuie să meargă și fără el.
- Cheile stau doar în `web/.env.local`, care e deja completat. Repo-ul e public, deci nu scrii chei în cod.
- După fiecare bucată care merge: `npm run build`, apoi commit pe `alex/fan`. Înainte de merge în `main`: `git pull origin main`, `npm run build`, push, apoi Pull Request.

## Ce construim, în ordinea asta

### 1. Până la 15:00 (checkpoint): Aplicarea și QR-ul (ecranul 6)
- Pe `/fan`, dacă telefonul nu are încă un fan page (ID-ul păstrat în `localStorage`), arăt formularul de aplicare:
  - handle și platformă (`PLATFORMS`), plus numărul aproximativ de urmăritori
  - confirmarea vârstei: minimum 16 ani sau acordul părinților
  - acordul: nu redistribui snippetul, respect ferestrele de postare, îl menționez pe artist, folosesc sunetul oficial pe TikTok și pun eticheta „Material oficial de la @inna”
- La trimitere fac insert în `fan_pages`:
  - `artist_id = DEMO_ARTIST_ID`, `source = "application"`
  - `status = DEMO_MODE ? "approved" : "pending"`
  - `agreement_accepted_at = acum`, `age_confirmed = true`
  - `initial_status` rămâne `null`, ca `reset_demo.sql` să știe ce să șteargă
  - Apoi salvez ID-ul în `localStorage` și trec la drop-uri.
- QR-ul spre `/fan`, cu URL-ul absolut (`window.location.origin + "/fan"`). E afișat mare pe ecranul managerului, ca juriul să-l scaneze de pe proiector.

### 2. Până la 20:00 (checkpoint): ecranele 7, 8 și 4
- **Ecranul 7, Drop-uri:**
  - lista drop-urilor campaniei `DEMO_CAMPAIGN_ID` și livrările mele (`drop_deliveries` cu `fan_page_id`-ul meu)
  - **Realtime** pe `drops` și `drop_deliveries` (cu filtrul `fan_page_id=eq.<id>`), pornit imediat ce se deschide pagina. Arăt „Conectat” doar după mesajul `system` „Subscribed to PostgreSQL” (exemplul din `web/README.md`). Ca rezervă, verific și la 5 secunde.
  - când vine un drop nou: notificare și o animație vizibilă („Ai primit un drop de la INNA”)
  - descărcarea se face cu linkuri semnate din bucket-ul `kits` (`createSignedUrl`, valabile 48 de ore)
  - arăt ferestrele de postare (`posting_windows`): ce am voie să postez și de când
  - tot aici, ghidul de postare din `plan/algoritmi.md`, pe scurt
- **Ecranul 8, Încarcă:** linkul postării, hashtag-ul campaniei și, opțional, clipul editat (upload direct din browser în Storage, maximum 50 MB). Totul se salvează în `uploads`.
- **Ecranul 4, `/manager`:**
  - taburi Descoperite · În așteptare · Aprobate · Respinse, din `fan_pages` (`artist_id = DEMO_ARTIST_ID`)
  - pentru fiecare pagină: handle, platformă, urmăritori, `trust_score` ca bară, `reasons` ca listă, `flags` ca badge-uri. Avertisment roșu la `managed_network` și `low_engagement`.
  - butoane: Aprobă, Respinge, Invită (copiază un mesaj cu linkul `/fan`) și **„Aprobă toți”** pentru demo
  - Realtime pe `fan_pages`, ca aplicările din QR să apară live
  - QR-ul de la punctul 1

### 3. Între 20:30 și 02:00: rezultatele (ecranul 5), ecranele 9–10 și modul demo
- **`/manager/rezultate`** (tab-ul „Rezultate” din manager, fostul dashboard), din `stats` pentru campania demo:
  - reach total și cont oficial vs. fan page-uri, ca grafic în timp (`--chart-1` pentru oficial, `--chart-2` pentru fani)
  - vizualizări, like-uri, comentarii și share-uri
  - folosiri ale sunetului oficial (suma `sound_uses`)
  - fan page-uri active
  - programat vs. publicat (`scheduled_posts`)
  - **ore economisite**: clipuri × 40 de minute, cu nota „ipoteză”
  - **valoarea echivalentă a promovării**: postările fanilor × 150 $, cu nota „estimare, NPR 2026”
  - top clipuri ale fanilor, după share-uri
  - dacă rămâne timp: pagina unui clip, cu proveniența (scena, snippetul), unde a fost postat și evoluția în timp
  - **top clipuri oficiale**: `stats` are `clip_id` (postările oficiale), deci aduni `views`, `likes` și `shares` pe clip, cu `select("clip_id, views, likes, shares, clip:clips(kind, caption, file_song)")`. Pentru fan page-uri, `stats.upload_id` leagă statistica de postarea încărcată.
  - Realtime pe `stats`, ca cifrele să crească live
- Un buton discret **„Simulează”** care inserează la câteva secunde rânduri noi în `stats`, cu `post_url = "live-demo"`. `reset_demo.sql` le șterge.
- **Ecranul 9, Calendar:** postările fanului (`scheduled_posts` cu `fan_page_id`-ul lui), cu programare doar în ferestrele permise. **Calendarul artistului e privat:** nu arăt postările oficiale (`account_type = 'official'`) și nici pe ale altor pagini. Citesc doar `scheduled_posts` cu `fan_page_id`-ul meu și `posting_windows`.
- **Ecranul 10, Statistici:** `stats` pentru `fan_page_id`-ul lui

## Contractul cu Vlad pentru drop-uri
Vlad face butonul „Trimite drop” din aplicația artistului. Când e apăsat, inserează un rând în `drops` și câte un rând în `drop_deliveries` pentru fiecare pagină aprobată (`files` = lista de căi din bucket-ul `kits`, cu prefixul `kits/`: mereu `kits/{campaign_id}/snippet.mp3`, plus până la 4 scene `kits/{campaign_id}/scenes/{scene_id}.mp4`, altă combinație pentru fiecare pagină). Linkul de descărcare îl fac eu, când pagina apasă pe descărcare: `supabase.storage.from("kits").createSignedUrl(path.replace(/^kits\//, ""), 48 * 3600)`. Eu doar citesc și ascult `drops` și `drop_deliveries`. Pentru teste, pot insera singur un drop dintr-un buton de test sau din SQL.

## Cum lucrăm
Începe prin a citi fișierele, apoi propune-mi un plan scurt pentru punctul 1 și apucă-te de el. Lucrează în pași mici și fă commit după fiecare bucată care merge.

Pe telefon testez așa: `npm run dev -- -H 0.0.0.0`, apoi deschid `http://<IP-ul laptopului>:3000/fan`, cu telefonul pe același Wi-Fi. Dacă rețeaua de la eveniment nu permite, testez pe linkul de preview Vercel al branch-ului.
