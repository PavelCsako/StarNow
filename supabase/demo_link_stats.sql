-- StarNow · leagă statisticile oficiale din demo de clipurile campaniei demo (INNA)
-- Rulează în Supabase → SQL Editor:
--   - o dată, după ce schema.sql are coloana stats.clip_id
--   - din nou după fiecare randare: worker-ul înlocuiește clipurile, iar legăturile vechi devin null
-- Statisticile sunt fictive și se împart pe rând la clipuri; nu arată că scorul de potențial ar prezice rezultatele.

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

-- Verificare: vizualizările pe clip, cele mai mari primele.
select c.kind, c.phase, sum(s.views) as vizualizari, count(*) as randuri
from stats s
join clips c on c.id = s.clip_id
where s.campaign_id = '00000000-0000-0000-0000-0000000000c1'
group by c.id, c.kind, c.phase
order by vizualizari desc;
