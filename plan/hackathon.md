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
- Împărțirea scenelor pe artist sau kit (`scenes.destination`) și watermark pe snippet
- Verificarea automată a clipurilor după [regulile platformelor](algoritmi.md#regulile-pentru-clipurile-generate-de-starnow): format, hook în primele 2 s, durată, zona sigură pentru text
- Ia joburile din tabela `jobs` și urcă rezultatele în Storage
- **Generează campania demo NOVA până duminică la 04:00**
- **Rezervă:** tăieturi pe beat (librosa) și [sincronizarea audio a dublelor](tehnic.md#sincronizarea-audio-a-dublelor)

### 📱 Alex Illes: fan page-ul (PWA) și dashboard-ul
**Livrează:** tot ce vede juriul pe telefon, plus dashboard-ul.
- Ecranele 6–10: Aplicare (criterii, acord), Drop-uri (link semnat care expiră), Încarcă, Calendar (doar în ferestrele permise), Statistici
- Ecranul 4, pentru manager: Descoperite · În așteptare · Aprobate · Respinse, cu date fictive (vezi [Fan Radar](tehnic.md#fan-radar-descoperirea-fan-page-urilor))
- QR-ul de aplicare pentru demo, testat pe 5+ telefoane (iOS și Android)
- Ghidul de postare din tabul Drop-uri: cum editează pagina ca postarea să fie originală, sunetul oficial, maximum 5 hashtag-uri ([algoritmi.md](algoritmi.md#ce-înseamnă-pentru-fan-page-uri))
- Ecranul 5: dashboard-ul cu KPI-urile, plus scriptul care inserează date fictive live în timpul demo-ului
- **Rezervă:** animația de la primirea drop-ului, fiindcă acolo e efectul „wow”

### 🧩 Vlad Branoiu: aplicația artistului, backend, integrare, pitch
**Livrează:** fundația pe care lucrează ceilalți doi, fluxul artistului și prezentarea.
- **Prima oră:** Supabase (tabelele din README), proiectul Next.js cu Watermelon UI, deploy pe Vercel și date de test, ca Alex să nu-l aștepte pe Pavel
- Ecranul 1, Campanie nouă: piesă, versuri, dată, filmări, compresie la 720p
- Ecranul 2, Snippeturi: marcate pe forma de undă (de exemplu cu wavesurfer.js și plugin-ul Regions)
- Ecranul 3, calendarul comun (de exemplu FullCalendar, care are drag and drop în versiunea gratuită)
- Integrarea dintre aplicație și worker, prin tabela `jobs`
- Pitch: slide-uri, scriptul de 4 minute, [răspunsurile pentru juriu](#întrebările-juriului), video de backup, rezultatele formularului, declarația AI și predarea până la 09:30

### Ce convenim la kickoff
- **Schema** din README rămâne fixă. Nu redenumim coloane fără să anunțăm.
- **Date false din prima oră:** câteva campanii, clipuri, fan page-uri și drop-uri de test.
- **Formatul unui clip:** MP4 H.264, 1080×1920, cu caption-ul și hashtag-urile în tabela `clips`.
- **Materialul pentru demo:** vezi mai jos.

### Materialul pentru demo
NOVA e un artist fictiv, deci avem nevoie de filmări cu „NOVA”. Propunerea:
- Filmăm 10–15 minute cu cineva în rolul lui NOVA, care cântă **pe playback** pe o piesă pe care avem voie s-o folosim (făcută de noi sau cu licență liberă). Adăugăm câteva momente de behind the scenes și bloopers.
- Regulamentul permite materialele create de echipă (Art. 9.1).
- Așa demonstrăm totul pe filmare reală: scenele, potrivirea, behind the scenes cu sunet original, kitul și chiar sincronizarea dublelor.
- Imaginile generate cu AI (subagentul `image-generator` din Antigravity) rămân pentru landing page, slide-uri și ilustrații. Le etichetăm ca generate cu AI (Art. 9.2).
- Alternativa: materialele de pe canalele oficiale ale artiștilor Global Records, pe care Art. 9.1 le permite doar pentru eveniment.

---

## Plan pe ore

| Când | Ce |
|---|---|
| Sâmbătă 10:00–11:00 | Kickoff: rolurile și schema. Setăm Supabase, Next.js și Vercel. Instalăm FFmpeg și verificăm că are filtrul `subtitles`. |
| 11:00–15:00 | Fiecare pe rolul lui. **Până la 15:00, worker-ul scoate primul clip.** |
| 15:00–20:00 | Conectăm totul: clipurile apar în aplicația artistului, iar primul drop ajunge pe un telefon. |
| 20:00 | **Checkpoint.** Fluxul principal merge cap-coadă? Dacă nu, tăiem din funcționalități (lista de mai jos). |
| 20:00–02:00 | Calendar, dashboard, ecranul pentru fan page-uri, design |
| 02:00–06:00 | Campania demo finală, bug-uri, ne odihnim pe rând |
| 06:00–08:30 | Slide-uri, repetăm demo-ul de cel puțin 3 ori, înregistrăm video-ul de backup |
| **Duminică ≤ 09:30** | **Trimitem proiectul** (deadline la 10:00) |
| 11:00 | Demo live, dacă intrăm în finala celor 11 |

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
| Muzica, imaginile și numele artiștilor se folosesc doar cu permisiune. Excepție: materialele indicate de organizator (Art. 9.1). | Folosim artistul fictiv NOVA și filmări făcute de noi. |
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
| *„Ce faceți dacă scapă snippetul?”* | Doar 15–30 de secunde, alese de label, cu watermark, link care expiră după 48 de ore și acord de neredistribuire. Dacă adoptăm propunerea de [watermark unic pe pagină](tehnic.md#propuneri-peste-specificația-din-readme), știm exact de la cine a scăpat. |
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
- [x] Artist fictiv **NOVA** și date fictive
- [ ] **Cine publică?** README propune publicare automată acolo unde API-ul permite. Ideea inițială era că postează artistul. Propunere pentru demo: notificare cu clipul gata de postat. Pas intermediar pe TikTok: clipul ajunge ca draft în inboxul artistului, iar el apasă publicare (vezi [tehnic.md](tehnic.md#api-uri)).
- [ ] **Watermark comun sau unic pe pagină?** (vezi [tehnic.md](tehnic.md#propuneri-peste-specificația-din-readme))
- [ ] **LLM:** Claude sau GPT, și din ce cont se plătește (Art. 5.3: conturi proprii)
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
| Google Antigravity | Mediul de dezvoltare al echipei | Da, de completat ce anume a generat | de confirmat |
| Antigravity `image-generator` | Imagini pentru NOVA (landing page, slide-uri), etichetate | Da, generat | de confirmat |
| Model AI cu vizual (Claude sau GPT) | Etichetarea scenelor, potrivirea, caption-uri, hook-uri (în produs) | Da, generat în produs | planificat |
| faster-whisper | Timpi pe cuvinte, vorbirea din behind the scenes | Model AI open-source | planificat |
| FFmpeg, PySceneDetect, librosa, Pillow, numpy | Procesarea video și audio | Nu (open-source) | planificat |
| Next.js, Watermelon UI, Recharts, qrcode | Aplicația web | Nu (open-source) | planificat |
| Supabase | Bază de date, login, fișiere | Nu (serviciu) | planificat |
| _de completat_ | | | |
