-- StarNow · resetarea demo-ului. Rulează înainte de fiecare repetiție și înainte de demo.
-- Șterge ce s-a creat în timpul demo-ului: aplicările din QR, drop-urile noi, upload-urile
-- și statisticile inserate live. Fan page-urile din seed revin la statusul inițial.
-- Campania, scenele și clipurile procesate de worker rămân neatinse.

-- Aplicările noi (din QR) n-au initial_status. Ștergerea lor șterge în cascadă și livrările lor.
delete from fan_pages
where artist_id = '00000000-0000-0000-0000-0000000000a1' and initial_status is null;

update fan_pages set status = initial_status
where artist_id = '00000000-0000-0000-0000-0000000000a1' and initial_status is not null;

-- Drop-urile trimise în timpul demo-ului (rămâne doar cel din seed).
delete from drops
where campaign_id = '00000000-0000-0000-0000-0000000000c1'
  and id <> '00000000-0000-0000-0000-0000000000d1';

delete from uploads where campaign_id = '00000000-0000-0000-0000-0000000000c1';

-- Scriptul de date live din dashboard pune post_url = 'live-demo' pe rândurile lui.
delete from stats
where campaign_id = '00000000-0000-0000-0000-0000000000c1' and post_url = 'live-demo';

select
  (select count(*) from fan_pages where artist_id = '00000000-0000-0000-0000-0000000000a1') as fan_pages,
  (select count(*) from drops where campaign_id = '00000000-0000-0000-0000-0000000000c1') as drops;
