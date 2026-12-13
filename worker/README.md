# StarNow · worker-ul video (Pavel)

Din filmarea de o zi face clipurile 9:16 ale artistului și fișierele kitului pentru fan page-uri. Ia joburile din tabela `jobs` (Supabase), lucrează local și scrie rezultatele în `scenes`, `clips` și Storage.

Worker-ul ia numele artistului și al piesei din baza de date, deci merge la fel pentru INNA sau pentru orice alt artist. Filmările generate de `make_test_media.py` sunt fictive (regulament, Art. 9.5).

## Ce face, pe scurt

**Jobul `analyze`:**

1. Taie filmările în scene (PySceneDetect).
2. Sincronizează fiecare scenă cu piesa: află ce secundă din piesă cântă artistul în dubla respectivă (`scenes.song_offset_s`). Scenele în care nu se aude piesa sunt vorbit, behind the scenes sau bloopers.
3. Pune etichete pe scene (closeup, dance, bts, blooper, other), plus energia 1–5 și o descriere. Le scrie LLM-ul din 3 cadre, sau o analiză automată de imagine și sunet când `LLM_PROVIDER=mock`.

**Jobul `render`:**

1. Calculează beat-urile piesei și timpii fiecărui cuvânt din versuri.
2. Face planul clipurilor:

   | Clip | Când se postează | Ce conține |
   |---|---|---|
   | teaser | înainte | hook |
   | lipsync | lansare | refren |
   | bts | înainte | sunetul original |
   | challenge | lansare | gestul de pe hook |
   | pov | după | strofa |
   | blooper | după | sunetul original |
   | countdown | cu o zi înainte | — |

   Fiecare clip primește și ora din calendar (`scheduled_at`).
3. Montajul: tăieturi pe beat, iar pentru fiecare bucată alege o dublă în care artistul cântă **exact** secunda aceea, ca buzele să se potrivească. Crop 9:16 pe față, pe centru sau cu fundal blurat. Peste imagine pune:
   - hook-ul, în primele 2 s
   - artistul și titlul piesei
   - versurile karaoke, 2–3 cuvinte pe ecran
   - eticheta „Editat cu AI”, mică
4. Scoate două variante: `_song`, cu piesa (cu fade și volum normalizat), și `_nosong`, fără sunet, pentru sunetul oficial din aplicație. Behind the scenes și bloopers păstrează sunetul original în ambele.
5. Verifică fiecare clip după regulile din `plan/algoritmi.md` și calculează scorul de potențial (0–100).
6. Pune `scenes.destination`: `artist` pentru scenele folosite în clipuri, `kit` pentru restul.
7. Randează o singură dată fișierele kitului: fiecare scenă din kit devine un fișier 9:16 fără text și fără muzică (behind the scenes și bloopers își păstrează sunetul original), plus snippetul de 15–30 s din refren. Combinația pentru fiecare pagină o alege aplicația la „Trimite drop”.

## Stilurile și cine primește reel-ul

Jobul `render` face implicit 14 reel-uri. Prima variantă din fiecare tip e curată, iar variantele în plus sunt bucle scurte (7–11 s) pe alte bucăți din piesă, cu alt hook și alt stil (`pipeline/effects.py`). Totul e din FFmpeg și ASS, fără fișiere descărcate:

| Stil | Pentru | Ce face |
|---|---|---|
| curat | artist | zoom discret, tranziții „morph” (dizolvare), versuri karaoke |
| pop | artist | zoom pe beat, tranziții care alunecă, versuri cuvânt cu cuvânt care „sar” |
| cinematic | artist (POV) | împingere lentă în cadru, benzi de film, culori teal & orange, grăunte |
| drop | fan page | întunecat și blurat, 3-2-1 pe beat, apoi drop cu explozie, flash și strobe |
| boom | fan page | explozii de lumină pe începutul măsurilor, cuvântul cântat uriaș |
| glitch | fan page | RGB split, purici, tremur, tranziții pixelate |
| dream | fan page | urme de lumină, strălucire, tranziții radiale |
| beat | fan page | zoom puternic pe fiecare beat, flash la tăieturi, versuri 3D |
| velocity | fan page | tremur, blur de viteză, tranziții cu blur de mișcare |
| vhs | behind the scenes, bloopers | cameră video: REC care clipește, timecode, colțuri de vizor, linii VHS |

Tranzițiile (`xfade`) cad pe tăieturi, care sunt pe beat; durata și sincronizarea cu piesa rămân aceleași. Clipurile se randează câte 3 deodată (`RENDER_PARALLEL`). Pe clip nu mai apar implicit „Editat cu AI” (rămâne în descriere) și linia cu artistul și titlul (`AI_LABEL_ON_VIDEO`, `TITLE_ON_VIDEO`).

Scorul de potențial (`checks.scor_viral`) ține cont de:
- hook-ul din primele 2 s
- fața artistului pe ecran și lip-sync-ul
- energie și tăieturile pe beat
- durata (7–15 s se reiau) și bucla
- cât de curat e stilul

Motivele scorului se scriu în `clips.checks.motive`.

La final, cele mai bune 5 clipuri merg pe contul artistului (câte unul din fiecare tip, după scor), iar restul la fan page-uri: `clips.audience`, plus `clips.checks.audience`. Coloana o adaugă `supabase/reels.sql`.

Clipurile apar în aplicație pe rând, pe măsură ce sunt gata.

## Pornire

```bash
cd worker
python -m venv .venv
.venv\Scripts\activate             # pe macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env             # apoi completezi SUPABASE_URL și SUPABASE_SERVICE_KEY
python main.py                     # sau: python main.py --once (rulează coada și se oprește)
```

Ai nevoie de **Python 3.11 sau 3.12** și de **FFmpeg** (`winget install Gyan.FFmpeg`). Verifică filtrul pentru subtitrări cu `ffmpeg -filters | findstr subtitles`.

**Modelul Whisper** (`medium`, aproximativ 1,5 GB) se descarcă la prima folosire. Ca să vezi progresul, îl descarci dinainte cu `python main.py --download-whisper`. Dacă se oprește, se reia de unde a rămas. Pe un Wi-Fi încet ai două variante în `.env`:
- `WHISPER_MODEL=small` (aproximativ 0,5 GB)
- `WHISPER_MODEL=off`: fără Whisper. Versurile merg tot, dacă au timpi LRC, dar nu mai ai subtitrări din vorbire.

### Test rapid, fără Supabase și fără material real

```bash
python make_test_media.py          # piesă + filmări FICTIVE în input/test/ (separat de filmările reale)
python main.py --local             # analiză + 6 clipuri + kitul pe input/test/, totul local
```

Totul ajunge în `worker/output/`:
- clipurile sunt în `output/test/clips/`
- kitul e în `output/test/kit/`
- „Storage-ul” și baza de date locală sunt în `output/local/`

Pe filmările de test scrie secunda din piesă, ca să verifici lip-sync-ul pe clipul final. Durează în jur de 1–2 minute.

**Bine de știut:**
- Filmările HDR de pe iPhone (HLG) sunt convertite automat în SDR, ca să nu iasă culorile spălate. Tot e mai bine să filmați cu HDR oprit.
- Bitrate-ul e plafonat la 6 Mbit/s, deci și un clip de 45 s rămâne sub limita de 50 MB din Storage.
- La fiecare randare, clipurile vechi și fișierele kitului rămase de la analize vechi se șterg din Storage, ca să nu se umple cei 1 GB.

## Unde pui filmările

Filmările și piesa stau **local**, nu în Supabase (Free acceptă maximum 50 MB pe fișier):

```
worker/input/00000000-0000-0000-0000-0000000000c1/   ← ID-ul campaniei demo
├── take_01.mp4        (duble pe playback: piesa trebuie să se audă în filmare, pentru sincronizare)
├── bts_01.mp4         (culise)
├── blooper_01.mp4
├── broll_01.mp4       (atmosferă, detalii)
└── piesa.mp3          (numele din campaigns.song_path)
```

Ce urcă artistul din aplicație (ecranul 1) se descarcă singur aici, la începutul jobului:
- piesa, din `raw/{campaign_id}/piesa.*`
- filmările de maximum 50 MB, din `raw/{campaign_id}/filmari/`

Filmările mai mari nu încap în Supabase Free, așa că le copiezi tu în folder.

`worker/input/` și `worker/output/` sunt în `.gitignore`. Cu `LLM_PROVIDER=mock`, cuvintele `bts`, `blooper` și `broll` din numele fișierelor ajută etichetarea. Cu LLM-ul real nu contează numele.

**Versurile pentru karaoke** (`campaigns.lyrics`) se pot scrie în două feluri:

- **Cu timpi (LRC), recomandat la demo:** câte un rând de forma `[00:45.00] Hai, mai stai un pic`. Așa nu e nevoie de Whisper.
- **Fără timpi:** atunci faster-whisper ascultă piesa și pune timpii pe textul oficial. Textul vine din versuri, nu din Whisper.

## Datele reale ale piesei

În seed sunt valori de umplutură. Le înlocuiești din Python, cu cheia din `worker/.env` (n-avem nevoie de SQL Editor):

```bash
python set_song.py --show
python set_song.py --lyrics versuri.txt --snippets "verse=0:15-0:30 chorus=0:45-1:00 hook=1:02-1:10 drop=2:00-2:08"
python set_song.py --title "Titlul piesei" --song piesa.mp3 --release 2026-12-19
```

Snippeturile date așa le înlocuiesc pe cele vechi ale campaniei.

**Fără filmare reală:** `python set_song.py --demo` copiază filmările și piesa fictive din `input/test/` în folderul campaniei demo și pune versurile lor (cu timpi) în baza de date. Snippeturile existente rămân neatinse. Apoi rulezi joburile ca de obicei, iar aplicația are clipuri și kit adevărate pentru demo.

## Cum pornești un job (fără aplicația web)

```bash
python main.py --enqueue analyze render     # adaugă cele două joburi pentru campania demo
python main.py --once                       # le rulează și se oprește (sau python main.py, care rămâne pornit)
```

Sau, în Supabase → SQL Editor:

```sql
insert into jobs (campaign_id, type) values ('00000000-0000-0000-0000-0000000000c1', 'analyze');
insert into jobs (campaign_id, type, payload) values ('00000000-0000-0000-0000-0000000000c1', 'render', '{"max_clips": 6}');
```

Opțiuni pentru `payload` la `render`:

| Cheie | Ce face | Implicit |
|---|---|---|
| `max_clips` | câte clipuri face | 6 |
| `kinds` | ce tipuri de clipuri face, de exemplu `["teaser", "lipsync"]` | toate |
| `kit` | randează și fișierele kitului | `true` |

## Ce scrie worker-ul (contractul cu aplicația)

| Unde | Ce |
|---|---|
| `scenes` | Toate coloanele, inclusiv `song_offset_s` (null = nu se aude piesa). `destination` final: după `render`. |
| `clips` | Pe lângă coloanele obișnuite, și `scheduled_at`. `status` = `draft`. `hashtags`: maximum 5. `hooks`: 3 variante, primul e pe clip. |
| `jobs.payload.progress` | Unde a ajuns jobul, de exemplu „filmarea 2/7 · take_02.mp4” sau „clip 3/6 · lipsync”. Aplicația îl poate arăta cât timp jobul e `running`. |
| `clips.checks` | `{"probleme": [...], "sugestii": [...], "lista": [{"regula", "ok", "detalii", "obligatoriu"}], "lipsync": 0.95, "loudness_lufs": -14.2, "crop": [...]}`. Doar `probleme` scad scorul. |
| Storage `clips/` | `{campaign_id}/{clip_id}_song.mp4` și `_nosong.mp4` (1080×1920, 30 fps, H.264, AAC) |
| Storage `kits/` | `{campaign_id}/scenes/{scene_id}.mp4` pentru fiecare scenă cu `destination = 'kit'` (1080×1920, fără muzică; behind the scenes și bloopers cu sunetul original) și `{campaign_id}/snippet.mp3` (15–30 s din refren) |

## Fișiere

| Fișier | Ce face |
|---|---|
| `main.py` | Bucla de joburi. Opțiunile `--once`, `--enqueue` și `--local`. |
| `set_song.py` | Versurile, snippeturile, titlul și data lansării, scrise din Python |
| `make_test_media.py` | Piesă și filmări fictive pentru teste |
| `pipeline/analyze.py` | Jobul `analyze`: scene, sincronizare, etichete → `scenes` |
| `pipeline/render.py` | Jobul `render`: plan, texte, montaj, verificări, Storage → `clips`, apoi kitul |
| `pipeline/planner.py` | Ce clipuri facem, potrivirea scenă ↔ snippet și calendarul |
| `pipeline/editor.py` | Montajul FFmpeg: crop 9:16, texte, sunet, variantele `_song` și `_nosong` |
| `pipeline/subtitles.py` | Fișierul ASS: hook, titlu, karaoke, subtitrări, eticheta AI (în zona sigură) |
| `pipeline/audio_sync.py` | Sincronizarea dublelor cu piesa (corelare normalizată, verificată pe două jumătăți) |
| `pipeline/lyrics.py` | Timpii cuvintelor: LRC sau faster-whisper aliniat pe versurile oficiale |
| `pipeline/beats.py` | Beat-urile piesei (librosa sau o estimare de rezervă) |
| `pipeline/scenes.py` | Scenele, cadrele, fața și mișcarea |
| `pipeline/llm.py` | Etichete și texte: `mock`, `anthropic` sau `openai`, cu revenire automată pe mock |
| `pipeline/checks.py` | Verificarea după regulile platformelor și scorul de potențial |
| `pipeline/kits.py` | `scenes.destination` și fișierele kitului (scenele din kit și snippetul) |
| `pipeline/storage.py`, `pipeline/localdb.py` | Storage și baza de date locală pentru `--local` |
| `pipeline/config.py`, `pipeline/media.py` | Setările din `.env` și utilitarele FFmpeg |

Codul worker-ului a fost scris cu ajutorul AI (Claude, de la Anthropic), conform declarației de instrumente AI din `plan/hackathon.md`.
