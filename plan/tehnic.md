# Detalii tehnice

Completări la specificația din [README](../README.md): ce am propune în plus, cum găsim fan page-urile, ce API-uri există și ce riscuri legale avem.

---

## Propuneri peste specificația din README

Nu schimbă ce e decis în README. Sunt propuneri pe care echipa le acceptă sau nu.

| Subiect | Acum în README | Propunere | De ce |
|---|---|---|---|
| Decupare 9:16 | Pe centru sau cu fundal blurat | Pe centru în MVP, iar fundalul blurat doar ca rezervă, fiindcă platformele preferă ecranul plin. Ca upgrade: crop-ul urmărește fața artistului (MediaPipe), cu mișcare netezită. | La cadrele largi, crop-ul pe centru poate tăia artistul din cadru |
| Versuri sincronizate | faster-whisper le sincronizează pe cuvânt cu vocea din piesă | Folosim **textul oficial** al versurilor și luăm din Whisper **doar timpii** (`lyric-align` sau `stable-ts`). Separarea vocii cu Demucs o testăm pe piesa noastră. | Whisper nu e făcut pentru voce cântată: peste instrumental greșește și textul, și timpii |
| Subtitrări | Pillow + numpy | Fișiere **ASS** cu efect karaoke (`\kf`), arse cu FFmpeg. Pillow rămâne pentru carduri și hook-uri. | Evidențierea cuvânt cu cuvânt vine direct din libass, fără cod de randare |
| Snippeturi | Marcate manual pe forma de undă | Marcarea manuală rămâne baza. După hackathon, `allin1` propune automat refrenul și strofele. | allin1 etichetează segmentele piesei și beat-urile |
| Sincronizarea dublelor | Nu există | Dacă filmăm pe playback, aflăm în ce secundă a piesei e fiecare dublă ([mai jos](#sincronizarea-audio-a-dublelor)) | Lip-sync corect automat, behind the scenes detectat automat, procent exact de material folosit |
| Watermark | Același kit pentru toate paginile, cu snippetul marcat | **ID unic și invizibil pentru fiecare pagină.** În MVP: ID-ul stă în `drop_deliveries.watermark_id`, iar fiecare pagină primește altă combinație de scene. După hackathon: ID-ul ascuns și în fișiere (metadate, apoi în audio cu `audiowmark`). Asta ar cere o copie a fișierelor pentru fiecare pagină chiar în momentul drop-ului, deci nu intră în demo. | Dacă snippetul scapă, știm de la cine. Un watermark vizibil pe fișierul de postat poate fi tratat de TikTok drept „logo-ul altcuiva”, iar clipul iese din For You ([algoritmi.md](algoritmi.md#ce-înseamnă-pentru-fan-page-uri)). |
| Sunetul în fișierele exportate | Snippetul e pus ca sunet în clip | Două variante: **cu piesa** (YouTube Shorts, Facebook, previzualizare) și **fără piesă** (TikTok, Instagram, unde se adaugă sunetul oficial din aplicație) | Audio-ul urcat de utilizator poate fi pus pe mute și nu se adună pe sunetul oficial ([algoritmi.md](algoritmi.md#tiktok)) |
| Kitul | Același kit pentru toate paginile | **Combinații diferite de scene** pe fiecare pagină, plus un ghid de editare în tabul Drop-uri | Multe pagini cu același clip arată ca duplicate, iar TikTok, Instagram și Facebook taie distribuția conținutului neoriginal |
| Verificarea clipurilor | Nu există | Worker-ul verifică [regulile platformelor](algoritmi.md#regulile-pentru-clipurile-generate-de-starnow) (format, hook, durată, zona sigură) și calculează un scor de potențial | Clipurile respectă regulile înainte să ajungă în calendar |
| Acordul | Fără redistribuire, ferestre de postare, mențiunea artistului | În plus: **sunetul oficial** obligatoriu pe TikTok, eticheta „Material oficial de la @artist” și confirmarea vârstei | Folosirile se adună pe sunetul artistului. Colaborarea e transparentă. Respectăm GDPR. |
| KPI-uri | Reach, statistici, pagini active, cel mai bun snippet, material folosit, programat vs. publicat, ore economisite | În plus: **folosiri ale sunetului oficial** și **valoarea echivalentă a promovării** (postările fanilor × 150 $, prețul minim al unui influencer conform NPR) | Cifre bune pentru criteriul Impact (30%) |
| Publicarea | Automată unde API-ul permite, altfel notificare | Pas intermediar pe TikTok: clipul ajunge ca **draft în inboxul artistului**, iar el apasă publicare | Artistul păstrează controlul, iar aplicația nu publică în numele lui |
| Descoperirea | Tag-uri, mențiuni, hashtag-uri, date publice, scraping experimental | Căutarea după hashtag **nu întoarce username-ul**, deci sursele principale sunt `/tags`, mențiunile și Business Discovery. Scraping-ul îl lăsăm deoparte. | Detalii în [Fan Radar](#fan-radar-descoperirea-fan-page-urilor) |
| Imagini generate cu AI | `image-generator` pentru imagini de scenă, etichetate | Doar pentru ilustrații generice: landing page, slide-uri. Pentru Zodier și ceilalți artiști reali folosim doar filmare reală, fără imaginea sau vocea lor generată cu AI. | Art. 9.2 permite generarea imaginii unei persoane reale doar pentru artiștii Global Records, în limitele organizatorului. Plus poziționarea „filmare reală”. |

---

## Pipeline-ul video, cu propunerile incluse

```
piesa + versuri + filmări + snippeturi marcate
  │
  ├─► 1. SCENE         PySceneDetect împarte filmarea în scene
  ├─► 2. AUDIO SYNC    (opțional) în ce secundă a piesei e fiecare scenă filmată pe playback?
  │                    → scenele fără playback = vorbit, behind the scenes, bloopers
  ├─► 3. ETICHETE      modelul AI cu vizual: energie (1–5), tip, descriere (3 cadre pe scenă)
  ├─► 4. POTRIVIRE     scenă ↔ snippet (energie → refren sau drop, close-up → vers lent)
  ├─► 5. BEAT-URI      librosa: tăieturile cad pe ritm (dacă rămâne timp)
  ├─► 6. ÎMPĂRȚIRE     cele mai bune → artist | restul → kit
  ├─► 7. CROP 9:16     pe centru sau blurat (MVP) → urmărirea feței (upgrade)
  ├─► 8. TEXT          hook (primele 2 s) + subtitrări ASS karaoke + eticheta „Editat cu AI”
  ├─► 9. KIT           scenele din kit + snippetul, randate o dată (combinația pe pagină o alege aplicația la drop)
  ├─► 10. VERIFICARE   regulile platformelor (algoritmi.md) + scorul de potențial
  └─► 11. CALENDAR     plasare în cele 3 faze + caption și hashtag-uri
```

## Sincronizarea audio a dublelor

La filmarea unui videoclip, artistul cântă pe playback, deci piesa se aude în filmările brute. Comparând sunetul fiecărei duble cu piesa originală, aflăm **exact** ce parte din piesă cântă artistul în fiecare cadru. Așa:
- punem refrenul peste cadrele în care artistul chiar cântă refrenul, cu lip-sync corect, automat
- găsim automat scenele de behind the scenes, adică cele în care nu se aude piesa
- calculăm exact ce procent din filmări a fost folosit

O variantă gata făcută e `audio-offset-finder` (de la BBC), care folosește corelare pe MFCC și raportează o precizie de aproximativ 0,01 s. Varianta simplă, cu corelare directă:

```python
import numpy as np, librosa
from scipy.signal import correlate

def secunda_in_piesa(dubla_wav, piesa_wav, sr=8000, fereastra_s=15):
    dubla, _ = librosa.load(dubla_wav, sr=sr, mono=True)
    piesa, _ = librosa.load(piesa_wav, sr=sr, mono=True)
    start = max(len(dubla) // 2 - fereastra_s * sr // 2, 0)       # o bucată din mijlocul dublei
    bucata = dubla[start:start + fereastra_s * sr]
    if len(bucata) == 0 or len(bucata) > len(piesa):
        return None, 0.0
    corr = correlate(piesa, bucata, mode="valid", method="fft")
    i = int(np.argmax(corr))
    seg = piesa[i:i + len(bucata)]
    scor = float(corr[i] / (np.linalg.norm(bucata) * np.linalg.norm(seg) + 1e-9))
    return (i - start) / sr, scor      # secunda din piesă la care începe dubla + încrederea (0–1)
```

Un scor mic înseamnă că în dublă, probabil, nu se aude piesa: e behind the scenes. Pragul trebuie calibrat pe filmările noastre. Dacă sunetul de pe platou e zgomotos, `audio-offset-finder` e mai robust.

## Subtitrări karaoke cu ASS

Fiecare cuvânt primește un tag `\kf` cu durata lui în sutimi de secundă, iar libass îl „umple” cu culoare în timp real:

```
Dialogue: 0,0:00:01.00,0:00:03.20,Karaoke,,0,0,0,,{\kf40}Noaptea {\kf35}asta {\kf30}e {\kf25}a {\kf90}noastră
```

```bash
ffmpeg -i clip.mp4 -vf "subtitles=versuri.ass" -c:a copy clip_subtitrat.mp4
```

Pe Windows, verificați că build-ul FFmpeg are filtrul: `ffmpeg -filters | findstr subtitles`. Timpii cuvintelor vin de la faster-whisper (`word_timestamps=True`), aliniați pe textul oficial al versurilor. Grupați câte 2–3 cuvinte pe ecran.

---

## Fan Radar: descoperirea fan page-urilor

Completează secțiunea „Fan page-uri: descoperire, lista de așteptare, aprobare” din README. Fan Radar adună candidați din mai multe surse, prioritar din cele oficiale. Îi notează automat și îi pune în tabul **Descoperite**, cu motivul fiecărei note.

```
1. SEMNALE        numele artistului (cu variante), titlurile pieselor, hashtag-urile oficiale,
                  @handle-ul artistului, ID-ul sunetului oficial de pe TikTok
2. CANDIDAȚI      conturi adunate din sursele de mai jos
3. COMPLETARE     urmăritori, ultimele postări, frecvența, vechimea, folosirea sunetului
4. NOTĂ + MOTIV   „folosește sunetul oficial în 12 din ultimele 20 de clipuri, postează de 4 ori pe săptămână"
5. DECIZIE        managerul invită sau ignoră. Radarul rulează zilnic și la fiecare lansare nouă.
```

### Surse

| Sursă | Ce dă | Cât de „curată" e |
|---|---|---|
| **Instagram `/tags`**, prin contul artistului conectat | Toate postările în care artistul a fost **tăguit**, **cu username-ul** celui care a postat. Cea mai bună sursă. | ✅ API oficial |
| **Instagram mentions** (webhook + `mentioned_media`) | Postările care îl menționează pe artist în descriere | ✅ API oficial |
| **Instagram Business Discovery** | Pentru fiecare username găsit: urmăritori, numărul de postări și ultimele postări cu descriere, dată, like-uri și comentarii | ✅ API oficial, doar pentru conturi Business sau Creator |
| Instagram Hashtag Search | Postări cu #numeartist, dar **fără username**. Limită: 30 de hashtag-uri pe 7 zile. | ✅ Oficial, dar slab pentru găsit conturi |
| **YouTube Data API** | Caută canale de fani după „{artist} fan” sau „lyrics” | ✅ Oficial, cu cotă zilnică |
| **TikTok: aplicarea paginii** | Pagina își conectează singură contul (`user.info.stats`, `video.list`) | ✅ Oficial |
| **TikTok: cine folosește sunetul oficial** | Clipurile și autorii care au folosit sunetul artistului. Cine l-a folosit de mai multe ori e aproape sigur fan page. | 🟡 Doar prin furnizori terți plătiți (SearchAPI, Soundcharts, Apify) |
| Recomandări de la paginile aprobate | Rețeaua de fan page-uri se extinde singură | ✅ |
| Scraping propriu (de exemplu cu Playwright) | Orice | ❌ Încalcă termenii de utilizare, se strică ușor, conturile pot fi blocate |

TikTok nu are o căutare oficială pentru uz comercial. Research API-ul e doar pentru cercetători academici, fără scop comercial.

### Nota fiecărui candidat

Criteriile minime sunt cele din README: urmăritori, vechime, frecvență, engagement, postări despre artist, acord. Nota ordonează paginile care trec de ele.

| Semnal | Pondere | Cum se calculează |
|---|---|---|
| Cât postează despre artist | 30% | Procentul din ultimele N postări care îl menționează: în descriere, hashtag-uri, tag-uri sau sunetul oficial. Un LLM poate clasifica descrierile. |
| Folosește sunetul oficial | 15% | Numărul de clipuri cu sunetul artistului |
| Activitate | 15% | Postări în ultimele 30 de zile |
| Engagement | 15% | (like-uri + comentarii) ÷ urmăritori. Un engagement foarte mic la mulți urmăritori sugerează urmăritori cumpărați. |
| Mărime | 15% | Pe scară logaritmică, ca paginile mici dar active să nu fie dezavantajate |
| Vechime | 10% | Data celei mai vechi postări |

```python
import math, re

FAN_WORDS = re.compile(r"fan ?page|fan ?acc|fans|stan|updates|daily|pagin[aă] de fani", re.I)

def scor(c, cfg):
    if c.is_official or c.followers < cfg.min_followers:
        return 0.0, ["exclus"]
    despre  = c.posturi_despre_artist / max(c.posturi_verificate, 1)
    sunet   = min(c.folosiri_sunet_oficial / 5, 1)
    activ   = min(c.posturi_30_zile / 8, 1)            # 2 pe săptămână = maxim
    er      = c.engagement_mediu / c.followers
    engage  = min(er / 0.05, 1)                         # 5% = maxim
    marime  = min(math.log10(c.followers) / 6, 1)       # 1 milion = maxim
    vechime = min(c.zile_de_la_prima_postare / 180, 1)

    s = .30*despre + .15*sunet + .15*activ + .15*engage + .15*marime + .10*vechime
    if FAN_WORDS.search(f"{c.handle} {c.bio}"):
        s = min(s + 0.05, 1)

    motive = [f"{despre:.0%} din postări despre artist",
              f"{c.folosiri_sunet_oficial} clipuri cu sunetul oficial",
              f"{c.posturi_30_zile} postări în ultimele 30 de zile"]
    if er < 0.005 and c.followers > 50_000:
        motive.append("⚠️ engagement suspect de mic")
    return round(s * 100), motive
```

**Detectarea rețelelor gestionate:** radarul poate găsi rețelele de pagini conduse de agenții, de tipul Clouted. Semnul e un grup de conturi care postează descrieri aproape identice la câteva minute distanță. Paginile din astfel de rețele primesc eticheta „rețea gestionată, nu fan real”. Se leagă direct de poziționarea din README.

**Fără recunoaștere facială** pe thumbnail-uri ca să vedem dacă apare artistul. E prelucrare de date biometrice, o categorie specială în GDPR. Descrierile, hashtag-urile și sunetul ajung.

### Contactarea paginilor
API-ul Instagram nu permite să trimiți primul mesaj unei pagini, doar să răspunzi. Așa că invitația o trimite managerul: aplicația îi pregătește mesajul și un **link unic de invitație**, iar el doar dă copy-paste. Nu arată a spam, iar pagina intră doar dacă acceptă, cum cere README-ul.

### În demo
Folosim un conector cu **date fictive**, cu 40–60 de conturi inventate. Includem și câteva capcane: contul oficial, o pagină de știri, o pagină inactivă, una nouă și o „rețea” de 6 conturi cu descrieri identice. Pe ecran: *„Radarul a găsit 43 de pagini, recomandă 12 și a detectat o rețea gestionată.”* Conectorii reali rămân pentru după hackathon.

---

## API-uri

| API | Ce ne dă | Observații |
|---|---|---|
| **TikTok Login Kit + Display API** | Profilul (`user.info.profile`), statisticile (`user.info.stats`: `follower_count`, `video_count`), lista de clipuri (`video.list`: `view_count`, `like_count`, `comment_count`, `share_count`) | Utilizatorul trebuie să-și conecteze contul |
| **TikTok Content Posting API**, Direct Post | Publicare automată | Cere auditul aplicației. Până atunci, postările rămân private (vezi README). |
| **TikTok Content Posting API**, upload în inbox | Clipul ajunge ca **draft în inboxul TikTok** al artistului. El primește o notificare și termină postarea în editorul TikTok. | Scope `video.upload`. Maximum 5 drafturi în așteptare pe 24 de ore, 6 cereri pe minut. |
| **TikTok for Artists** | Statistici oficiale pe piesă: clipuri create cu sunetul, share-uri, vizualizări | Dashboard pentru artist. Nu am găsit API public. |
| **TikTok Pre-Release** | Promovarea lansării înainte de apariție, cu pre-save pe Spotify și Apple Music | Se activează din TikTok for Artists sau SoundOn |
| **Instagram `/tags`** | Postările în care e tăguit artistul, cu `username` | Prin contul artistului conectat |
| **Instagram mentions** | Webhook pentru @mențiuni în descrieri și comentarii, plus `mentioned_media` | Meta nu păstrează notificările, trebuie salvate de noi |
| **Instagram Hashtag Search** | `top_media` și `recent_media` | Fără `username`. Maximum 30 de hashtag-uri unice pe 7 zile. |
| **Instagram Business Discovery** | `followers_count`, `media_count`, postări cu `like_count`, `comments_count`, `view_count` pentru alte conturi Business sau Creator | Share-urile nu sunt disponibile |
| **Instagram Insights** | Statistici complete pentru conturile conectate | Metrica `plays` a fost înlocuită cu `views` în aprilie 2025 |
| **YouTube** | Fiecare Short poate avea link spre videoclipul oficial. Data API permite căutarea canalelor de fani. | |
| **Soundcharts** (plătit) | Câte clipuri TikTok folosesc un sunet | Alternativă la TikTok for Artists |

Accesul în producție la API-urile TikTok și Instagram cere aprobarea aplicației, care durează zile sau săptămâni. La hackathon nu ne bazăm pe ele.

---

## Legal și etică

Completează „Reguli și protecții” din README. *Nu e consultanță juridică.*

| Risc | Cum îl tratăm |
|---|---|
| **Drepturi de autor:** fan page-urile postează material oficial | Acordul e o **licență limitată**: neexclusivă, revocabilă, doar pentru promovare, pe conturile lor, în ferestrele permise. Labelul aprobă ce intră în kit. |
| **AI Act, Art. 50** (se aplică din 2 aug. 2026): conținutul generat sau manipulat cu AI care seamănă cu o persoană reală și poate părea autentic trebuie marcat, chiar dacă nu înșală pe nimeni | StarNow doar **taie și încadrează filmări reale**, fără fețe sau voci generate. Probabil nu e deepfake, dar etichetăm oricum „Editat cu AI”, cum cere și Art. 9.2 din regulament. |
| **GDPR și minori:** mulți administratori de fan page-uri sunt adolescenți | GDPR cere implicit acordul părinților sub 16 ani (statele pot coborî pragul până la 13). Pentru România n-am găsit un prag mai mic, deci îl luăm ca 16 ani, *de verificat*. Cerem confirmarea vârstei la aplicare. |
| **Scraping și GDPR:** datele publice sunt tot date personale | Autoritățile din Olanda și Franța cer un interes legitim justificat de la caz la caz, plus măsuri de protecție: date minime, timp limitat de păstrare, posibilitatea de a ieși din listă. De aceea Fan Radar folosește API-uri oficiale. |
| **Promovare nedeclarată:** paginile primesc un beneficiu (material exclusiv) | Eticheta „Material oficial de la @artist” face colaborarea transparentă. Asta ne diferențiază de paginile false. |
| **Scurgerea snippetului** | Snippet scurt, watermark (ideal unic pe pagină), link care expiră, acord și scoaterea din program a paginii care încalcă acordul |

---

## Verdict pe tool-uri

| Tool | Verdict |
|---|---|
| Next.js, Watermelon UI, Supabase, Recharts, qrcode | ✅ |
| FFmpeg | ✅ Obligatoriu. Verificați filtrul `subtitles` (libass). |
| PySceneDetect | ✅ |
| faster-whisper | ✅ Pentru vorbirea din behind the scenes și pentru **timpii** versurilor, nu pentru textul lor |
| librosa | ✅ Beat-uri și corelare audio |
| Pillow + numpy | 🟡 Pentru carduri și hook-uri. Pentru subtitrări, ASS e mai simplu. |
| moviepy | 🟡 Opțional. FFmpeg direct e mai rapid. |
| Model AI cu vizual (Claude sau GPT) | ✅ |
| Antigravity `image-generator` | 🟡 Doar pentru ilustrații generice și materialele de prezentare, etichetate. Niciodată imaginea lui Zodier. |
| **MediaPipe** | 💡 Crop-ul care urmărește fața (upgrade) |
| **audio-offset-finder** | 💡 Sincronizarea dublelor |
| **allin1** | 💡 Propuneri automate de snippeturi, după hackathon. Cere PyTorch, deci poate fi greu de instalat pe Windows. |
| **lyric-align** sau **stable-ts** | 💡 Alinierea versurilor oficiale |
| Demucs | 🟡 Separarea vocii. De testat: uneori ajută, alteori strică transcrierea. |
| **wavesurfer.js** (Regions) | 💡 Marcarea snippeturilor pe forma de undă |
| **FullCalendar** | 💡 Calendar cu drag and drop în versiunea gratuită |
| **audiowmark** | 💡 Watermark invizibil în audio, după hackathon. E GPL și rulează pe Linux sau WSL. |
| Remotion | 🟡 Opțional, pentru template-uri animate. Gratuit pentru echipe de până la 3 oameni. |

---

## Surse

**API-uri**
- TikTok scopes: https://developers.tiktok.com/docs/en/tiktok-api-scopes · https://developers.tiktok.com/bulletin/user-info-scope-migration
- TikTok Video Object: https://developers.tiktok.com/docs/en/tiktok-api-v2-video-object
- TikTok Content Posting API (upload ca draft): https://developers.tiktok.com/docs/en/content-posting-api-get-started-upload-content
- TikTok Research API: https://developers.tiktok.com/products/research-api · https://developers.tiktok.com/docs/en/research-api-faq
- TikTok for Artists: https://techcrunch.com/2025/06/03/tiktok-launches-tiktok-for-artists-a-new-music-insights-platform
- Instagram `/tags`: https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/tags
- Instagram mentions: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/mentions · https://developers.facebook.com/docs/instagram-api/reference/ig-user/mentioned_media/
- Instagram Hashtag Search: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/hashtag-search · https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-hashtag/recent-media
- Instagram Business Discovery: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/business-discovery
- Instagram Media Insights: https://developers.facebook.com/docs/instagram-platform/reference/instagram-media/insights/
- SearchAPI, clipurile care folosesc un sunet: https://www.searchapi.io/docs/tiktok-music-videos-api
- Soundcharts: https://developers.soundcharts.com/documentation/reference/tiktok/get-music-video-count

**Tool-uri**
- audio-offset-finder: https://pypi.org/project/audio-offset-finder
- allin1: https://github.com/mir-aidj/all-in-one
- AutoFlip și alternative: https://research.google/blog/autoflip-an-open-source-framework-for-intelligent-video-reframing/ · https://pypi.org/project/pyautoflip/
- Whisper pe versuri: https://arxiv.org/html/2506.15514v1 · https://pypi.org/project/lyric-align/ · https://www.huggingface.co/rpayanm/stable-ts
- Subtitrări karaoke: https://dev.to/wcamon/we-built-auto-highlighting-subtitles-for-youtube-shorts-heres-the-130-line-python-that-does-it-50ee
- audiowmark: https://github.com/beatgrid/audiowmark
- Remotion: https://www.remotion.dev/docs/license/faq

**Legal**
- AI Act, Art. 50: https://artificialintelligenceact.eu/transparency-rules-article-50/ · https://www.orrick.com/en/Insights/2026/08/EU-AI-Act-Transparency-Obligations-for-AI-Generated-Content-Article-50
- GDPR în România: https://www.dlapiperdataprotection.com/?t=law&c=RO
- Scraping: https://www.pinsentmasons.com/out-law/news/dutch-web-scraping-guidance-warn-businesses-gdpr-breach-risk · https://www.cnil.fr/en/legal-basis-legitimate-interests-focus-sheet-measures-implement-case-data-collection-web-scraping · https://www.edpb.europa.eu/system/files/2026-07/edpb_guidelines_2020603_webscraping_v1_en_0.pdf
