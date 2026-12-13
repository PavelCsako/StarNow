# StarNow

**O zi de filmare. O lansare întreagă.**

<p align="center">
  <a href="https://star-now-kappa.vercel.app"><img src="https://img.shields.io/badge/Aplica%C8%9Bia_e_online-star--now--kappa.vercel.app-3cb371?style=for-the-badge&logo=vercel&logoColor=white" alt="Aplicația e online: star-now-kappa.vercel.app" height="44"></a>
</p>

<h3 align="center">🚀 Aplicația e publicată: <a href="https://star-now-kappa.vercel.app">star-now-kappa.vercel.app</a></h3>

<p align="center">
  <a href="https://star-now-kappa.vercel.app"><img src="docs/qr-aplicatie.png" width="200" alt="Cod QR către star-now-kappa.vercel.app"></a>
  <br>
  <sub>Dacă linkul nu se deschide, scanează codul cu camera telefonului.</sub>
</p>

<p align="center"><b>Fără cont și fără parolă:</b> pe prima pagină apeși „Intră ca” Label, Manager, Artist sau Fan page și intri direct în contul demo al rolului.</p>

StarNow transformă filmările unui artist într-o campanie completă de lansare pentru TikTok, Instagram și Facebook. Materialul nefolosit ajunge, ca kit oficial, la fan page-urile reale ale artistului. Tot ce se postează, de artist și de fani, intră într-un singur calendar și într-un singur dashboard.

> Proiect pentru **HACKSTAGE 2026**, provocarea *Fans & Audience*. Demo-ul folosește artista **INNA** (Global Records), cu o campanie, fan page-uri și statistici fictive.

**Landing page:** [`docs/index.html`](docs/index.html). Cum îl publici online: [Cum vezi landing page-ul](#cum-vezi-landing-page-ul).

**Documente de lucru:**
- [`plan/hackathon.md`](plan/hackathon.md): rolurile, planul pe ore, regulamentul, întrebările juriului
- [`plan/cercetare.md`](plan/cercetare.md): ce merge pe social media, exemple, biblioteca de clipuri, concurența
- [`plan/tehnic.md`](plan/tehnic.md): propuneri tehnice, descoperirea fan page-urilor, API-uri, legal
- [`plan/algoritmi.md`](plan/algoritmi.md): cum distribuie TikTok, Reels, Facebook și Shorts clipurile și ce reguli trebuie să respecte fiecare clip

---

## Pe scurt

| Pentru cine | Ce face StarNow |
|---|---|
| **Artist și manager** (web) | Din filmările unei zile face clipuri verticale potrivite cu bucățile piesei, le pune într-un calendar de lansare, găsește fan page-urile artistului și arată tot reach-ul campaniei. |
| **Fan page** (telefon) | Primește material oficial și un snippet din piesă înainte de lansare, își programează postările și încarcă înapoi ce a postat. |
| **Label: Global Records** (web) | Vede tot roster-ul: artiștii, lansările, rețeaua de fan page-uri și rezultatele. Aprobă bucata din piesă care pleacă la fani. |

Aplicația are **trei interfețe**, cu drepturi separate: artist, fan page și label. Fiecare vede doar ce îi aparține. Interfața labelului e deocamdată o propunere.

**Poziționare:** tool-uri de editare există deja. StarNow transformă fan page-urile reale într-un canal oficial de lansare.

## Problema

- **Content-ul mănâncă timpul artistului.** Filmatul, editatul și postatul zilnic, pe mai multe platforme și pe mai multe conturi.
- **Filmările se pierd.** Dintr-o zi de filmare ajung în videoclip doar câteva minute; restul nu mai e folosit.
- **Fan page-urile n-au material.** Promovează artistul gratis, dar fac clipuri din ce găsesc pe net sau din ce filmează singure la concerte.

> „Editatul de content, postatul zilnic pe toate platformele și mai multe conturi adiacente per platformă, filmatul de content.”
>
> — un artist intervievat de echipă, despre ce îi consumă cel mai mult timp în afară de muzică

**Validare:** _[de completat: câți artiști au răspuns la formular, scorul mediu la întrebările de utilitate (1–10), câți au material nefolosit]_.

## Cum funcționează

```mermaid
flowchart TD
    A["Artistul încarcă piesa, versurile<br/>și filmările din ziua de filmare"] --> B["AI: împarte filmările pe scene<br/>și le potrivește cu snippeturile"]
    B --> C["Clipuri 9:16 pentru artist"]
    B --> D["Kit pentru fan page-uri<br/>material nefolosit + snippet"]
    L["Labelul aprobă snippetul<br/>și drop-ul"] --> D
    E["Descoperire fan page-uri<br/>Instagram · TikTok · Facebook"] --> F["Lista de așteptare"]
    F -->|"managerul invită și aprobă"| G["Fan page-uri verificate"]
    D --> G
    C --> H["Calendar comun"]
    G -->|"programează și încarcă postările"| H
    H --> I["Dashboard pentru artist"]
    I --> R["Rapoarte pentru label<br/>pe tot roster-ul"]
```

1. **Campania.** Artistul încarcă piesa, versurile, data lansării și filmările.
2. **Snippeturile.** Marchează 3–4 bucăți din piesă: refrenul, hook-ul, un vers, drop-ul.
3. **Analiza.** AI-ul împarte filmările pe scene și le etichetează: energie, close-up, dans, behind the scenes, blooper.
4. **Potrivirea.** Scenele cu energie merg pe refren sau drop, close-up-urile pe un vers lent, behind the scenes cu sunetul original.
5. **Clipurile.** Clipuri verticale 9:16 cu versurile sincronizate pe cuvânt, caption și hashtag-uri.
6. **Calendarul.** Clipurile intră într-un calendar de lansare: înainte, în ziua lansării și după.
7. **Descoperirea.** StarNow caută fan page-urile artistului și le pune în lista de așteptare.
8. **Aprobarea.** Managerul invită paginile, criteriile se verifică automat, el dă aprobarea finală.
9. **Aprobarea labelului.** Global Records alege bucata din piesă care pleacă la fani și aprobă drop-ul.
10. **Kitul.** Ce nu postează artistul pleacă la fan page-urile aprobate, cu un snippet cu watermark, printr-un link care expiră.
11. **Postarea.** Fan page-urile își programează postările în ferestrele permise și le încarcă înapoi în aplicație.
12. **Statisticile.** Totul intră în dashboard-ul artistului și în rapoartele labelului.

## Artistul și managerul (web)

### Lansările mele (ecranul de start)
- Toate lansările artistului: în pregătire, în desfășurare și încheiate, fiecare cu reach-ul și numărul de fan page-uri active.
- Toate fan page-urile lui, într-o singură listă, cu statusul și rezultatele fiecăreia.
- De aici pornește o **campanie nouă**.

### 1. Campanie nouă
- Încarci piesa (WAV sau MP3), versurile, data lansării și filmările (MP4 sau MOV).
- Filmările se comprimă la 720p, ca upload-ul să meargă repede; clipurile finale se randează la 1080p.
- Versurile devin subtitrări: faster-whisper le sincronizează pe cuvânt cu vocea din piesă.

### 2. Snippeturi
- Marchezi startul și finalul pentru 3–4 bucăți din piesă, direct pe forma de undă.
- Fiecare bucată are un tip: refren, hook, vers sau drop.
- Alegi perioada campaniei (implicit 10 zile înainte, ziua lansării, 10 zile după) și platformele.

### 3. Analiza filmărilor și potrivirea
- PySceneDetect împarte filmările pe scene.
- Un model AI cu vizual primește 3 cadre din fiecare scenă și întoarce energia (1–5), tipul scenei și o descriere scurtă.
- AI-ul potrivește scenele cu snippeturile; librosa găsește beat-urile, ca tăieturile să cadă pe ritm.
- Behind the scenes și bloopers păstrează sunetul original, cu subtitrări din vorbire (faster-whisper).

### 4. Clipurile
- FFmpeg taie scena la lungimea snippetului, o decupează 9:16 (pe centru sau cu fundal blurat), pune snippetul ca sunet și randează la 1080p.
- Pillow + numpy generează cardurile și subtitrările și le trimit direct în FFmpeg.
- AI-ul scrie caption-ul, hashtag-urile și 2–3 variante de hook pentru fiecare clip.
- Artistul poate aproba, schimba snippetul, alege altă scenă sau descărca orice clip.

### 5. Calendarul campaniei (stil Metricool)
- Un singur calendar pentru postările oficiale și pentru cele ale fan page-urilor, **văzut doar de artist și de manager**. Fan page-urile nu au acces la el: în aplicația lor văd doar postările proprii și ferestrele în care au voie să posteze.
- Drag and drop pe zile, previzualizare pe fiecare platformă, filtre pe cont (oficial sau fan page) și pe status.
- Programare pe TikTok, Instagram și Facebook: publicare automată unde API-ul permite, altfel notificare cu clipul și caption-ul gata de postat.
- **Ferestre pentru fani:** artistul stabilește de când au voie fan page-urile să posteze (de exemplu, nimic cu snippetul înainte de ziua lansării). Calendarul fanilor nu permite programări în afara ferestrei.

### 6. Fan page-urile mele: descoperire, lista de așteptare, aprobare
Taburi: **Descoperite · În așteptare · Aprobate · Respinse**.

**Descoperire.** StarNow caută paginile care postează despre artist pe Instagram, TikTok și Facebook, le sortează după urmăritori și activitate și le pune în lista de așteptare. Managerul le trimite invitație, iar o pagină intră în echipă doar dacă acceptă.

Sursele, în ordinea siguranței:
1. **API-urile oficiale:** postările în care artistul e tăguit sau menționat, căutarea după hashtag și datele publice ale conturilor profesionale (Instagram Graph API).
2. **Manual și prin recomandări:** paginile adăugate de manager și cele recomandate de paginile deja aprobate.
3. **Scraping pe date publice:** un modul experimental, izolat în spatele aceleiași interfețe, ca să poată fi oprit sau înlocuit oricând.

> **Atenție:** scrapingul automat contravine termenilor de utilizare Instagram, TikTok și Facebook și poate duce la blocarea conturilor. În producție folosim API-urile oficiale. La hackathon folosim date fictive, cum cere regulamentul.

**Criteriile de intrare** (managerul le poate ajusta):
- minimum 1.000 de urmăritori pe TikTok, Instagram sau Facebook
- pagină activă de cel puțin 3–6 luni
- cel puțin o postare la 2 săptămâni
- engagement real (like-uri și comentarii raportate la urmăritori), ca să prindem urmăritorii cumpărați
- majoritatea postărilor despre artist (confirmă managerul la aprobare)
- acordul acceptat

**Aplicare directă:** link și QR de aplicare pentru story sau bio.

### 7. Drop-uri
- Kitul = scenele nefolosite (behind the scenes, bloopers, cadre din videoclip) + un snippet de 15–30 de secunde cu watermark.
- Același kit pentru toate paginile aprobate; fiecare editează în stilul ei.
- Link de descărcare semnat, care expiră (implicit după 48 de ore).

### 8. Rezultatele (în aplicația managerului)
Nu e o pagină separată: e tab-ul „Rezultate” din manager (`/manager/rezultate`), deschis și pentru label. KPI-urile campaniei (lista e mai jos), din conturile conectate și din postările încărcate de fan page-uri, plus topul clipurilor și activitatea fan page-urilor.

## Fan page-ul (telefon)

Web app gândit pentru telefon (PWA). După aprobare are patru taburi.

| Tab | Ce face |
|---|---|
| **Aplicare** (înainte de aprobare) | Intră din link, QR sau invitație; datele paginii, conectarea contului, verificarea criteriilor, acordul. |
| **Drop-uri** | Descarcă kitul fiecărei campanii, până expiră link-ul, și vede de când are voie să posteze. |
| **Încarcă** | Tab separat de cel de descărcare: urcă clipurile editate și link-ul fiecărei postări, cu hashtag-ul campaniei. |
| **Calendar** | Își programează postările în ferestrele permise de artist; primește reminder sau publică automat, unde se poate. Vede doar postările proprii, nu și calendarul artistului. |
| **Statistici** | Vizualizări, like-uri și share-uri pentru postările lui din fiecare campanie. |

Fără bani și fără clasament între pagini. Recompensa e accesul: material oficial și piesa înainte de lansare.

## Labelul: Global Records (web)

*În aplicație: `/label` (Portofoliu, cu dashboard pe fiecare artist) și `/label/acces` (codurile pentru artiști și cardurile managerilor, fiecare cu artiștii lui; managerii din demo sunt fictivi). Statisticile din dashboard-uri sunt fictive, generate pentru demo, și au eticheta „Date fictive”. Restul punctelor de mai jos rămân propunere.*

Interfața de admin a labelului (șefii). Vede tot ce se întâmplă pe artiștii lui, într-un singur loc, și dă acces: artistul primește un cod pentru zona lui (videoclipurile), iar managerul un cod pentru fan page-urile tuturor artiștilor pe care îi coordonează.

- **Roster:** toți artiștii labelului, cu lansările active, reach-ul, fan page-urile și ultima campanie.
- **Campanii și aprobări:** toate campaniile din roster, pe zile. Labelul alege bucata din piesă care pleacă la fani (15–30 de secunde) și aprobă momentul drop-ului.
- **Rețeaua de fan page-uri:** toate paginile, pe artiști. Arată paginile care urmăresc mai mulți artiști din roster (bune pentru cross-promovare), paginile inactive și posibilele scurgeri, după ID-ul unic al fiecărui kit.
- **Rapoarte:** KPI-urile agregate pe tot roster-ul, topul fan page-urilor, tipul de snippet care merge cel mai bine, valoarea echivalentă a promovării făcute de fani, export.
- **Setări:** criteriile implicite pentru fan page-uri, ferestrele standard de postare, regulile pentru watermark.

Pentru demo, roster-ul ar folosi date Global Records, cu acordul organizatorului, iar campaniile, fan page-urile și statisticile ar fi fictive.

## Toate ecranele

Numerele 1–10 sunt cele din [planul echipei](plan/hackathon.md). Ecranele noi sunt 11–15.

| # | Ecran | Interfața | Ce face |
|---|---|---|---|
| 11 | Lansările mele | Artist | Ecranul de start: toate lansările și toate fan page-urile artistului, butonul „Campanie nouă” |
| 1 | Campanie nouă | Artist | Upload piesă, versuri, dată, filmări |
| 2 | Snippeturi | Artist | Marcarea bucăților din piesă, perioada campaniei, platformele |
| 3 | Calendar | Artist | Postările oficiale și ale fanilor, programare, aprobarea clipurilor |
| 4 | Fan page-urile mele | Artist | Descoperite, în așteptare, aprobate, respinse; criterii; link și QR |
| 5 | Rezultate (tab în manager) | Artist, manager | KPI-urile campaniei, top clipuri, activitatea fan page-urilor |
| 6 | Aplicare | Fan page | Formular, criterii, acord |
| 7 | Drop-uri | Fan page | Descărcarea kitului |
| 8 | Încarcă | Fan page | Încărcarea clipurilor și a link-urilor postărilor |
| 9 | Calendar | Fan page | Programarea postărilor proprii în ferestrele permise, fără acces la calendarul artistului |
| 10 | Statistici | Fan page | Rezultatele postărilor proprii |
| 12 | Roster | Label | Toți artiștii, lansările active, reach, fan page-uri |
| 13 | Campanii și aprobări | Label | Toate campaniile; aprobarea snippeturilor și a drop-urilor |
| 14 | Rețeaua de fan page-uri | Label | Toate paginile, pe artiști; suprapuneri, pagini inactive, scurgeri |
| 15 | Rapoarte și setări | Label | KPI-uri pe roster, top fan page-uri, export; criteriile și ferestrele implicite |

## Reguli și protecții

- **Fără scurgeri:** doar 15–30 de secunde din piesă, cu watermark, link care expiră și acord de neredistribuire. Labelul alege bucata.
- **Fiecare își vede datele:** artistul vede doar lansările și fan page-urile lui, fan page-ul doar drop-urile și postările lui, labelul tot roster-ul. Drepturile se aplică în baza de date (Row Level Security în Supabase), nu doar în interfață.
- **Calendarul artistului e privat:** fan page-urile văd doar ferestrele permise și postările lor, nu și planul de lansare. În producție, regula stă și în baza de date (RLS pe `fan_page_id`).
- **Totul cu acord:** paginile descoperite intră doar dacă acceptă invitația. Până atunci păstrăm doar date publice minime (handle, platformă, urmăritori) și le ștergem la cerere (GDPR).
- **Platformele:** publicarea și statisticile trec prin API-urile oficiale. Publicarea automată pe TikTok cere auditul aplicației; până atunci, postările făcute prin API rămân private.
- **AI la vedere:** conținutul generat sau editat cu AI e etichetat (TikTok are câmpul `is_aigc` pentru asta). Fără clonarea vocii sau a chipului unui artist fără acordul lui scris.
- **Drepturi:** muzica, imaginile și numele artiștilor se folosesc doar cu permisiune.

## KPI-uri

| KPI | Ce arată |
|---|---|
| Reach total | Vizualizări, împărțite pe cont oficial și fan page-uri |
| Statistici pe postare | Vizualizări, like-uri, comentarii, share-uri |
| Fan page-uri active | Câte pagini au descărcat kitul și câte au postat |
| Cel mai bun snippet | Ce bucată din piesă aduce cele mai multe vizualizări |
| Material folosit | Ce procent din filmări a ajuns online |
| Programat vs. publicat | Cât din calendar s-a respectat |
| Ore economisite | Timpul de editare și postare câștigat de artist |

În interfața labelului, aceleași KPI-uri apar adunate pe tot roster-ul, plus topul fan page-urilor și comparația între artiști.

## Arhitectură

```mermaid
flowchart LR
    U1["Artist / manager<br/>web"] --> W["Aplicația web<br/>Next.js + Watermelon UI"]
    U2["Fan page<br/>PWA pe telefon"] --> W
    U3["Label Global Records<br/>web"] --> W
    W <--> S["Supabase<br/>Postgres · Auth · Storage"]
    V["Worker video Python<br/>faster-whisper · FFmpeg · PySceneDetect<br/>librosa · Pillow + numpy"] <--> S
    V --> AI["Model AI cu vizual"]
    D["Descoperire fan page-uri"] --> S
    P["Programator postări"] <--> S
    P --> API["TikTok · Instagram · Facebook<br/>API-uri oficiale"]
    D --> API
```

- **Worker-ul video** rulează separat, ia joburile din Supabase și urcă clipurile în Storage; nu trebuie expus pe internet.
- **Programatorul** verifică postările programate și le publică prin API sau trimite notificarea.
- **Link-urile de descărcare** sunt link-uri semnate din Supabase Storage, cu expirare.

### Integrări cu platformele
- **TikTok:** Login Kit (conectarea contului), Display API (`video.list`: vizualizări, like-uri, comentarii, share-uri), Content Posting API (publicare, după audit).
- **Instagram:** Graph API pentru conturi profesionale (publicare Reels, statistici, mențiuni și tag-uri, căutare după hashtag, date publice despre alte conturi profesionale).
- **Facebook:** Pages API (publicare și statistici pentru pagini).

## Stack tehnic

| Unealtă | Rol în StarNow | Instalare |
|---|---|---|
| [Next.js](https://nextjs.org) | Aplicația web pentru artist, manager și fan page | `npx create-next-app@latest` |
| [Watermelon UI](https://ui.watermelon.sh) | Componente React (Tailwind CSS + shadcn/ui), blocuri și dashboard-uri | copy-paste sau shadcn CLI |
| [Supabase](https://supabase.com) | Bază de date, login, fișiere, link-uri care expiră | `npm i @supabase/supabase-js` |
| [SYSTRAN/faster-whisper](https://github.com/SYSTRAN/faster-whisper) | Transcriere cu timestamp-uri pe cuvânt: subtitrări sincronizate, alinierea versurilor | `pip install faster-whisper` |
| [FFmpeg](https://github.com/FFmpeg/FFmpeg) | Tăiere, decupare 9:16, combinare video + audio, randare 1080p/4K | `winget install Gyan.FFmpeg` |
| [PySceneDetect](https://github.com/Breakthrough/PySceneDetect) | Împărțirea filmărilor pe scene | `pip install scenedetect[opencv]` |
| [librosa](https://github.com/librosa/librosa) | Beat-urile piesei, pentru tăieturi pe ritm | `pip install librosa` |
| [Pillow](https://github.com/python-pillow/Pillow) + [numpy](https://github.com/numpy/numpy) | Cadre, carduri și subtitrări generate, trimise direct în FFmpeg | `pip install pillow numpy` |
| [moviepy](https://github.com/Zulko/moviepy) (opțional) | Montaj din Python | `pip install moviepy` |
| Model AI cu vizual (Claude sau GPT) | Etichetarea scenelor, potrivirea, calendarul, caption-urile | cheie API |
| Google Antigravity + subagentul `image-generator` | Mediul de dezvoltare al echipei; imagini de scenă generate cu AI, etichetate ca atare | inclus în Antigravity |
| Recharts, `qrcode` | Graficele din dashboard și QR-ul de aplicare | `npm i recharts qrcode` |

## Baza de date (Supabase / Postgres)

| Tabel | Câmpuri principale |
|---|---|
| `labels` *(propunere)* | nume (Global Records) |
| `profiles` *(propunere)* | utilizator, rol (`artist` · `manager` · `fan_page` · `label_admin`), artistul, fan page-ul sau labelul de care ține |
| `artists` | nume, manager, conturi conectate, `label_id` *(propunere)* |
| `campaigns` | artist, piesă, versuri, data lansării, perioada, platformele |
| `snippets` | campanie, start, final, tip (refren, hook, vers, drop), `label_approved` *(propunere: labelul alege bucata pentru fani)* |
| `scenes` | fișier, start, final, etichete AI, energie, destinație (artist sau kit) |
| `clips` | scenă, snippet, fișier 9:16, caption, hashtag-uri, status |
| `jobs` | tip, status, campanie (pentru worker) |
| `fan_pages` | handle, platformă, urmăritori, vechime, frecvență, engagement, sursă (aplicare, invitație, descoperire), status (descoperită, în așteptare, aprobată, respinsă) |
| `posting_windows` | campanie, de la, până la, ce e permis (kit, snippet) |
| `scheduled_posts` | cont (oficial sau fan page), clip sau upload, platformă, data și ora, status (programat, publicat, reminder trimis) |
| `drops` | campanie, fișiere, link semnat, expiră la, `approved_by` *(propunere: cine din label a aprobat)* |
| `uploads` | fan page, campanie, clip încărcat, link postare, hashtag, material folosit |
| `stats` | postare, vizualizări, like-uri, comentarii, share-uri, dată |

## Paleta de culori și fonturi

| Rol | Nume | Hex |
|---|---|---|
| Principală: fundal | Negru | `#000000` |
| Principală: text | Alb | `#FFFFFF` |
| Secundară: accent, butoane, artist | Medium Sea Green | `#3CB371` |
| Secundară: fan page-uri, etichete | Forest Green | `#228B22` |
| Secundară: secțiuni, carduri, chenare | Dark Slate Gray | `#2F4F4F` |

- Pe butoanele `#3CB371` și `#228B22` folosim text negru: contrastul trece de 4,5:1. Textul alb pe `#228B22` rămâne puțin sub 4,5:1, deci nu îl folosim la text mic.
- Textul alb pe `#2F4F4F` are contrast bun. Textul `#3CB371` nu îl punem pe `#2F4F4F` la dimensiuni mici.
- Fonturi: **Space Grotesk** pentru titluri, **Inter** pentru text.

## Demo-ul de la HACKSTAGE

| Funcție | În demo |
|---|---|
| Upload + clipuri 9:16 cu versuri | real |
| Scene, potrivire, calendar generat de AI | real |
| Calendar comun (drag and drop, programare) | real în aplicație; publicarea, simulată |
| Aplicare, criterii, aprobare fan page-uri | real |
| Descoperire fan page-uri | simulată, cu date fictive |
| Drop cu link care expiră, ID unic pe pagină și altă combinație de scene pentru fiecare | real |
| Watermark ascuns în fișiere (metadate, apoi audio) | după hackathon |
| Tabul Încarcă pentru fan page-uri | real |
| Interfața labelului (roster, aprobări, rețea, rapoarte) | propunere: ecranele 12–15 pe landing page, încă fără cod |
| Statistici TikTok / Instagram / Facebook | simulate, în formatul API-urilor oficiale |
| Tăieturi pe beat | dacă rămâne timp |

**După hackathon:** detectarea automată a refrenului, conectarea conturilor prin API-urile oficiale, publicarea automată după auditul TikTok, personaje AI ale artistului doar cu acordul lui scris.

### Demo-ul de 4 minute
1. **Problema (30 s):** citatul artistului și cifrele din formular.
2. **Campania (60 s):** upload-ul, clipurile potrivite cu snippeturile, calendarul.
3. **Juriul devine fan page (60 s):** scanează QR-ul, aplică, primește drop-ul și încarcă o postare.
4. **Dashboard-ul (60 s):** reach oficial vs. fani, cel mai bun snippet.
5. **Final (30 s):** roadmap-ul și poziționarea.

Randarea clipurilor durează câteva minute, așa că în demo pornim de la o campanie deja procesată. Avem și un video de rezervă, dacă pică internetul.

## Concurența

| Cine | Ce face | Ce le lipsește |
|---|---|---|
| [RHEI – Made for Music](https://www.contentgrip.com/ai-music-release-workflow/) | Platformă AI de lansare: texte de campanie, video, postări, răspunsuri pentru fani | Nu lucrează cu fan page-uri |
| [OpenClip](https://openclip.app/use-cases/music-promotion-clips) | Clipuri verticale din filmări muzicale | Doar editare; nu publică și nu ajunge la fani |
| [Clouted](https://clouted.com/blog/marketing/how-labels-keep-fan-communities-alive-between-artist-releases) | Fan page-uri gestionate de agenție pentru labeluri | Pagini conduse profesionist, nu de fani reali |
| [Content Rewards](https://contentrewards.com/about) | Creatori plătiți pe vizualizări, inclusiv campanii pentru piese | Clipperi plătiți, nu fani |
| [Metricool](https://metricool.com) | Planner de social media: calendar, programare, statistici | Nu e făcut pentru lansări muzicale și fan page-uri; e modelul pentru calendarul nostru |

> „Clouted fabrică fani. Noi le dăm putere fanilor adevărați.”

## Structura repo-ului

```
.
├── README.md          # acest document
├── docs/
│   ├── index.html     # landing page-ul (HTML + CSS, fără build)
│   ├── index2.html    # a doua variantă de interfață, cu demo (merge fără internet)
│   └── index3.html    # variante de design puse una lângă alta (merge fără internet)
├── plan/
│   ├── hackathon.md   # roluri, plan pe ore, regulament, juriu
│   ├── cercetare.md   # cercetare de piață, biblioteca de clipuri, concurență
│   ├── tehnic.md      # propuneri tehnice, Fan Radar, API-uri, legal
│   └── algoritmi.md   # algoritmii platformelor și regulile pentru clipuri
├── web/               # aplicația Next.js: artist, manager (cu rezultatele), fan page (PWA)
├── worker/            # procesarea video în Python: scene, clipuri, LLM
└── supabase/          # schema bazei de date, datele fictive, resetarea pentru demo
```

Cum pornești fiecare parte: [`web/README.md`](web/README.md), [`worker/README.md`](worker/README.md), [`supabase/README.md`](supabase/README.md). Pașii pentru toată echipa sunt în [`plan/hackathon.md`](plan/hackathon.md#cum-pornește-fiecare). Propunere: interfața labelului stă în `web/app/label/`, lângă `artist/`, `fan/` și `manager/`.

## Cum vezi landing page-ul

- **Local:** deschide `docs/index.html` în browser.
- **Online, cu GitHub Pages:** Settings → Pages → *Build and deployment* → Source: *Deploy from a branch* → Branch: `main`, folderul `/docs` → Save. Pagina apare la `https://pavelcsako.github.io/StarNow/`.

## Echipa

| Cine | Rol |
|---|---|
| **Pavel Csako-Anghelescu** | Worker-ul video și AI: scene, potrivire, clipuri 9:16, subtitrări, kitul |
| **Alex Illes** | Fan page-ul (PWA), ecranul pentru fan page-uri și rezultatele din manager |
| **Vlad Branoiu** | Aplicația artistului, Supabase, integrarea, pitch-ul |

Detalii pe ecrane și sarcini: [`plan/hackathon.md`](plan/hackathon.md#echipa-și-rolurile).

## Folosirea AI (declarație pentru juriu)

Regulamentul HACKSTAGE cere să declarăm uneltele AI folosite și ce părți sunt generate sau asistate de AI.

- Landing page-ul (`docs/index.html`) și acest README au fost scrise cu ajutorul Claude (Anthropic), pe baza ideii și a deciziilor echipei.
- Documentele din `plan/` (cercetarea, planul și detaliile tehnice) au fost scrise cu ajutorul Claude (Claude Code), pe baza discuțiilor echipei. Lista completă a uneltelor: [`plan/hackathon.md`](plan/hackathon.md#declarația-ai-detaliată).
- _[de completat: uneltele AI folosite în cod, de exemplu Google Antigravity, și ce părți au generat]_
- Conținutul generat cu AI în aplicație e etichetat în interfață.

## Drepturi

Drepturile de autor aparțin membrilor echipei, conform regulamentului HACKSTAGE (Art. 8).

## Surse

- [Regulamentul HACKSTAGE](https://hackstage.ai/rules)
- [TikTok: Content Sharing Guidelines](https://developers.tiktok.com/doc/content-sharing-guidelines)
- [TikTok API v2: Video Object](https://developers.tiktok.com/docs/zh-Hans/tiktok-api-v2-video-object)
- [Watermelon UI](https://ui.watermelon.sh)
- [Metricool](https://metricool.com)
