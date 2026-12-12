-- StarNow · date pentru demo: artista INNA (Global Records), cu o campanie, fan page-uri și statistici fictive.
-- Rulează după schema.sql, în Supabase → SQL Editor. Se poate rula din nou: șterge întâi tot ce ține de artista demo.
-- Fan page-urile, cifrele și textele campaniei sunt inventate (regulament, Art. 9.5); numele și poza artistei vin de pe globalrecords.com.
--
-- ID-uri fixe (le folosește și web/lib/demo.ts):
--   artist   00000000-0000-0000-0000-0000000000a1
--   campanie 00000000-0000-0000-0000-0000000000c1  („Flashbacks”, singura campanie a INNA în demo)
--   drop     00000000-0000-0000-0000-0000000000d1
-- Data lansării e mereu peste 5 zile de la rularea seed-ului.

select setseed(0.42);  -- aceleași „valori aleatorii” la fiecare rulare

delete from artists where id = '00000000-0000-0000-0000-0000000000a1';  -- șterge în cascadă tot ce ține de INNA

-- ───────────── Artist și campanie ─────────────
-- Rândul INNA din roster (sincronizarea de pe globalrecords.com) se unește cu ID-ul fix al demo-ului.
delete from artists where slug = 'inna' and id <> '00000000-0000-0000-0000-0000000000a1';
insert into artists (id, name, manager_name, connected_accounts, slug, image_url, profile_url, label, synced_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'INNA', 'Manager (fictiv)',
   '{"tiktok": "@inna", "instagram": "@inna"}', 'inna',
   'https://globalrecords.com/wp-content/uploads/2023/08/Via0006-scaled.jpg',
   'https://globalrecords.com/our-artists/inna/', 'Global Records', now());

insert into campaigns (id, artist_id, song_title, song_path, lyrics, release_date, days_before, days_after) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1',
   'Flashbacks', 'piesa.mp3',
   null,  -- versurile le puneți din aplicație (Artist → 1 · Piesa și filmările)
   current_date + 5, 10, 10);

insert into snippets (campaign_id, type, start_s, end_s, label) values
  ('00000000-0000-0000-0000-0000000000c1', 'verse', 15.0, 30.0, 'Strofa 1'),
  ('00000000-0000-0000-0000-0000000000c1', 'chorus', 45.0, 60.0, 'Refren'),
  ('00000000-0000-0000-0000-0000000000c1', 'hook', 62.0, 70.0, 'Hook: gestul'),
  ('00000000-0000-0000-0000-0000000000c1', 'drop', 120.0, 128.0, 'Drop');

-- ───────────── Scene (până le înlocuiește worker-ul cu cele reale) ─────────────
insert into scenes (campaign_id, source_file, start_s, end_s, type, energy, description, song_offset_s, destination)
select '00000000-0000-0000-0000-0000000000c1', v.*
from (values
  ('inna_take_01.mp4', 4.0, 11.5, 'dance', 5, 'INNA dansează pe refren, cadru larg, lumini colorate', 45.0, 'artist'),
  ('inna_take_01.mp4', 11.5, 19.0, 'closeup', 4, 'Close-up pe refren, privire în cameră', 52.5, 'artist'),
  ('inna_take_02.mp4', 2.0, 9.0, 'closeup', 3, 'Strofa lentă, lumină caldă', 15.0, 'artist'),
  ('inna_take_02.mp4', 9.0, 16.5, 'other', 3, 'Cadru mediu, INNA cântă pe hook', 62.0, 'kit'),
  ('inna_take_03.mp4', 0.0, 6.0, 'dance', 5, 'Gestul de pe hook, ușor de copiat', 62.0, 'artist'),
  ('inna_take_03.mp4', 6.0, 14.0, 'dance', 4, 'Drop-ul, mișcare rapidă', 120.0, 'kit'),
  ('inna_take_04.mp4', 3.0, 10.0, 'closeup', 4, 'Refren, close-up din profil', 47.0, 'kit'),
  ('inna_take_04.mp4', 10.0, 18.0, 'other', 3, 'Cadru larg, finalul piesei', 150.0, 'kit'),
  ('inna_bts_01.mp4', 0.0, 22.0, 'bts', 2, 'Pregătiri: machiaj, lumini, glume între duble', null, 'kit'),
  ('inna_bts_01.mp4', 22.0, 35.0, 'bts', 3, 'INNA povestește de unde a pornit piesa', null, 'kit'),
  ('inna_bts_02.mp4', 0.0, 9.0, 'blooper', 3, 'Uită versul și izbucnește în râs', null, 'kit'),
  ('inna_bts_02.mp4', 9.0, 15.0, 'blooper', 2, 'Lumina cade în mijlocul dublei', null, 'kit'),
  ('inna_broll_01.mp4', 0.0, 5.0, 'other', 2, 'Detalii: microfon, mâini, lumini', null, 'kit'),
  ('inna_broll_01.mp4', 5.0, 10.0, 'other', 2, 'Orașul noaptea, prin geam', null, 'kit')
) as v(source_file, start_s, end_s, type, energy, description, song_offset_s, destination);

-- ───────────── Clipuri (fără fișiere încă: file_song / file_nosong le pune worker-ul) ─────────────
-- day_offset e față de azi; lansarea e la +5.
insert into clips (campaign_id, kind, phase, duration_s, caption, hashtags, hooks, status, potential_score, scheduled_at)
select '00000000-0000-0000-0000-0000000000c1', v.kind, v.phase, v.duration_s, v.caption, v.hashtags, v.hooks,
       v.status, v.potential_score, (current_date + v.day_offset) + v.at_time
from (values
  ('teaser', 'before', 12.0, 'Ceva vine vineri. 🌃',
   array['#INNA', '#Flashbacks', '#muzicanoua'],
   array['Iese vineri…', 'N-ai mai auzit piesa asta', 'Ascultă până la refren'], 'scheduled', 86, 0, time '19:00'),
  ('bts', 'before', 28.0, 'Cum s-a filmat „Flashbacks” 🎬',
   array['#INNA', '#behindthescenes', '#Flashbacks'],
   array['3 dimineața la filmare', 'Ce nu vezi în videoclip', 'Ziua de filmare, pe scurt'], 'scheduled', 78, 1, time '20:00'),
  ('countdown', 'before', 9.0, '3 zile. 🌙',
   array['#INNA', '#Flashbacks'],
   array['3 zile până la lansare', 'Pregătește căștile', 'Vineri, la 20:00'], 'scheduled', 81, 2, time '19:00'),
  ('pov', 'before', 18.0, 'POV: îți scrie la 3 noaptea',
   array['#INNA', '#Flashbacks', '#pov'],
   array['POV: îți scrie la 3 noaptea', 'Versul ăsta e despre tine', 'Cine mai e treaz?'], 'approved', 74, 3, time '21:00'),
  ('lipsync', 'release', 16.0, '„Flashbacks” a ieșit. Link în bio. 💚',
   array['#INNA', '#Flashbacks', '#muzicanoua'],
   array['A ieșit!', 'Refrenul ăsta nu-ți mai iese din cap', 'Pune-l pe repeat'], 'scheduled', 92, 5, time '12:00'),
  ('challenge', 'release', 14.0, 'Arată-ne gestul tău pe hook 👇',
   array['#INNA', '#FlashbacksChallenge', '#Flashbacks'],
   array['Învață gestul în 5 secunde', 'Fă-l cu prietenii', 'Îl faci mai bine ca INNA?'], 'scheduled', 88, 5, time '18:00'),
  ('bts', 'release', 24.0, 'Noaptea lansării, din culise',
   array['#INNA', '#behindthescenes'],
   array['Cu o oră înainte de lansare', 'Așa arată emoțiile', 'Noi, la 19:59'], 'draft', 70, 5, time '22:00'),
  ('blooper', 'after', 11.0, 'Când uiți versul la a 12-a dublă 😂',
   array['#INNA', '#bloopers', '#Flashbacks'],
   array['A 12-a dublă', 'Nimeni nu e perfect', 'Asta n-a intrat în videoclip'], 'draft', 79, 7, time '19:00'),
  ('split', 'after', 20.0, 'Filmare vs. videoclip final',
   array['#INNA', '#Flashbacks'],
   array['Stânga: filmarea. Dreapta: videoclipul', 'Ce face lumina', 'Ghicește dubla'], 'draft', 72, 9, time '19:00'),
  ('karaoke', 'after', 22.0, 'Versul pe care l-ați cerut cel mai des',
   array['#INNA', '#Flashbacks', '#versuri'],
   array['Cântă cu noi', 'Versul vostru preferat', 'Știi continuarea?'], 'draft', 68, null, null)
) as v(kind, phase, duration_s, caption, hashtags, hooks, status, potential_score, day_offset, at_time);

-- ───────────── Ferestrele de postare pentru fani ─────────────
-- La miezul nopții în România, nu în UTC (altfel snippetul s-ar deschide abia la 02:00).
insert into posting_windows (campaign_id, starts_at, ends_at, allowed, note) values
  ('00000000-0000-0000-0000-0000000000c1', ((current_date - 2)::timestamp at time zone 'Europe/Bucharest'), ((current_date + 16)::timestamp at time zone 'Europe/Bucharest'),
   array['kit'], 'Behind the scenes și scenele nefolosite: de acum'),
  ('00000000-0000-0000-0000-0000000000c1', ((current_date + 5)::timestamp at time zone 'Europe/Bucharest'), ((current_date + 16)::timestamp at time zone 'Europe/Bucharest'),
   array['kit', 'snippet'], 'Snippetul piesei: din ziua lansării');

-- ───────────── Fan page-uri ─────────────
-- Capcanele pentru demo (Fan Radar, plan/tehnic.md):
insert into fan_pages (artist_id, handle, platform, followers, first_post_at, posts_last_30d, engagement_rate,
                       posts_about_artist_pct, official_sound_uses, flags, is_official, source, status) values
  ('00000000-0000-0000-0000-0000000000a1', 'inna', 'tiktok', 182000, current_date - 1400, 24, 0.0610, 1.000, 30,
   array['official'], true, 'discovery', 'discovered'),
  ('00000000-0000-0000-0000-0000000000a1', 'muzica.zilei.ro', 'instagram', 96000, current_date - 2100, 60, 0.0180, 0.080, 1,
   array['news'], false, 'discovery', 'discovered'),
  ('00000000-0000-0000-0000-0000000000a1', 'inna.fans.2021', 'tiktok', 8700, current_date - 1800, 0, 0.0120, 0.900, 3,
   array['inactive'], false, 'discovery', 'discovered'),
  ('00000000-0000-0000-0000-0000000000a1', 'innaa.newpage', 'instagram', 1300, current_date - 20, 14, 0.0700, 1.000, 2,
   array['new'], false, 'application', 'pending'),
  ('00000000-0000-0000-0000-0000000000a1', 'inna.mica', 'tiktok', 640, current_date - 400, 9, 0.0900, 0.950, 4,
   array['below_threshold'], false, 'application', 'pending'),
  ('00000000-0000-0000-0000-0000000000a1', 'inna.mega.fan', 'instagram', 95000, current_date - 300, 30, 0.0020, 0.850, 1,
   array['low_engagement'], false, 'discovery', 'discovered');

-- O „rețea gestionată”: 6 conturi de agenție, cu descrieri identice postate la câteva minute distanță.
insert into fan_pages (artist_id, handle, platform, followers, first_post_at, posts_last_30d, engagement_rate,
                       posts_about_artist_pct, official_sound_uses, flags, source, status)
select '00000000-0000-0000-0000-0000000000a1', 'inna.vibes.' || lpad(i::text, 2, '0'), 'tiktok', 24000 + i * 900,
       current_date - 150, 40, 0.0040, 0.700, 0, array['managed_network'], 'discovery', 'discovered'
from generate_series(1, 6) as i;

-- 35 de fan page-uri obișnuite, cu valori variate.
insert into fan_pages (artist_id, handle, platform, followers, first_post_at, posts_last_30d, engagement_rate,
                       posts_about_artist_pct, official_sound_uses, source, status)
select '00000000-0000-0000-0000-0000000000a1',
       (array['inna', 'innaa', 'inna.ro', 'team.inna', 'inna.fan', 'innafp', 'inna.edits', 'inna.daily', 'inna.updates', 'iubim.inna'])[1 + i % 10]
         || (array['', '_', '.', '__'])[1 + i % 4] || i,
       (array['tiktok', 'instagram', 'tiktok', 'instagram', 'facebook', 'tiktok'])[1 + i % 6],
       (1000 + floor(random() * 60000))::int,
       current_date - (120 + floor(random() * 900))::int,
       (2 + floor(random() * 20))::int,
       round((0.02 + random() * 0.09)::numeric, 4),
       round((0.55 + random() * 0.45)::numeric, 3),
       floor(random() * 12)::int,
       (array['discovery', 'discovery', 'invitation', 'application'])[1 + i % 4],
       (array['discovered', 'discovered', 'pending', 'approved', 'approved', 'rejected'])[1 + i % 6]
from generate_series(1, 35) as i;

-- Scorul de încredere: aceleași ponderi ca în plan/tehnic.md → Fan Radar.
update fan_pages set
  trust_score = case when is_official then 0 else round(100 * least(1,
        0.30 * coalesce(posts_about_artist_pct, 0)
      + 0.15 * least(official_sound_uses / 5.0, 1)
      + 0.15 * least(posts_last_30d / 8.0, 1)
      + 0.15 * least(coalesce(engagement_rate, 0) / 0.05, 1)
      + 0.15 * least(log(greatest(followers, 1)::numeric) / 6.0, 1)
      + 0.10 * least(coalesce(current_date - first_post_at, 0) / 180.0, 1)
    ))::int end,
  reasons = array[
    round(coalesce(posts_about_artist_pct, 0) * 100)::int || '% din postări despre INNA',
    official_sound_uses || ' clipuri cu sunetul oficial',
    posts_last_30d || ' postări în ultimele 30 de zile'
  ]
where artist_id = '00000000-0000-0000-0000-0000000000a1';

update fan_pages set reasons = array['Contul oficial al artistului: exclus din program']
  where is_official and artist_id = '00000000-0000-0000-0000-0000000000a1';
update fan_pages set reasons = reasons || array['Pagină de știri muzicale, nu de fani']
  where 'news' = any(flags);
update fan_pages set reasons = reasons || array['Inactivă: nicio postare în ultimele 30 de zile']
  where 'inactive' = any(flags);
update fan_pages set reasons = reasons || array['Pagină nouă: are sub 3 luni']
  where 'new' = any(flags);
update fan_pages set reasons = reasons || array['Sub pragul de 1.000 de urmăritori']
  where followers < 1000 and artist_id = '00000000-0000-0000-0000-0000000000a1';
update fan_pages set reasons = reasons || array['⚠️ Engagement suspect de mic pentru câți urmăritori are'],
                     trust_score = least(trust_score, 35)
  where 'low_engagement' = any(flags);
update fan_pages set reasons = reasons || array['⚠️ Rețea gestionată: descrieri identice cu alte 5 conturi, postate la câteva minute distanță'],
                     trust_score = least(trust_score, 20)
  where 'managed_network' = any(flags);

-- Paginile din „Respinse”: statistici slabe și motivul respingerii (linia „Respinsă: …” apare pe card).
update fan_pages f set
  trust_score = v.trust_score, flags = v.flags, engagement_rate = v.engagement_rate,
  posts_about_artist_pct = v.about_pct, posts_last_30d = v.posts, official_sound_uses = v.sounds,
  reasons = array[v.reason]
from (values
  ('inna.daily_17', 18, array['managed_network'], 0.0041, 0.12, 6, 0,
   'Respinsă: pare parte dintr-o rețea gestionată, cu aceleași descrieri ca alte conturi. Doar 12% din postări sunt despre INNA.'),
  ('innaa__11', 14, array['inactive', 'low_engagement'], 0.0032, 0.08, 0, 0,
   'Respinsă: pagină inactivă, nicio postare în ultimele 30 de zile, iar puținele reacții nu se potrivesc cu numărul de urmăritori.'),
  ('innafp__35', 23, array['low_engagement'], 0.0024, 0.15, 3, 0,
   'Respinsă: engagement foarte mic pentru câți urmăritori are (0,2%) și doar 15% din postări despre INNA.'),
  ('innafp_5', 31, array['managed_network', 'low_engagement'], 0.0058, 0.19, 5, 1,
   'Respinsă: urmăritori mulți, dar aproape fără reacții, și postări copiate în același timp pe mai multe conturi.'),
  ('iubim.inna_29', 27, array['low_engagement'], 0.0047, 0.11, 4, 0,
   'Respinsă: reacții puține (0,5%) și doar 11% din postări despre INNA, deși numele paginii spune că e de fani.'),
  ('team.inna__23', 12, array['managed_network', 'inactive'], 0.0036, 0.05, 1, 0,
   'Respinsă: cont dintr-o rețea gestionată, aproape inactiv (o singură postare în 30 de zile).')
) as v(handle, trust_score, flags, engagement_rate, about_pct, posts, sounds, reason)
where f.artist_id = '00000000-0000-0000-0000-0000000000a1' and f.status = 'rejected' and f.handle = v.handle;

update fan_pages set initial_status = status
  where artist_id = '00000000-0000-0000-0000-0000000000a1';

-- ───────────── Un drop trimis deja (istoric) ─────────────
insert into drops (id, campaign_id, title, description, files, embargo_until, expires_at) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1',
   'Behind the scenes · partea 1', 'Pregătirile, glumele dintre duble și două scene nefolosite',
   '["kits/demo/bts_01.mp4", "kits/demo/bts_02.mp4", "kits/demo/scena_neon.mp4"]'::jsonb,
   now() - interval '1 day', now() + interval '2 days');

insert into drop_deliveries (drop_id, fan_page_id, files, delivered_at)
select '00000000-0000-0000-0000-0000000000d1', f.id,
       jsonb_build_array('kits/00000000-0000-0000-0000-0000000000d1/' || f.id || '/bts_01.mp4'),
       now() - interval '1 day'
from fan_pages f
where f.artist_id = '00000000-0000-0000-0000-0000000000a1' and f.status = 'approved';

-- ───────────── Calendarul ─────────────
insert into scheduled_posts (campaign_id, account_type, clip_id, platform, scheduled_at, status)
select c.campaign_id, 'official', c.id, p.platform, c.scheduled_at,
       case when c.scheduled_at < now() then 'published' else 'scheduled' end
from clips c
cross join (values ('tiktok'), ('instagram')) as p(platform)
where c.campaign_id = '00000000-0000-0000-0000-0000000000c1' and c.scheduled_at is not null;

insert into scheduled_posts (campaign_id, account_type, fan_page_id, platform, scheduled_at, status)
select '00000000-0000-0000-0000-0000000000c1', 'fan_page', f.id, f.platform,
       (current_date + (1 + floor(random() * 10))::int) + time '18:00', 'scheduled'
from fan_pages f
where f.artist_id = '00000000-0000-0000-0000-0000000000a1' and f.status = 'approved';

-- ───────────── Statistici pentru dashboard (ultimele 10 zile) ─────────────
-- Cont oficial: un rând pe zi și pe platformă.
insert into stats (campaign_id, account_type, platform, views, likes, comments, shares, sound_uses, captured_at)
select '00000000-0000-0000-0000-0000000000c1', 'official', s.platform,
       s.v, (s.v * 0.08)::int, (s.v * 0.012)::int, (s.v * 0.02)::int, (s.v * 0.003)::int,
       now() - make_interval(days => 11 - s.d)
from (
  select d, p.platform, (6000 + d * 2200 + floor(random() * 5000))::int as v
  from generate_series(1, 10) as d
  cross join (values ('tiktok'), ('instagram')) as p(platform)
) as s;

-- Fan page-uri aprobate: câte 3 postări fiecare.
insert into stats (campaign_id, account_type, fan_page_id, platform, views, likes, comments, shares, sound_uses, captured_at)
select '00000000-0000-0000-0000-0000000000c1', 'fan_page', s.id, s.platform,
       s.v, (s.v * 0.09)::int, (s.v * 0.015)::int, (s.v * 0.025)::int, (s.v * 0.004)::int,
       now() - make_interval(days => s.k * 3, hours => s.v % 20)
from (
  select f.id, f.platform, k, (1200 + floor(random() * 14000))::int as v
  from fan_pages f
  cross join generate_series(1, 3) as k
  where f.artist_id = '00000000-0000-0000-0000-0000000000a1' and f.status = 'approved'
) as s;

-- Legăm statisticile oficiale de clipurile campaniei, ca dashboard-ul să aibă „Top clipuri”.
-- Același bloc e și în supabase/demo_link_stats.sql (se rulează din nou după fiecare randare).
with c as (
  select id, row_number() over (order by potential_score desc nulls last, created_at, id) - 1 as rn, count(*) over () as n
  from clips where campaign_id = '00000000-0000-0000-0000-0000000000c1'
),
s as (
  select id, row_number() over (order by captured_at, platform, id) - 1 as rn
  from stats where campaign_id = '00000000-0000-0000-0000-0000000000c1' and account_type = 'official'
)
update stats set clip_id = c.id
from s join c on c.rn = s.rn % c.n
where stats.id = s.id;

-- Verificare rapidă: ar trebui să vezi 47 de fan page-uri și 10 clipuri.
select
  (select count(*) from fan_pages where artist_id = '00000000-0000-0000-0000-0000000000a1') as fan_pages,
  (select count(*) from fan_pages where artist_id = '00000000-0000-0000-0000-0000000000a1' and status = 'approved') as aprobate,
  (select count(*) from clips where campaign_id = '00000000-0000-0000-0000-0000000000c1') as clipuri,
  (select count(*) from stats where campaign_id = '00000000-0000-0000-0000-0000000000c1') as statistici;
