-- StarNow · campania demo devine „Flashbacks” (INNA), cu tot ce avea, și „Neon pe asfalt” dispare de tot.
-- Rulează O SINGURĂ DATĂ, în Supabase → SQL Editor, pe baza de date pe care o folosește aplicația de pe Vercel.
--
-- Ce face:
--   1. Campania cu ID-ul fix al demo-ului (…c1), de care țin aplicația fan page-urilor, drop-ul și dashboard-ul,
--      se numește de acum „Flashbacks”. Își PĂSTREAZĂ clipurile, scenele, snippeturile, calendarul, drop-urile
--      și statisticile; din texte (caption-uri, hashtag-uri, hook-uri, descrieri, versuri) dispare „Neon pe asfalt”.
--   2. Ce era în campania de test „Flashbacks…” (clipuri, scene, joburi, drop-uri, linkuri, postări, statistici)
--      trece tot în campania „Flashbacks”, la fel și versurile, dacă le-ați pus acolo.
--   3. Șterge celelalte campanii ale INNA (dublura „Flashbacks — test INNA”) și orice campanie „Neon pe asfalt”.
-- Fișierele din Storage nu se mută și nu se șterg.

begin;

-- 1. Campania demo devine „Flashbacks”. Versurile fictive (cu „Neon pe asfalt”) dispar.
update campaigns
set song_title = 'Flashbacks', lyrics = null
where id = '00000000-0000-0000-0000-0000000000c1';

-- Textele clipurilor, fără „Neon pe asfalt”: în caption-uri și hook-uri devine „Flashbacks”,
-- #NeonPeAsfalt devine #Flashbacks, #NeonChallenge devine #FlashbacksChallenge (ordinea hashtag-urilor rămâne).
update clips
set caption = regexp_replace(regexp_replace(caption, '#neon ?pe ?asfalt', '#Flashbacks', 'gi'), 'neon pe asfalt', 'Flashbacks', 'gi'),
    hooks = array(
      select regexp_replace(h, 'neon pe asfalt', 'Flashbacks', 'gi')
      from unnest(hooks) with ordinality as x(h, n) order by n
    ),
    hashtags = array(
      select regexp_replace(regexp_replace(h, '^#neonpeasfalt$', '#Flashbacks', 'i'), '^#neon', '#Flashbacks', 'i')
      from unnest(hashtags) with ordinality as x(h, n) order by n
    )
where campaign_id = '00000000-0000-0000-0000-0000000000c1';

update scenes
set description = regexp_replace(
      regexp_replace(regexp_replace(description, 'neon pe asfalt', 'Flashbacks', 'gi'), 'lumini neon', 'lumini colorate', 'gi'),
      '\mneon\M', 'lumini', 'gi')
where campaign_id = '00000000-0000-0000-0000-0000000000c1' and description ~* 'neon';

update drops
set title = regexp_replace(title, 'neon pe asfalt', 'Flashbacks', 'gi'),
    description = regexp_replace(description, 'neon pe asfalt', 'Flashbacks', 'gi')
where campaign_id = '00000000-0000-0000-0000-0000000000c1';

update uploads
set hashtag = regexp_replace(hashtag, '^#?neon ?pe ?asfalt$', '#Flashbacks', 'i')
where campaign_id = '00000000-0000-0000-0000-0000000000c1' and hashtag ~* 'neon';

-- 2. Tot ce are campania de test „Flashbacks…” trece în campania „Flashbacks”.
create temporary table flashbacks_test on commit drop as
select id, lyrics from campaigns
where id <> '00000000-0000-0000-0000-0000000000c1'
  and artist_id in (select id from artists where slug = 'inna' or name ilike 'inna')
  and song_title ilike '%flashbacks%';

update campaigns c
set lyrics = (select t.lyrics from flashbacks_test t where t.lyrics is not null limit 1)
where c.id = '00000000-0000-0000-0000-0000000000c1'
  and exists (select 1 from flashbacks_test t where t.lyrics is not null);

update clips set campaign_id = '00000000-0000-0000-0000-0000000000c1' where campaign_id in (select id from flashbacks_test);
update scenes set campaign_id = '00000000-0000-0000-0000-0000000000c1' where campaign_id in (select id from flashbacks_test);
update jobs set campaign_id = '00000000-0000-0000-0000-0000000000c1' where campaign_id in (select id from flashbacks_test);
update drops set campaign_id = '00000000-0000-0000-0000-0000000000c1' where campaign_id in (select id from flashbacks_test);
update uploads set campaign_id = '00000000-0000-0000-0000-0000000000c1' where campaign_id in (select id from flashbacks_test);
update scheduled_posts set campaign_id = '00000000-0000-0000-0000-0000000000c1' where campaign_id in (select id from flashbacks_test);
update stats set campaign_id = '00000000-0000-0000-0000-0000000000c1' where campaign_id in (select id from flashbacks_test);

-- 3. Rămâne o singură campanie a INNA, iar „Neon pe asfalt” nu mai există nicăieri.
delete from campaigns
where id <> '00000000-0000-0000-0000-0000000000c1'
  and (artist_id in (select id from artists where slug = 'inna' or name ilike 'inna')
       or song_title ilike '%neon pe asfalt%');

commit;

-- Verificare: o singură campanie a INNA („Flashbacks”), neon_ramas = 0, și clipurile sunt tot acolo.
select
  (select string_agg(song_title, ', ') from campaigns
     where artist_id in (select id from artists where slug = 'inna' or name ilike 'inna')) as campanii_inna,
  (select count(*) from campaigns where song_title ilike '%neon%') as neon_ramas,
  (select count(*) from clips where campaign_id = '00000000-0000-0000-0000-0000000000c1') as clipuri,
  (select count(*) from clips
     where campaign_id = '00000000-0000-0000-0000-0000000000c1'
       and (caption ilike '%neon%' or array_to_string(hashtags, ' ') ilike '%neon%' or array_to_string(hooks, ' ') ilike '%neon%')) as clipuri_cu_neon,
  (select count(*) from scheduled_posts where campaign_id = '00000000-0000-0000-0000-0000000000c1') as postari_in_calendar;
