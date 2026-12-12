-- StarNow · conturile (admin și artiști) și roster-ul Global Records
-- Rulează în Supabase → SQL Editor, după schema.sql. Se poate rula din nou fără erori.
--
-- Cum funcționează:
--   - adminii sunt predefiniți: adresele lor stau în admin_emails, iar contul primește rolul admin la creare
--   - adminul alege un artist din roster, îi pune email și parolă, iar contul se leagă de artist (profiles.artist_id)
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
  role text not null default 'artist' check (role in ('admin', 'artist')),
  artist_id uuid references artists(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists profiles_artist_idx on profiles (artist_id);

create table if not exists admin_emails (
  email text primary key
);

-- Fiecare cont nou primește un profil: admin dacă adresa e în admin_emails, altfel artist,
-- legat de artistul ales de admin (user_metadata.artist_id).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, role, artist_id)
  values (
    new.id,
    lower(new.email),
    case when exists (select 1 from public.admin_emails a where lower(trim(a.email)) = lower(new.email)) then 'admin' else 'artist' end,
    nullif(new.raw_user_meta_data ->> 'artist_id', '')::uuid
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

-- Fiecare își citește profilul, adminii le citesc pe toate. Scrierile trec doar prin trigger și prin API (cheia de serviciu).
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
