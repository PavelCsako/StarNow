-- StarNow · schema bazei de date (Supabase / Postgres)
-- Rulează o dată în Supabase → SQL Editor, înainte de seed.sql. Se poate rula din nou fără erori.
-- Valorile fixe (check-urile) sunt cele din plan/hackathon.md → „Contractele dintre părți”
-- și din web/lib/types.ts. Dacă schimbi ceva aici, schimbi și acolo.

-- ───────────────────────────── Tabele ─────────────────────────────

create table if not exists artists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  manager_name text,
  connected_accounts jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Roster-ul Global Records (sincronizat de pe globalrecords.com/our-artists): și în auth.sql, pentru bazele mai vechi.
alter table artists add column if not exists slug text unique;
alter table artists add column if not exists image_url text;
alter table artists add column if not exists profile_url text;
alter table artists add column if not exists label text;
alter table artists add column if not exists synced_at timestamptz;

create table if not exists campaigns (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references artists(id) on delete cascade,
  song_title text not null,
  song_path text,                       -- numele fișierului piesei, în worker/input/{campaign_id}/
  lyrics text,
  release_date date not null,
  days_before int not null default 10,
  days_after int not null default 10,
  platforms text[] not null default array['tiktok', 'instagram', 'facebook'],
  created_at timestamptz not null default now()
);

create table if not exists snippets (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  type text not null check (type in ('chorus', 'hook', 'verse', 'drop')),
  start_s numeric(8, 2) not null,
  end_s numeric(8, 2) not null check (end_s > start_s),
  label text,
  created_at timestamptz not null default now()
);

create table if not exists scenes (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  source_file text not null,            -- fișierul brut, local în worker/input/{campaign_id}/
  start_s numeric(8, 2) not null,
  end_s numeric(8, 2) not null,
  type text check (type in ('closeup', 'dance', 'bts', 'blooper', 'other')),
  energy int check (energy between 1 and 5),
  description text,
  song_offset_s numeric(8, 2),          -- secunda din piesă (sincronizarea audio); null = fără playback
  destination text check (destination in ('artist', 'kit')),
  created_at timestamptz not null default now()
);

create table if not exists clips (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  scene_id uuid references scenes(id) on delete set null,
  snippet_id uuid references snippets(id) on delete set null,
  kind text,                            -- tipul din biblioteca de clipuri: teaser, lipsync, bts, pov...
  phase text check (phase in ('before', 'release', 'after')),
  file_song text,                       -- clips/{campaign_id}/{clip_id}_song.mp4
  file_nosong text,                     -- clips/{campaign_id}/{clip_id}_nosong.mp4
  duration_s numeric(6, 2),
  caption text,
  hashtags text[] not null default '{}',
  hooks text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'approved', 'scheduled', 'published')),
  potential_score int check (potential_score between 0 and 100),
  checks jsonb not null default '{}'::jsonb,
  scheduled_at timestamptz,
  audience text not null default 'artist' check (audience in ('artist', 'fan')),  -- contul artistului sau fan page-uri
  created_at timestamptz not null default now()
);

create table if not exists jobs (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references campaigns(id) on delete cascade,
  type text not null check (type in ('analyze', 'render')),
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed')),
  payload jsonb not null default '{}'::jsonb,
  error text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create table if not exists fan_pages (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references artists(id) on delete cascade,
  handle text not null,
  platform text not null check (platform in ('tiktok', 'instagram', 'facebook', 'youtube')),
  followers int not null default 0,
  first_post_at date,                   -- vechimea paginii: data celei mai vechi postări
  posts_last_30d int not null default 0,
  engagement_rate numeric(6, 4),        -- (like-uri + comentarii) / urmăritori
  posts_about_artist_pct numeric(4, 3), -- între 0 și 1
  official_sound_uses int not null default 0,
  trust_score int check (trust_score between 0 and 100),
  reasons text[] not null default '{}',
  flags text[] not null default '{}',   -- official, news, inactive, new, managed_network, low_engagement, below_threshold
  is_official boolean not null default false,
  source text not null default 'discovery' check (source in ('application', 'invitation', 'discovery')),
  status text not null default 'discovered' check (status in ('discovered', 'pending', 'approved', 'rejected')),
  initial_status text,                  -- statusul din seed, folosit de reset_demo.sql
  agreement_accepted_at timestamptz,
  age_confirmed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists posting_windows (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  allowed text[] not null default array['kit'],  -- ce au voie să posteze fanii: kit, snippet
  note text
);

create table if not exists drops (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  title text not null,
  description text,
  files jsonb not null default '[]'::jsonb,      -- fișierele kitului (căi în Storage)
  embargo_until timestamptz,                      -- de când au voie paginile să posteze
  expires_at timestamptz not null default (now() + interval '48 hours'),
  created_at timestamptz not null default now()
);

create table if not exists drop_deliveries (
  id uuid primary key default gen_random_uuid(),
  drop_id uuid not null references drops(id) on delete cascade,
  fan_page_id uuid not null references fan_pages(id) on delete cascade,
  files jsonb not null default '[]'::jsonb,       -- combinația paginii: kits/{campaign_id}/snippet.mp3 + până la 4 kits/{campaign_id}/scenes/{scene_id}.mp4
  watermark_id text not null default substr(md5(random()::text), 1, 12),  -- ID-ul ascuns în fișiere
  delivered_at timestamptz not null default now(),
  downloaded_at timestamptz
);

create table if not exists uploads (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  fan_page_id uuid not null references fan_pages(id) on delete cascade,
  file_path text,
  post_url text,
  hashtag text,
  material_used jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists scheduled_posts (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  account_type text not null check (account_type in ('official', 'fan_page')),
  fan_page_id uuid references fan_pages(id) on delete cascade,
  clip_id uuid references clips(id) on delete set null,
  upload_id uuid references uploads(id) on delete set null,
  platform text not null check (platform in ('tiktok', 'instagram', 'facebook', 'youtube')),
  scheduled_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'published', 'reminder_sent')),
  created_at timestamptz not null default now()
);

create table if not exists stats (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  account_type text not null check (account_type in ('official', 'fan_page')),
  fan_page_id uuid references fan_pages(id) on delete cascade,
  platform text not null check (platform in ('tiktok', 'instagram', 'facebook', 'youtube')),
  post_url text,
  views int not null default 0,
  likes int not null default 0,
  comments int not null default 0,
  shares int not null default 0,
  sound_uses int not null default 0,
  captured_at timestamptz not null default now()
);

-- Statisticile unei postări oficiale țin de un clip, iar ale unei postări de fan de un upload.
-- Așa dashboard-ul poate arăta „Top clipuri” și pagina fiecărui clip. ALTER-urile merg și pe o bază existentă.
alter table stats add column if not exists clip_id uuid references clips(id) on delete set null;
alter table stats add column if not exists upload_id uuid references uploads(id) on delete set null;

create index if not exists scenes_campaign_idx on scenes (campaign_id);
create index if not exists stats_clip_idx on stats (clip_id);
create index if not exists clips_campaign_idx on clips (campaign_id);
create index if not exists jobs_queue_idx on jobs (status, created_at);
create index if not exists fan_pages_artist_idx on fan_pages (artist_id, status);
create index if not exists drop_deliveries_page_idx on drop_deliveries (fan_page_id);
create index if not exists stats_campaign_idx on stats (campaign_id, captured_at);

-- Permisiuni explicite, ca API-ul Supabase să vadă tabelele indiferent de setările proiectului.
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;

-- ───────────── Acces: DOAR pentru demo, cu date fictive ─────────────
-- Politici permisive: oricine are cheia publică poate citi și scrie.
-- Worker-ul folosește cheia secretă și nu e afectat de ele.
-- Înainte de orice folosire reală, se înlocuiesc cu politici pe utilizator.
do $$
declare
  t text;
begin
  foreach t in array array[
    'artists', 'campaigns', 'snippets', 'scenes', 'clips', 'jobs', 'fan_pages', 'posting_windows',
    'drops', 'drop_deliveries', 'uploads', 'scheduled_posts', 'stats'
  ]
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "demo_all" on %I', t);
    execute format(
      'create policy "demo_all" on %I for all to anon, authenticated using (true) with check (true)', t
    );
  end loop;
end $$;

-- ───────────── Realtime ─────────────
-- drops / drop_deliveries: telefoanele fanilor primesc drop-ul instant.
-- fan_pages: managerul vede live aplicările din QR. stats: dashboard-ul se actualizează live.
do $$
declare
  t text;
begin
  foreach t in array array['drops', 'drop_deliveries', 'fan_pages', 'stats']
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ───────────── Storage ─────────────
-- raw: filmări (privat) · clips: clipurile (public, pentru preview) · kits: kiturile (privat, linkuri semnate)
-- Supabase Free: maximum 50 MB pe fișier.
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('raw', 'raw', false, 52428800),
  ('clips', 'clips', true, 52428800),
  ('kits', 'kits', false, 52428800)
on conflict (id) do nothing;

drop policy if exists "demo_storage_read" on storage.objects;
create policy "demo_storage_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('raw', 'clips', 'kits'));

drop policy if exists "demo_storage_insert" on storage.objects;
create policy "demo_storage_insert" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id in ('raw', 'clips', 'kits'));

drop policy if exists "demo_storage_update" on storage.objects;
create policy "demo_storage_update" on storage.objects
  for update to anon, authenticated
  using (bucket_id in ('raw', 'clips', 'kits'));
