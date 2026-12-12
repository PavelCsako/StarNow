-- StarNow · campania demo devine „Flashbacks” (INNA) și dispare „Neon pe asfalt”.
-- Rulează O SINGURĂ DATĂ, în Supabase → SQL Editor, pe baza de date pe care o folosește aplicația de pe Vercel.
--
-- Ce face:
--   1. Șterge tot ce ținea de campania fictivă „Neon pe asfalt”: clipurile, scenele, snippeturile, joburile,
--      drop-urile (cu livrările lor), postările programate și linkurile trimise de fani.
--   2. Campania cu ID-ul fix al demo-ului (…c1), de care sunt legate aplicația fan page-urilor, drop-ul și dashboard-ul,
--      se numește de acum „Flashbacks”. Dacă există deja o campanie de test „Flashbacks…” a INNA, îi preia data lansării,
--      versurile, platformele și snippeturile marcate.
--   3. Șterge celelalte campanii ale INNA (de ex. „Flashbacks — test INNA”), ca să rămână una singură.
-- Rămân: INNA, fan page-urile, ferestrele de postare și statisticile fictive ale dashboard-ului.
-- Fișierele din Storage nu se șterg. După script, încarcă din nou piesa și clipul în Artist → 1 · Piesa și filmările.

begin;

-- 1. Conținutul „Neon pe asfalt”
delete from scheduled_posts where campaign_id = '00000000-0000-0000-0000-0000000000c1';
delete from uploads where campaign_id = '00000000-0000-0000-0000-0000000000c1';
delete from drops where campaign_id = '00000000-0000-0000-0000-0000000000c1';  -- livrările se șterg în cascadă
delete from jobs where campaign_id = '00000000-0000-0000-0000-0000000000c1';
delete from clips where campaign_id = '00000000-0000-0000-0000-0000000000c1';  -- statisticile rămân, fără legătura la clip
delete from scenes where campaign_id = '00000000-0000-0000-0000-0000000000c1';
delete from snippets where campaign_id = '00000000-0000-0000-0000-0000000000c1';

-- 2. Campania demo devine „Flashbacks”
update campaigns
set song_title = 'Flashbacks', song_path = null, lyrics = null
where id = '00000000-0000-0000-0000-0000000000c1';

-- Ce ați completat deja în campania de test „Flashbacks…” trece pe campania demo.
with t as (
  select * from campaigns
  where artist_id in (select id from artists where slug = 'inna' or name ilike 'inna')
    and id <> '00000000-0000-0000-0000-0000000000c1'
    and song_title ilike '%flashbacks%'
  order by created_at desc
  limit 1
)
update campaigns c
set lyrics = t.lyrics,
    release_date = t.release_date,
    days_before = t.days_before,
    days_after = t.days_after,
    platforms = t.platforms
from t
where c.id = '00000000-0000-0000-0000-0000000000c1';

update snippets
set campaign_id = '00000000-0000-0000-0000-0000000000c1'
where campaign_id = (
  select id from campaigns
  where artist_id in (select id from artists where slug = 'inna' or name ilike 'inna')
    and id <> '00000000-0000-0000-0000-0000000000c1'
    and song_title ilike '%flashbacks%'
  order by created_at desc
  limit 1
);

-- 3. Rămâne o singură campanie a INNA, iar „Neon pe asfalt” nu mai există nicăieri
delete from campaigns
where id <> '00000000-0000-0000-0000-0000000000c1'
  and (artist_id in (select id from artists where slug = 'inna' or name ilike 'inna')
       or song_title ilike '%neon pe asfalt%');

commit;

-- Verificare: ar trebui să vezi o singură campanie, „Flashbacks”, și 0 clipuri și 0 drop-uri.
select
  (select string_agg(song_title, ', ') from campaigns
     where artist_id in (select id from artists where slug = 'inna' or name ilike 'inna')) as campanii_inna,
  (select count(*) from campaigns where song_title ilike '%neon pe asfalt%') as neon_ramas,
  (select count(*) from clips where campaign_id = '00000000-0000-0000-0000-0000000000c1') as clipuri,
  (select count(*) from drops where campaign_id = '00000000-0000-0000-0000-0000000000c1') as drop_uri,
  (select count(*) from snippets where campaign_id = '00000000-0000-0000-0000-0000000000c1') as snippeturi;
