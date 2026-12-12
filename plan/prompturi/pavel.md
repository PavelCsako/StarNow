# Prompt pentru Claude: partea lui Pavel

Pornești Claude Code din folderul repo-ului, pe branch-ul `pavel/worker`, și îi scrii:

> Citește `plan/prompturi/pavel.md` și urmează instrucțiunile de acolo.

Sau copiezi direct tot textul de sub linie.

---

Lucrez la **StarNow**, proiectul echipei noastre pentru hackathonul HACKSTAGE. Deadline-ul e **duminică, 13 decembrie, la 10:00**. Sunt Pavel și construiesc **worker-ul video și partea de AI**, în Python, în `worker/`. Din filmările brute ale artistei demo INNA (Global Records) ies:
- scene etichetate
- clipuri 9:16 pentru artist
- fișierele kitului pentru fan page-uri

## Înainte de cod, citește
- `README.md`: „Cum funcționează”, apoi „Artistul și managerul (web)” → secțiunile 3 (Analiza filmărilor și potrivirea), 4 (Clipurile) și 7 (Drop-uri)
- `plan/hackathon.md`: rolul meu, „Contractele dintre părți”, „Materialul pentru demo” (cu lista de cadre), „Plan pe ore”, „Reguli de lucru”
- `plan/tehnic.md`: „Propuneri peste specificația din README”, „Pipeline-ul video”, „Sincronizarea audio a dublelor”, „Subtitrări karaoke cu ASS”
- `plan/algoritmi.md` → „Regulile pentru clipurile generate de StarNow”: format, hook, durată, zona sigură, descriere, hashtag-uri
- `worker/README.md` și tot codul din `worker/`
- `supabase/schema.sql` (tabelele `campaigns`, `snippets`, `scenes`, `clips`, `jobs`) și `supabase/seed.sql`

## Reguli
- Lucrez pe branch-ul `pavel/worker`, doar în `worker/`. `worker/requirements.txt` e al meu.
- **Nu modific schema bazei de date și nici aplicația web.** Dacă am nevoie de o coloană sau de un tip nou de job, îmi spui și o cer lui Vlad.
- Python 3.11 sau 3.12 (pachetele ML pot lipsi pe versiunile mai noi) și FFmpeg cu filtrul `subtitles`. Verifici cu `ffmpeg -filters`.
- Cheia secretă Supabase stă doar în `worker/.env`, care e deja completat. Repo-ul e public: nu scrii chei în cod și nu faci commit la `.env`.
- Filmările și piesa stau local, în `worker/input/00000000-0000-0000-0000-0000000000c1/`, care e în `.gitignore`. Niciun fișier media nu intră în repo.
- Nu am acces la SQL Editor-ul din Supabase (proiectul e pe contul lui Vlad). Ce trebuie scris sau citit în baza de date fac din Python, cu `supabase-py` și cheia din `worker/.env`, care are acces la tot.
- **Contractele** (din `plan/hackathon.md`):
  - **Joburile:** aplicația web adaugă rânduri în `jobs` (`analyze`, `render`). Worker-ul le trece pe `running`, apoi pe `done` sau `failed`, cu eroarea în `jobs.error`.
  - **Clipurile:** MP4 H.264, 1080×1920, audio AAC, în două variante:
    - `clips/{campaign_id}/{clip_id}_song.mp4`, cu piesa
    - `clips/{campaign_id}/{clip_id}_nosong.mp4`, fără piesă, ca fanii să pună sunetul oficial din aplicație

    În tabela `clips`, `file_song` și `file_nosong` conțin și prefixul `clips/`.
  - **Kitul:**
    - `kits/{campaign_id}/scenes/{scene_id}.mp4`: scenele cu `destination = 'kit'`, fără muzică (behind the scenes și bloopers își păstrează sunetul original)
    - `kits/{campaign_id}/snippet.mp3`: 15–30 de secunde din refren

    Combinația pentru fiecare pagină o alege aplicația lui Vlad când apasă „Trimite drop”.
  - **Valorile fixe:**
    - `scenes.type`: `closeup`, `dance`, `bts`, `blooper`, `other`
    - `scenes.energy`: de la 1 la 5
    - `scenes.destination`: `artist`, `kit`
    - `clips.status`: `draft`, `approved`, `scheduled`, `published`
    - `clips.phase`: `before`, `release`, `after`
- **LLM-ul:** până pe la 17:00 rămân pe `LLM_PROVIDER=mock`, iar cheia reală vine cel târziu la 18:00. Formatul răspunsurilor din `pipeline/llm.py` rămâne același, ca restul pipeline-ului să nu se schimbe.
- Ce generează AI-ul e marcat: descrierea fiecărui clip are eticheta „Editat cu AI” (Art. 9.2 din regulament).
- După fiecare bucată care merge: commit pe `pavel/worker`. Înainte de merge în `main`: `git pull origin main`, push, apoi Pull Request.

## Ce am de făcut în afara codului (amintește-mi)
- **Acum:** import repo-ul în Vercel (e al meu), cu Root Directory `web` și variabilele `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` și `NEXT_PUBLIC_DEMO_MODE=true` (le am de la Vlad). Activez GitHub Pages: Settings → Pages → `main`, `/docs`.
- **Materialul INNA**: vlogul sau filmările lungi (de pe canalele oficiale sau de la organizatori), piesa și versurile, în folderul de input al campaniei demo.
- Pun piesa ca `piesa.mp3` și filmările în folderul de input.

## Ce construim, în ordinea asta

### 0. Setup (înainte de 13:00)
- venv, `pip install -r requirements.txt`, FFmpeg și modelul Whisper descărcat (`medium` sau `large-v3`; modelele `distil` merg doar pe engleză)
- `python main.py` trebuie să scrie „Worker pornit” și să se conecteze la Supabase
- **Datele reale ale piesei:** în seed sunt valori de umplutură. Le înlocuim cu un mic script Python:
  - versurile reale în `campaigns.lyrics`
  - secundele reale ale snippeturilor (refren, hook, vers, drop) în `snippets`

### 1. Până la 15:00 (checkpoint): primul clip
- `pipeline/analyze.py` și `pipeline/render.py` sunt o versiune minimală, **care n-a rulat încă**. Primul pas e să le rulăm pe filmări reale și să reparăm ce nu merge.
- Testăm fără aplicația web: un mic script Python adaugă joburile `analyze` și `render` în `jobs`, iar `python main.py` le procesează. Exemplele SQL sunt în `worker/README.md`.
- **E gata când:** în `scenes` apar scenele din filmările noastre, iar în Storage și în tabela `clips` apare primul clip 9:16 cu piesa pe el.

### 2. Între 15:10 și 20:00: pipeline-ul real
- **Etichetarea scenelor cu LLM-ul real** (model cu vizual): 3 cadre pe scenă → `type`, `energy`, `description`, ca JSON strict și verificat. Mock-ul rămâne rezervă pentru când lipsește cheia.
- **Potrivirea scenelor cu snippeturile,** după README: energie mare → refren sau drop, close-up → strofa lentă. Behind the scenes și bloopers își păstrează sunetul original.
- **Subtitrările:**
  - textul oficial din `campaigns.lyrics`, cu timpii pe cuvânt de la faster-whisper
  - fișier ASS cu efect karaoke (`\kf`), ars în video cu FFmpeg
  - zona sigură: `PlayResX 1080`, `PlayResY 1920`, `MarginV 460`, `MarginL 80`, `MarginR 140`
  - hook-ul mare, în primele 2 secunde
- **Textele de la LLM:** caption, 3–5 hashtag-uri specifice și 2–3 hook-uri, în română, după regulile din `plan/algoritmi.md`: primul rând conține artistul și titlul piesei, fără „dă like dacă…”.
- **Fișierele kitului,** după contractul de mai sus.
- **E gata la 20:00 când:** campania INNA trece prin `analyze` și `render`, iar clipurile și kitul apar în aplicație.

### 3. Între 20:30 și 02:00: calitate
- Verificarea din `pipeline/checks.py` pe toate clipurile: scorul de potențial în `clips.potential_score`, problemele în `clips.checks`.
- **Sincronizarea audio a dublelor** (`plan/tehnic.md`): `song_offset_s` pentru fiecare scenă, plus găsirea automată a scenelor fără playback (behind the scenes).
- Dacă rămâne timp: tăieturi pe beat (librosa) și crop care urmărește fața (MediaPipe).
- **Pe la 23:00 pornim randarea campaniei finale. La 04:00 trebuie să fie în baza de date.**

### 4. Dimineața (06:00–07:00)
- **Video-ul de backup** al demo-ului: o înregistrare de ecran cu tot fluxul, care stă pe laptop și merge fără internet.

## Cum lucrăm
Începe prin a citi fișierele. Apoi verifică setup-ul (Python, FFmpeg, conexiunea la Supabase) și propune-mi un plan scurt pentru punctul 1. Lucrează în pași mici, testează pe filmări reale și fă commit după fiecare bucată care merge.
