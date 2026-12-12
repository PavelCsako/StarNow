# Planul echipei pentru HACKSTAGE

Planul de execuție pentru cele 24 de ore.
- **Ce construim:** [README](../README.md)
- **De ce așa:** [cercetare.md](cercetare.md)
- **Cum, în detaliu:** [tehnic.md](tehnic.md)

**Deadline: duminică, 13 decembrie, ora 10:00.** Proiectele trimise după nu se jurizează (Art. 5.5 din regulament).

---

## Echipa și rolurile

Suntem 3. Fiecare are o bucată clară și una mică de rezervă. Numerele ecranelor sunt cele din tabelul „Toate ecranele” din README. Dacă la kickoff cineva e mai bun pe altă parte, schimbăm rolurile.

### 🎬 Pavel Csako-Anghelescu: worker-ul video și AI
**Livrează:** clipurile 9:16 și kitul, gata pentru aplicație.
- Worker-ul Python: PySceneDetect, etichetarea scenelor cu modelul AI cu vizual (3 cadre pe scenă → energie, tip, descriere) și potrivirea scenelor cu snippeturile
- FFmpeg: tăiere, 9:16 (pe centru sau cu fundal blurat), snippetul ca sunet, randare la 1080p
- Subtitrări pe cuvânt din versurile oficiale, caption, hashtag-uri și 2–3 hook-uri pe clip
- Împărțirea scenelor pe artist sau kit (`scenes.destination`) și fișierele kitului: scenele din kit și snippetul piesei, randate o singură dată
- Verificarea automată a clipurilor după [regulile platformelor](algoritmi.md#regulile-pentru-clipurile-generate-de-starnow): format, hook în primele 2 s, durată, zona sigură pentru text
- Ia joburile din tabela `jobs` și urcă rezultatele în Storage
- **Generează campania demo INNA până duminică la 04:00**
- **Rezervă:** tăieturi pe beat (librosa) și [sincronizarea audio a dublelor](tehnic.md#sincronizarea-audio-a-dublelor)

### 📱 Alex Illes: fan page-ul (PWA) și dashboard-ul
**Livrează:** tot ce vede juriul pe telefon, plus dashboard-ul.
- Ecranele 6–10: Aplicare (criterii, acord), Drop-uri (link semnat care expiră), Încarcă, Calendar (doar postările paginii, în ferestrele permise, fără acces la calendarul artistului), Statistici
- Ecranul 4, pentru manager: Descoperite · În așteptare · Aprobate · Respinse, cu date fictive (vezi [Fan Radar](tehnic.md#fan-radar-descoperirea-fan-page-urilor))
- QR-ul de aplicare pentru demo, testat pe 5+ telefoane (iOS și Android)
- Ghidul de postare din tabul Drop-uri: cum editează pagina ca postarea să fie originală, sunetul oficial, maximum 5 hashtag-uri ([algoritmi.md](algoritmi.md#ce-înseamnă-pentru-fan-page-uri))
- Ecranul 5: rezultatele (fostul dashboard), ca tab în manager: `/manager/rezultate`, cu KPI-urile, topul clipurilor și activitatea fan page-urilor, plus scriptul care inserează date fictive live în timpul demo-ului
- **Rezervă:** animația de la primirea drop-ului, fiindcă acolo e efectul „wow”

### 🧩 Vlad Branoiu: aplicația artistului, backend, integrare, pitch
**Livrează:** fundația pe care lucrează ceilalți doi, fluxul artistului și prezentarea.
- **Prima oră:** Supabase (tabelele din README), proiectul Next.js cu Watermelon UI, deploy pe Vercel și date de test, ca Alex să nu-l aștepte pe Pavel
- Ecranul 1, Campanie nouă: piesă, versuri, dată, filmări, compresie la 720p
- Ecranul 2, Snippeturi: marcate pe forma de undă (de exemplu cu wavesurfer.js și plugin-ul Regions)
- Ecranul 3, calendarul comun (de exemplu FullCalendar, care are drag and drop în versiunea gratuită)
- Integrarea dintre aplicație și worker, prin tabela `jobs`
- Pitch: slide-uri, scriptul de 4 minute, [răspunsurile pentru juriu](#întrebările-juriului), video de backup, rezultatele formularului, declarația AI și predarea până la 09:30

### Contractele dintre părți
Le respectăm toți, ca fiecare să poată lucra fără să-i aștepte pe ceilalți.

- **Schema** din README rămâne fixă. Nu redenumim coloane fără să anunțăm în grup.
- **Denumiri:** engleză în cod și în baza de date, română în interfață.
- **Valori fixe:**

  | Câmp | Valori |
  |---|---|
  | `snippets.type` | `chorus` · `hook` · `verse` · `drop` |
  | `scenes.type` | `closeup` · `dance` · `bts` · `blooper` · `other` |
  | `scenes.energy` | 1–5 |
  | `scenes.destination` | `artist` · `kit` |
  | `clips.status` | `draft` · `approved` · `scheduled` · `published` |
  | `fan_pages.status` | `discovered` · `pending` · `approved` · `rejected` |
  | `jobs.type` / `jobs.status` | `analyze` · `render` / `queued` · `running` · `done` · `failed` |

- **Unde stau fișierele în Supabase Storage:**
  - `raw/{campaign_id}/…`: filmări (privat)
  - `clips/{campaign_id}/{clip_id}_song.mp4` și `{clip_id}_nosong.mp4`: clipurile, cu și fără piesă
  - `kits/{campaign_id}/scenes/{scene_id}.mp4` și `kits/{campaign_id}/snippet.mp3`: fișierele kitului, randate o singură dată de worker (privat, linkuri semnate care expiră după 48 de ore). La „Trimite drop”, aplicația pune în `drop_deliveries.files` altă combinație din ele pentru fiecare pagină.
  - URL-ul unui clip (bucket public): `{SUPABASE_URL}/storage/v1/object/public/{file_song}`. `file_song` și `file_nosong` conțin deja prefixul `clips/`.
- **Joburile:** aplicația web adaugă un rând în `jobs` (`type`, `campaign_id`, `payload`). Worker-ul verifică la 5 secunde, trece statusul pe `running`, apoi pe `done` sau `failed`, și scrie rezultatele în `scenes` și `clips`.
- **Clipul:** MP4 H.264, 1080×1920, audio AAC. Caption-ul și hashtag-urile stau în tabela `clips`.
- **Drop-urile** (le scrie butonul „Trimite drop”):
  - `drops.files` = snippetul și toate scenele kitului
  - `drop_deliveries.files` = `kits/{campaign_id}/snippet.mp3` (mereu primul) și până la 4 căi `kits/{campaign_id}/scenes/{scene_id}.mp4`, altă combinație pentru fiecare pagină
  - căile încep cu `kits/`, iar linkul semnat îl face aplicația fanilor: `supabase.storage.from("kits").createSignedUrl(path.replace(/^kits\//, ""), 48 * 3600)`
- **Calendarul artistului e privat:** aplicația fanilor citește doar `scheduled_posts` cu `fan_page_id`-ul paginii și `posting_windows`. Postările oficiale și ale altor pagini nu apar acolo.
- **Progresul joburilor:** worker-ul scrie unde a ajuns în `jobs.payload.progress` (de exemplu „clip 3/6 · lipsync”), iar pagina campaniei îl arată.
- **O randare nouă înlocuiește toate clipurile campaniei**, cu tot cu aprobările lor. De aceea aprobăm și programăm clipurile abia după randarea finală (pe la 23:00).
- **Upload-urile** merg direct din browser în Supabase Storage, fiindcă o cerere prin API-ul Next.js pe Vercel are maximum 4,5 MB.
- **Supabase Free** acceptă maximum 50 MB pe fișier și 1 GB în total. În demo, filmările întregi stau local, la worker (`worker/input/{campaign_id}/`), iar în Storage urcă doar clipurile. Cu Supabase Pro putem urca și filmările.
- **Date false din prima oră:** campania demo (INNA), scene, clipuri, 40–60 de fan page-uri, drop-uri și statistici, în `supabase/seed.sql`.

### Materialul pentru demo
**Decizie: artista demo e INNA (Global Records).** Materialul: un vlog sau filmări lungi INNA de pe canalele oficiale (Art. 9.1 le permite doar pentru eveniment) ori material brut cerut organizatorilor, plus piesa și versurile. Varianta de rezervă, doar pentru teste:
- Filmăm aproximativ 45 de minute (vezi [lista de cadre](#lista-de-cadre)) cu cineva din echipă, ca test, care cântă **pe playback**. Piesa trebuie să aibă voce și s-o putem folosi legal: a unui prieten, cu acordul lui scris, o piesă cu licență liberă sau una generată cu AI (verificăm licența tool-ului și o etichetăm).
- **Cum filmăm:** orizontal, în 4K, fiindcă din 4K crop-ul 9:16 iese clar la 1080×1920. Piesa se aude din boxă în timpul filmării, ca să meargă sincronizarea audio. Avem nevoie și de versuri, în format text.
- Regulamentul permite materialele create de echipă (Art. 9.1).
- Așa demonstrăm totul pe filmare reală: scenele, potrivirea, behind the scenes cu sunet original, kitul și chiar sincronizarea dublelor.
- Imaginile generate cu AI (subagentul `image-generator` din Antigravity) rămân pentru landing page, slide-uri și ilustrații. Le etichetăm ca generate cu AI (Art. 9.2).
- Alternativa: materialele de pe canalele oficiale ale artiștilor Global Records, pe care Art. 9.1 le permite doar pentru eveniment.

#### Lista de cadre
Aproximativ 45 de minute de filmare, din care ies 25–35 de minute de material.

| # | Ce filmăm | Câte duble | Pentru ce clip |
|---|---|---|---|
| 1 | Toată piesa pe playback, cadru larg (artistul întreg) | 2 | Scene cu energie, crop 9:16 |
| 2 | Toată piesa, cadru mediu (de la brâu în sus) | 2 | Lip-sync, scena principală |
| 3 | Refrenul, close-up pe față, cu energie și privire în cameră | 3–4 | Lip-sync pe refren, teaser |
| 4 | Strofa lentă, close-up | 2 | Vers + POV |
| 5 | Un gest sau o mișcare scurtă pe hook, ușor de copiat | 3 | Momentul de challenge |
| 6 | Camera rămâne pornită între duble: pregătiri, discuții, râsete | tot timpul | Behind the scenes |
| 7 | Greșeli, versuri uitate | apar singure | Bloopers |
| 8 | Detalii: mâini, microfon, lumini, fereastră | 2–3 minute | Tranziții, cadre statice pentru carusel |

Telefonul stă pe trepied, iar lumina vine din față (fereastră sau LED).

---

## Plan pe ore

Pornim sâmbătă la 11:45. Deadline-ul e duminică la 10:00, deci avem aproximativ 22 de ore.

**Drumul critic:** materialul INNA → worker-ul face clipurile → clipurile apar la artist → „Trimite drop” → telefonul primește kitul. Orice întârziere aici întârzie demo-ul. De aceea partea web pornește pe **date false** și nu așteaptă worker-ul.

### Faza 0 · 11:45–13:00 · Pornim

| Cine | Ce face | Gata când |
|---|---|---|
| **Toți** (11:45–12:00) | Citim fișierul ăsta. Decidem Supabase Free sau Pro, artistul demo și materialul. | — |
| **Vlad** | Proiectul Supabase: `supabase/schema.sql` (tabelele din README), bucket-urile `raw`, `clips`, `kits`, Realtime pe `drops`. Scheletul Next.js în `web/` cu Watermelon UI, plus `.gitignore` și `.env.example`. Deploy pe Vercel. Cheile se trimit pe chat, niciodată în repo. | Linkul Vercel se deschide pe telefon |
| **Pavel** | Python 3.11, FFmpeg (cu filtrul `subtitles`), pachetele și modelul Whisper descărcat. Piesa și versurile pentru INNA. Test PySceneDetect pe un video de pe telefon. | Un video de test împărțit în scene |
| **Alex** | Generatorul de date fictive: 40–60 de fan page-uri (cu [capcanele](tehnic.md#în-demo)), postări și statistici, în JSON, pentru `seed.sql`. Schițele ecranelor 4–10. | JSON-ul ajunge la Vlad |

### Faza 1 · 13:00–15:00 · Filmăm și construim primele bucăți

| Cine | Ce face | Gata când |
|---|---|---|
| **Pavel + Alex** (13:00–13:45) | **Materialul INNA** (vezi [Materialul pentru demo](#materialul-pentru-demo)) | Fișierele sunt pe laptopul lui Pavel |
| **Pavel** (13:45–15:00) | Scene → 3 cadre pe scenă → etichetare cu modelul AI → **primul clip** 9:16 cu snippet și subtitrări simple | Primul clip MP4 |
| **Vlad** | Ecranul 1 (Campanie nouă, upload direct în Storage) și ecranul 2 (snippeturi pe forma de undă) | O campanie creată din interfață |
| **Alex** (13:45–15:00) | Ecranul 6 (Aplicare: formular, criterii, acord, vârstă) și QR-ul | Aplicarea merge de pe telefon, pe linkul Vercel |

**✅ Checkpoint 1 · 15:00 (10 min):** primul clip există · aplicarea merge de pe telefon · schema și datele fictive sunt live.

### Faza 2 · 15:10–20:00 · Legăm totul

| Cine | Ce face |
|---|---|
| **Pavel** | Potrivirea scenelor cu snippeturile, versuri sincronizate (text oficial + timpi de la Whisper), subtitrări ASS, caption, hashtag-uri și 2–3 hook-uri de la LLM. Scrie în `scenes` și `clips`, urcă în Storage, ia joburile din `jobs`. Clipurile ies în cele două variante, cu și fără piesă. |
| **Vlad** | Lista de clipuri din baza de date (preview, aprobare), calendarul comun (FullCalendar), butonul **„Trimite drop”** (rând în `drops` + linkuri semnate), legătura cu `jobs` |
| **Alex** | Ecranul 7 (Drop-uri, primite prin Realtime, cu descărcare), ecranul 8 (Încarcă), ecranul 4 (manager: Descoperite · În așteptare · Aprobate · Respinse) |

**✅ Checkpoint 2 · 20:00 (30 min, la cină):** campania INNA e procesată → clipurile apar la artist → aprobăm o pagină → „Trimite drop” → telefonul primește kitul. Dacă nu merge cap-coadă, tăiem din [lista de mai jos](#ce-tăiem-dacă-nu-mai-e-timp).

### Faza 3 · 20:30–02:00 · Completăm

| Cine | Ce face |
|---|---|
| **Pavel** | [Verificarea automată](algoritmi.md#regulile-pentru-clipurile-generate-de-starnow) și scorul de potențial, fișierele kitului (scenele din kit și snippetul), sincronizarea audio, tăieturi pe beat (dacă rămâne timp). **Pe la 23:00 pornește randarea campaniei finale.** |
| **Vlad** | Ferestrele de postare din calendar. **Pitch-ul:** structura slide-urilor, scriptul de 4 minute, cifrele din formular. |
| **Alex** | Ecranul 5 (rezultatele din manager, `/manager/rezultate`: KPI-uri, top clipuri și scriptul de date live), ecranele 9–10 (calendar și statistici pentru fan page), [modul demo](#modul-demo) |

**🧊 02:00 · Feature freeze.** După ora asta nu mai adăugăm nimic nou, doar reparăm.

### Faza 4 · 02:00–06:00 · Stabilizăm și dormim pe rând

| Interval | Doarme | Ceilalți doi |
|---|---|---|
| 02:00–03:30 | Alex | Bug-uri. Pavel termină campania finală. |
| 03:30–05:00 | Vlad | **La 04:00, campania finală e în baza de date.** |
| 05:00–06:30 | Pavel | Test complet al demo-ului pe telefoane |

### Faza 5 · 06:00–09:30 · Demo-ul

| Când | Ce |
|---|---|
| 06:00–07:00 | Vlad: slide-urile finale · Alex: scriptul de resetare pentru demo · Pavel: **video-ul de backup** |
| 07:00–08:30 | **Trei repetiții cu cronometrul** (4 minute) și exerciții cu [întrebările juriului](#întrebările-juriului). Reparăm doar ce blochează demo-ul. |
| 08:30–09:15 | Declarația AI actualizată, README verificat, landing page-ul publicat (GitHub Pages) |
| **09:30** | **Trimitem proiectul** (deadline la 10:00) |
| 10:00–11:00 | Selecția finaliștilor · **11:00:** demo live |

## Modul demo
- **Conturile:** cu `NEXT_PUBLIC_AUTH_REQUIRED=true`, `/label`, `/manager` și `/artist` cer login (label, manager sau artist, fiecare cu zona lui), iar `/fan` rămâne deschis pentru QR-ul juriului. Înainte de demo ne conectăm pe laptop ca label; din Label → Acces generăm codul INNA (artistă) și codul managerului ei (cardul „Ioana Stan”, manager fictiv: MGR-IOANA-STAN-…) și le arătăm pe ecran. Dacă login-ul dă probleme pe scenă, punem variabila pe `false` și redeploy: aplicația merge ca înainte.
- **Aprobare dintr-un click:** pe ecranul managerului există butonul „Aprobă toți”, apăsat live după ce juriul aplică prin QR. Ca rezervă, `DEMO_MODE=true` aprobă automat paginile care vin din QR-ul de demo.
- **Statisticile pe clipuri** (`supabase/demo_link_stats.sql`): leagă statisticile demo de clipuri, pentru „Top clipuri” din dashboard. Îl rulăm din nou după randarea finală, fiindcă o randare înlocuiește clipurile.
- **Scriptul de resetare** (`supabase/reset_demo.sql`): șterge aplicările și drop-urile de test și păstrează campania INNA procesată. Îl rulăm înainte de fiecare repetiție și înainte de demo.
- **Realtime are nevoie de 1–3 secunde ca să pornească ascultarea.** Testat pe proiectul nostru: un drop ajunge în aproximativ 1,5 secunde, dar doar după ce serverul trimite mesajul `system` „Subscribed to PostgreSQL”. Pagina de drop se abonează imediat ce se deschide și arată „Conectat” abia după acest mesaj. Pe scenă, apăsăm „Trimite drop” doar după ce telefoanele arată „Conectat”. Ca rezervă, pagina verifică și la 5 secunde dacă a apărut un drop nou.
- **Test de încărcare:** 10+ telefoane deodată pe linkul de demo, și pe date mobile, nu doar pe Wi-Fi-ul de la eveniment.
- **Rezerva:** video-ul de backup stă pe laptop și merge fără internet.

## Reguli de lucru

### Branch-uri
Fiecare lucrează pe branch-ul lui, pornit din `main` **după ce scheletul e pe `main`**. Altfel fiecare și-ar face propriul proiect Next.js, iar la final nu s-ar mai putea uni.

| Cine | Branch | Folder |
|---|---|---|
| Pavel | `pavel/worker` | `worker/` |
| Alex | `alex/fan` | `web/app/fan`, `web/app/manager` (inclusiv `manager/rezultate`) |
| Vlad | `vlad/artist` | `web/app/artist`, `supabase/` |

- **Merge în `main` des:** de fiecare dată când o bucată merge și obligatoriu înainte de checkpoint-urile de la 15:00 și 20:00. Niciun branch nu stă mai mult de 3 ore fără merge.
- **Cum faci merge:** `git pull origin main` în branch-ul tău, rezolvi conflictele local și faci push. Apoi deschizi un Pull Request și îl faci merge singur, după ce merge preview-ul Vercel. Nu așteptăm review.
- **Fișierele comune au un singur proprietar:** `supabase/schema.sql`, `web/package.json` și layout-ul comun sunt ale lui Vlad, `worker/requirements.txt` e al lui Pavel. Ceilalți cer modificarea în grup.
- **`main` trebuie să meargă mereu.** Vercel publică din el linkul pentru demo, iar pentru fiecare branch face un preview separat.
- Commit-uri mici, fără force push.
- Cheile stau doar în `.env` sau `.env.local`, care sunt în `.gitignore`. Repo-ul e public.

### Cum pornește fiecare
Prima dată, Vlad face proiectul Supabase după [`supabase/README.md`](../supabase/README.md) și trimite cheile pe chat. Apoi:

```bash
git clone https://github.com/PavelCsako/StarNow.git
cd StarNow
git checkout -b pavel/worker        # sau alex/fan, vlad/artist

# aplicația web (Alex, Vlad): copiezi web/.env.example în web/.env.local și pui cheile Supabase
cd web
npm install
npm run dev

# worker-ul (Pavel): Python 3.11 sau 3.12, fiindcă pachetele ML pot lipsi pe versiunile mai noi
cd worker
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

Când o bucată merge:
```bash
git add .
git commit -m "ce ai făcut"
git pull origin main                 # aduci ce au urcat ceilalți
git push -u origin pavel/worker
# pe GitHub: Pull request → Merge
```

### În echipă
- **Dacă ești blocat de peste 30 de minute, ceri ajutor** în grup.
- La fiecare checkpoint, fiecare spune într-un minut: ce e gata, unde s-a blocat, ce urmează.

## Ce tăiem dacă nu mai e timp
1. Tăieturile pe beat (în README sunt deja „dacă rămâne timp”)
2. Sincronizarea audio a dublelor
3. Tabul Statistici al fan page-ului: rămâne cu cifre statice
4. Drag and drop în calendar: programarea se face dintr-un formular
5. Descoperirea: o listă statică de pagini fictive

**Nu tăiem niciodată:** clipurile generate, fluxul QR → aplicare → drop pe telefon și dashboard-ul. Sunt cele trei momente din demo.

---

## Regulamentul pe scurt

Sursa: [hackstage.ai/rules](https://hackstage.ai/rules). Versiunea în română prevalează.

| Regulă | Ce înseamnă pentru noi |
|---|---|
| **Deadline: 13 dec., 10:00** (Art. 5.5) | Trimitem linkul de repo și demo-ul până la 09:30. |
| Repo privat → acces de citire pentru juriu și organizator (Art. 5.5) | Acum repo-ul e public, deci nu trebuie să dăm acces. Dacă îl facem privat, trebuie. |
| **Demo: maximum 4 minute + 3 minute de întrebări.** Doar 11 echipe ajung în finală (Art. 5.6). | Scriptul demo-ului e în README. Îl repetăm de cel puțin 3 ori. |
| **Fără cod scris înainte de eveniment** (Art. 5.2) | Scriem tot codul între 12 dec. 10:00 și 13 dec. 10:00. Librăriile open-source sunt permise. |
| Declarăm librăriile, datele și tool-urile AI și ce parte e generată sau asistată de AI (Art. 5.2) | Ținem la zi [tabelul de mai jos](#declarația-ai-detaliată). |
| Muzica, imaginile și numele artiștilor se folosesc doar cu permisiune. Excepție: materialele indicate de organizator (Art. 9.1). | Folosim artista INNA, cu materiale de pe canalele oficiale Global Records (Art. 9.1, doar pentru eveniment); campania, fan page-urile și cifrele sunt fictive. |
| Generarea cu AI a imaginii sau vocii unei persoane reale e permisă doar pentru artiștii Global Records, în limitele organizatorului. Conținutul generat sau manipulat cu AI se marchează (Art. 9.2). | Nu generăm persoane reale. Etichetăm tot ce e făcut cu AI. |
| **Pentru teste folosim date fictive** (Art. 9.5) | Fan page-urile, conturile și statisticile sunt fictive. |
| Jurizare: **Impact 30%**, Funcționalitate 25%, Originalitate 20%, Aplicabilitate 15%, Prezentare 10%. Premiul se acordă doar peste media 2,5 din 4. | Impactul e criteriul cel mai greu: arătăm cifre. Funcționalitatea e pe locul doi: un flux trebuie să meargă cap-coadă, live. |

**De clarificat:**
- Regulamentul spune că e „modificat prin **Actul adițional nr. 1**”, dar textul lui nu e publicat pe site. Întrebăm organizatorii la fața locului sau la hello@hackstage.ai.
- Homepage-ul spune că folosirea AI e obligatorie, regulamentul doar o permite. Noi folosim AI oricum.
- **Repo-ul e public**, deci orice echipă poate citi planul și răspunsurile pentru juriu. GitHub Pages pe un repo privat cere un plan plătit (GitHub Pro). Trebuie decis dacă rămâne public.

---

## Întrebările juriului

| Întrebare | Răspuns |
|---|---|
| *„Ce faceți dacă scapă snippetul?”* | Doar 15–30 de secunde, alese de label, link care expiră după 48 de ore și acord de neredistribuire. Fiecare pagină are un ID unic și primește altă combinație de scene. În versiunea finală, ID-ul e ascuns și în fișiere (watermark audio), deci știm exact de la cine a scăpat. |
| *„De ce ar participa fan page-urile fără bani?”* | Primesc acces exclusiv și timpuriu la material oficial, iar artistul le poate reposta. Practica există deja, dar se face manual, prin DM-uri. |
| *„Nu e la fel ca RHEI sau OpusClip?”* | Partea de clipuri seamănă. **Rețeaua de fani reali, cu calendar comun și kit oficial, nu o face nimeni.** |
| *„Nu e la fel ca Clouted?”* | Clouted își creează propriile pagini. Noi lucrăm cu fani reali, transparent. În 2026, presa a criticat tocmai paginile false și promovările plătite nedeclarate (vezi [cercetare.md](cercetare.md#piața-de-fan-page-uri)). |
| *„Instagram și TikTok nu penalizează repostările?”* | Ba da, și tocmai de aceea fan page-urile nu primesc clipuri gata făcute. Primesc material brut, pe care fiecare îl editează în stilul lui. Platformele recompensează exact transformarea asta (vezi [algoritmi.md](algoritmi.md#ce-înseamnă-pentru-fan-page-uri)). |
| *„De unde aveți datele?”* | Din API-urile oficiale TikTok și Instagram (vezi [tehnic.md](tehnic.md#api-uri)). În demo folosim date fictive, cum cere regulamentul. |
| *„Mulți administratori de fan page-uri sunt minori.”* | Confirmăm vârsta la aplicare. Sub 16 ani cerem acordul părinților. Păstrăm minimum de date. |
| *„Cum se aplică la un label mare?”* | Fiecare lansare are ore de filmare nefolosite. La un label cu zeci de lansări pe an și un catalog mare, StarNow merge și pentru piese vechi (vezi trendul de nostalgie din [cercetare.md](cercetare.md#cifre-cheie)). |

---

## Decizii deschise

- [x] Provocarea: **Fans & Audience**
- [x] Artista demo: **INNA** (Global Records), cu date fictive pentru campanie
- [x] **Cine publică:** în demo, artistul primește notificare cu clipul gata de postat. Publicarea automată rămâne în roadmap. Pas intermediar pe TikTok: clipul ajunge ca draft în inboxul artistului (vezi [tehnic.md](tehnic.md#api-uri)).
- [x] **Watermark:** în MVP, ID-ul unic al fiecărei pagini stă în `drop_deliveries.watermark_id`, iar fiecare pagină primește altă combinație de scene. ID-ul ascuns în fișiere (metadate, apoi `audiowmark`) vine după hackathon, fiindcă ar cere o copie a fișierelor pentru fiecare pagină chiar în momentul drop-ului.
- [x] **Kitul:** fiecare pagină primește altă combinație de scene
- [x] **Rolurile, planul și contractele** din acest fișier
- [x] **Supabase Free:** filmările întregi stau local, la worker, iar în Storage urcă doar clipurile (vezi [contractele](#contractele-dintre-părți)). Proiectul `StarNow` e creat (regiunea eu-west-1), cu schema și datele fictive încărcate. Citirile, Realtime-ul și Storage-ul sunt testate.
- [ ] **LLM:** Claude sau GPT, și din ce cont se plătește (Art. 5.3: conturi proprii). Îl folosim pentru două lucruri: etichetarea scenelor după cadre și textele (caption, hashtag-uri, hook-uri). Restul (potrivirea, calendarul, verificările) merge pe reguli.
- [ ] **Ipoteza pentru „ore economisite”:** aproximativ 40 de minute pe clip *(sursă secundară)*, de verificat cu formularul
- [ ] **Rămâne repo-ul public?**
- [ ] **Actul adițional nr. 1**

---

## Declarația AI detaliată

Completează secțiunea „Folosirea AI” din README. **Actualizăm coloana „Status” înainte de predare** și ștergem ce n-am folosit.

| Ce | Pentru ce | Generat / asistat de AI? | Status |
|----|-----------|--------------------------|--------|
| Claude (Anthropic) | README-ul și landing page-ul | Da, asistat | folosit |
| Claude (Claude Code) | Documentele din `plan/`: cercetarea, planul, detaliile tehnice | Da, asistat | folosit |
| Claude (Claude Code) | Scheletul de cod: `web/` (pagini, stiluri, tipuri), `worker/` (bucla de joburi, pipeline minimal), `supabase/` (schema, datele fictive) | Da, generat | folosit |
| create-next-app, shadcn CLI | Proiectul Next.js inițial și componentele de bază | Nu (generatoare de proiect) | folosit |
| _tool de completat_ | Clipul video și snippetul audio din `docs/index2.html` și `docs/index3.html` (etichetate în pagini) | Da, generat | folosit |
| Google Antigravity | Mediul de dezvoltare al echipei | Da, de completat ce anume a generat | de confirmat |
| Antigravity `image-generator` | Imagini pentru landing page și slide-uri, etichetate, niciodată cu chipul unui artist real | Da, generat | de confirmat |
| Model AI cu vizual (Claude sau GPT) | Etichetarea scenelor, potrivirea, caption-uri, hook-uri (în produs) | Da, generat în produs | planificat |
| faster-whisper | Timpi pe cuvinte, vorbirea din behind the scenes | Model AI open-source | planificat |
| FFmpeg, PySceneDetect, librosa, Pillow, numpy | Procesarea video și audio | Nu (open-source) | planificat |
| Next.js, Watermelon UI, Recharts, qrcode | Aplicația web | Nu (open-source) | planificat |
| Supabase | Bază de date, login, fișiere | Nu (serviciu) | planificat |
| _de completat_ | | | |
