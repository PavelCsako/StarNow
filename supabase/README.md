# StarNow · baza de date (Supabase)

## Pornire (o singură dată, Vlad)

1. Pe [supabase.com](https://supabase.com) faci **New project** pe planul Free, cu regiunea **Frankfurt** (cea mai apropiată de București). Parola bazei de date o păstrezi pentru tine.
2. **SQL Editor** → lipești conținutul fișierului `schema.sql` → **Run**.
3. **SQL Editor** → lipești conținutul fișierului `seed.sql` → **Run**. La final trebuie să vezi 47 de fan page-uri și 10 clipuri.
4. **Project Settings → API Keys**:
   - **Project URL** și cheia publică (**anon** sau **publishable**) merg în `web/.env.local`. Le trimiți lui Alex pe chat.
   - Cheia secretă (**service_role** sau **secret**) merge **doar** în `worker/.env`, la Pavel. Nu ajunge niciodată în aplicația web sau în repo.
5. **Conturile** (opțional, pentru login): **SQL Editor** → `auth.sql` → **Run**. Înainte, adaugă în SQL Editor adresele adminilor: `insert into admin_emails (email) values ('...');`. Apoi **Authentication → Users → Add user**: emailul adminului, o parolă și **Auto Confirm User**. Pașii completi sunt în `web/README.md` → „Conturile”. Pe o bază unde l-ai rulat deja, rulează-l încă o dată: adaugă rolul `manager`, managerii (`managers`, `manager_artists`, câte un manager pe artist) și cei șase manageri fictivi din demo.
6. Pornești aplicația web (`cd web`, apoi `npm run dev`). Pe http://localhost:3000 trebuie să apară „Conectat la Supabase”.

## Ce face fiecare fișier

| Fișier | Ce face | Când îl rulezi |
|---|---|---|
| `schema.sql` | Tabelele, accesul pentru demo, Realtime, bucket-urile `raw`, `clips` și `kits` | O dată (se poate rula din nou fără probleme) |
| `seed.sql` | Datele demo: INNA (Global Records), campania „Flashbacks”, 47 de fan page-uri (cu capcanele pentru Fan Radar), clipuri, calendar, statistici | La început, apoi oricând vrei să o iei de la zero |
| `flashbacks.sql` | O singură dată, pe baza de date folosită acum: campania demo devine „Flashbacks” și își păstrează clipurile și calendarul, campania de test „Flashbacks…” se unește cu ea, iar „Neon pe asfalt” dispare | O dată |
| `reset_demo.sql` | Șterge ce s-a creat în timpul demo-ului (aplicări din QR, drop-uri noi, statistici live) | Înainte de fiecare repetiție și înainte de demo |

## Reguli
- **Doar Vlad modifică `schema.sql`.** Dacă ai nevoie de o coloană nouă, o ceri în grup. Apoi Vlad rulează modificarea în SQL Editor și actualizează `web/lib/types.ts`.
- Accesul e deschis pentru oricine are cheia publică (politicile `demo_all`). E în regulă pentru demo, fiindcă datele sunt fictive. Pentru o versiune reală se schimbă.
- Scriptul de date live din dashboard pune `post_url = 'live-demo'` pe rândurile pe care le inserează, ca `reset_demo.sql` să le poată șterge.
