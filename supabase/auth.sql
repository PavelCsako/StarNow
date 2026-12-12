-- StarNow · conturile (label, manageri, artiști) și roster-ul Global Records
-- Rulează în Supabase → SQL Editor, după schema.sql. Se poate rula din nou fără erori
-- (rulează-l din nou și după ce iei versiunea cu rolul de manager).
--
-- Cum funcționează:
--   - label-ul (rolul admin, „șefii”) e predefinit: adresele stau în admin_emails și intră cu email și parolă;
--     vede toți artiștii și dă acces din /label/acces
--   - label-ul trage un artist din roster și primește un cod de acces pentru artist (face videoclipurile);
--     contul se leagă de artist (profiles.artist_id)
--   - managerii (tabela managers) coordonează mai mulți artiști (manager_artists) și se ocupă de fan page-urile lor;
--     contul de manager se leagă de manager (profiles.manager_id)
--   - lista de artiști se sincronizează de pe globalrecords.com/our-artists (web/app/api/roster/sync)
--
-- Paginile web verifică contul doar când NEXT_PUBLIC_AUTH_REQUIRED=true.
-- Tabelele campaniei rămân deschise pentru demo (politica demo_all); în producție primesc reguli pe auth.uid().

-- ───────────── Roster-ul: artiștii Global Records ─────────────
alter table artists add column if not exists slug text unique;       -- din globalrecords.com/our-artists/{slug}/
alter table artists add column if not exists image_url text;         -- poza de pe site (o afișăm, nu o copiem)
alter table artists add column if not exists profile_url text;
alter table artists add column if not exists label text;
alter table artists add column if not exists synced_at timestamptz;

-- ───────────── Conturile ─────────────
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'artist' check (role in ('admin', 'manager', 'artist')),
  artist_id uuid references artists(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists profiles_artist_idx on profiles (artist_id);

-- Bazele create înainte de rolul de manager: lărgim regula rolului.
alter table profiles drop constraint if exists profiles_role_check;
alter table profiles add constraint profiles_role_check check (role in ('admin', 'manager', 'artist'));

create table if not exists admin_emails (
  email text primary key
);

-- ───────────── Managerii ─────────────
-- Un manager coordonează mai mulți artiști; un artist are cel mult un manager (manager_artists.artist_id e unic).
-- Label-ul îi vede ca niște carduri în /label/acces: trage un artist pe card ca să i-l dea, „Manager nou” adaugă unul,
-- „Cod de acces” îi face contul (MGR-{SLUG}-XXXX-XXXX-XXXX). Managerul intră cu codul și vede doar artiștii lui.
create table if not exists managers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  focus text,                                   -- „rostul” lui la label, de ex. „Pop internațional”
  photo_url text,
  demo boolean not null default false,          -- managerii fictivi, pentru demo
  created_at timestamptz not null default now()
);

create table if not exists manager_artists (
  manager_id uuid not null references managers(id) on delete cascade,
  artist_id uuid not null references artists(id) on delete cascade unique,
  created_at timestamptz not null default now(),
  primary key (manager_id, artist_id)
);

alter table profiles add column if not exists manager_id uuid references managers(id) on delete set null;
create index if not exists profiles_manager_idx on profiles (manager_id);

-- Toți îi pot citi (nu au date personale: sunt fictivi sau adăugați de label); scrie doar serverul (cheia de serviciu).
alter table managers enable row level security;
alter table manager_artists enable row level security;
drop policy if exists "managers_read" on managers;
create policy "managers_read" on managers for select to anon, authenticated using (true);
drop policy if exists "manager_artists_read" on manager_artists;
create policy "manager_artists_read" on manager_artists for select to anon, authenticated using (true);
grant select on managers, manager_artists to anon, authenticated;
grant all on managers, manager_artists to service_role;

-- Managerii fictivi (nume inventate, marcați demo), cu ID-uri fixe, ca să-i găsească și web/lib/managers.ts.
-- Codurile lor NU stau aici: le generează label-ul din aplicație („Cod de acces”).
insert into managers (id, slug, name, focus, demo) values
  ('00000000-0000-0000-0000-0000000000e1', 'ioana-stan', 'Ioana Stan', 'Pop internațional', true),
  ('00000000-0000-0000-0000-0000000000e2', 'radu-neagu', 'Radu Neagu', 'Dance & DJ', true),
  ('00000000-0000-0000-0000-0000000000e3', 'bianca-toma', 'Bianca Toma', 'Pop românesc', true),
  ('00000000-0000-0000-0000-0000000000e4', 'victor-dobre', 'Victor Dobre', 'Urban & hip-hop', true),
  ('00000000-0000-0000-0000-0000000000e5', 'daria-ene', 'Daria Ene', 'Trupe & live', true),
  ('00000000-0000-0000-0000-0000000000e6', 'matei-lupu', 'Matei Lupu', 'Artiști noi', true)
on conflict (id) do nothing;

-- Artiștii lor (doar cei care există în roster; un artist deja dat altui manager rămâne unde e).
insert into manager_artists (manager_id, artist_id)
select m.id::uuid, a.id
from (values
  ('00000000-0000-0000-0000-0000000000e1', array['inna', 'antonia', 'alina-eremia', 'irina-rimes', 'nicole-cherry', 'eva-timush']),
  ('00000000-0000-0000-0000-0000000000e2', array['dj-project', 'holy-molly', 'minelli', 'yuka', 'iraida']),
  ('00000000-0000-0000-0000-0000000000e3', array['andrei-banuta', 'ami', 'adi', 'andrei-ursu', 'stefania', 'bianca-dragomir']),
  ('00000000-0000-0000-0000-0000000000e4', array['killa-fonic', 'majii', 'em44', 'spania-99', 'sickotoy', 'gran-error']),
  ('00000000-0000-0000-0000-0000000000e5', array['carlas-dreams', 'the-motans', 'noua-unspe', 'vescan', 'erika-isac']),
  ('00000000-0000-0000-0000-0000000000e6', array['dayana', 'randi', 'rares', 'zodier', 'florianrus', 'cezar-guna', 'bastien', 'domino'])
) as m(id, slugs)
join artists a on a.slug = any (m.slugs)
on conflict do nothing;

-- Fiecare cont nou primește un profil: admin (label) dacă adresa e în admin_emails, altfel manager sau artist,
-- legat de artistul ales de label. Rolul și artistul vin din app_metadata, pe care îl scrie doar serverul
-- (cheia de serviciu, web/app/api/admin/accounts), nu din user_metadata, pe care îl poate schimba oricine.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, role, artist_id, manager_id)
  values (
    new.id,
    lower(new.email),
    case
      when exists (select 1 from public.admin_emails a where lower(trim(a.email)) = lower(new.email)) then 'admin'
      when new.raw_app_meta_data ->> 'role' = 'manager' then 'manager'
      else 'artist'
    end,
    nullif(new.raw_app_meta_data ->> 'artist_id', '')::uuid,
    nullif(new.raw_app_meta_data ->> 'manager_id', '')::uuid
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Fiecare își citește profilul, label-ul le citește pe toate. Scrierile trec doar prin trigger și prin API (cheia de serviciu).
alter table profiles enable row level security;
alter table admin_emails enable row level security;
drop policy if exists "profiles_read" on profiles;
create policy "profiles_read" on profiles for select to authenticated using (id = auth.uid() or public.is_admin());
revoke all on profiles from anon;
revoke all on admin_emails from anon, authenticated;
grant select on profiles to authenticated;
grant all on profiles, admin_emails to service_role;

-- Conturile create înainte de trigger primesc și ele profil.
insert into public.profiles (id, email, role)
select u.id, lower(u.email), 'artist' from auth.users u
on conflict (id) do nothing;

-- Adminii: pune adresele voastre în SQL Editor, NU în repo (e public).
--   insert into admin_emails (email) values ('adresa@gmail.com') on conflict do nothing;
-- Apoi, pentru conturile deja create:
update profiles set role = 'admin' where email in (select lower(trim(email)) from admin_emails);

notify pgrst, 'reload schema';
