-- StarNow · reel-urile se împart între contul artistului și fan page-uri.
-- Rulează în Supabase → SQL Editor. Se poate rula din nou fără probleme.
--
-- Worker-ul face mai multe reel-uri pe campanie, în stiluri diferite (curat, versuri pop, 3D, glitch,
-- explozii, velocity), le dă un scor, iar cele mai bune merg pe contul artistului ('artist'),
-- restul la fan page-uri ('fan'). Până rulezi fișierul ăsta, valoarea stă doar în clips.checks.audience.

alter table clips add column if not exists audience text not null default 'artist';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'clips_audience_check') then
    alter table clips add constraint clips_audience_check check (audience in ('artist', 'fan'));
  end if;
end $$;

-- Clipurile făcute înainte de coloană: publicul din checks, dacă worker-ul l-a scris acolo
update clips set audience = checks->>'audience'
where checks->>'audience' in ('artist', 'fan') and audience is distinct from checks->>'audience';

create index if not exists clips_campaign_audience on clips (campaign_id, audience);

-- Realtime pentru clipuri (aplicația le poate arăta pe măsură ce apar). Fără eroare dacă e deja adăugată.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'clips'
  ) then
    alter publication supabase_realtime add table clips;
  end if;
end $$;
