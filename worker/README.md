# StarNow · worker-ul video (Pavel)

Ia joburile din tabela `jobs` (Supabase), le procesează local și scrie rezultatele în `scenes` și `clips`.

## Pornire

```bash
cd worker
python -m venv .venv
.venv\Scripts\activate             # pe macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env             # apoi completezi SUPABASE_URL și SUPABASE_SERVICE_KEY
python main.py
```

Ai nevoie de **Python 3.11 sau 3.12** și de **FFmpeg** (`winget install Gyan.FFmpeg`). Verifică filtrul pentru subtitrări cu `ffmpeg -filters | findstr subtitles`.

## Unde pui filmările

Filmările și piesa stau **local**, nu în Supabase (Free acceptă maximum 50 MB pe fișier):

```
worker/input/00000000-0000-0000-0000-0000000000c1/   ← ID-ul campaniei demo
├── nova_take_01.mp4     (filmări, orizontal, ideal 4K)
├── nova_bts_01.mp4
└── piesa.mp3            (numele din campaigns.song_path)
```

`worker/input/` e în `.gitignore`, deci filmările nu ajung în repo.

## Cum pornești un job (fără aplicația web)

În Supabase → SQL Editor:

```sql
insert into jobs (campaign_id, type) values ('00000000-0000-0000-0000-0000000000c1', 'analyze');
-- după ce e done:
insert into jobs (campaign_id, type, payload) values ('00000000-0000-0000-0000-0000000000c1', 'render', '{"max_clips": 6}');
```

## Fișiere

| Fișier | Ce face |
|---|---|
| `main.py` | Bucla de joburi: `queued` → `running` → `done` / `failed` (eroarea ajunge în `jobs.error`) |
| `pipeline/analyze.py` | Scene (PySceneDetect) → 3 cadre pe scenă → etichete (LLM) → `scenes` |
| `pipeline/render.py` | Clipuri 9:16 cu și fără piesă → Storage `clips/` → `clips`. **Versiune minimală, de dezvoltat.** |
| `pipeline/llm.py` | Etichete și texte. `LLM_PROVIDER=mock` până conectăm LLM-ul real (cel târziu la 18:00). |
| `pipeline/checks.py` | Verificarea după regulile platformelor și scorul de potențial (`plan/algoritmi.md`) |
| `pipeline/scenes.py` | Detectarea scenelor și extragerea cadrelor |

Analiza și randarea înlocuiesc scenele și clipurile vechi ale campaniei, inclusiv pe cele fictive din seed.
