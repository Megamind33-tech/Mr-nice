import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";

const rows = <T,>(res: unknown) => (Array.isArray(res) ? res : (res as { rows: unknown[] }).rows) as T[];

/** Competitions the club is playing in or entered for, newest season first. */
export async function clubCompetitions(clubId: string) {
  const res = await (await getDb()).execute(sql`select distinct on (cs.id) cs.id, c.name, cs.status, s.name as season, o.name as org
    from competition_entries ce join teams t on t.id = ce.team_id join competition_seasons cs on cs.id = ce.competition_season_id
    join competitions c on c.id = cs.competition_id join seasons s on s.id = cs.season_id join organizations o on o.id = c.organization_id
    where t.club_id = ${clubId} and ce.status = 'accepted' and cs.status in ('registration','scheduled','in_progress') and not o.suspended
    order by cs.id limit 6`);
  return rows<{ id: string; name: string; status: string; season: string; org: string }>(res);
}

/**
 * The club's record from official results only (competition fixtures with a confirmed result), so legacy club-posted
 * scores do not count.
 */
export async function officialRecord(clubId: string) {
  const res = await (await getDb()).execute(sql`select
      count(*)::int as played,
      count(*) filter (where (ht.club_id = ${clubId} and f.home_score > f.away_score) or (at2.club_id = ${clubId} and f.away_score > f.home_score))::int as won,
      count(*) filter (where f.home_score = f.away_score)::int as drawn,
      coalesce(sum(case when ht.club_id = ${clubId} then f.home_score else f.away_score end),0)::int as scored,
      coalesce(sum(case when ht.club_id = ${clubId} then f.away_score else f.home_score end),0)::int as conceded
    from fixtures f join teams ht on ht.id = f.home_team_id join teams at2 on at2.id = f.away_team_id
    where f.confirmed_at is not null and f.home_score is not null and ${clubId} in (ht.club_id, at2.club_id)`);
  const r = rows<{ played: number; won: number; drawn: number; scored: number; conceded: number }>(res)[0];
  return { ...r, lost: r.played - r.won - r.drawn };
}

/**
 * Live counts behind the opportunity centre. Everything here is something a club can act on today; a category with
 * no source on GSN is not counted at all (the page shows it as not available yet).
 */
export async function opportunityCounts(clubId: string) {
  const res = await (await getDb()).execute(sql`select
      (select count(*)::int from sponsorship_offers s where (s.club_id = ${clubId} or s.player_id in (select id from players where club_id = ${clubId})) and s.status = 'sent' and s.origin = 'brand') as offers,
      (select count(*)::int from brands b where not b.suspended) as brands,
      (select count(*)::int from market_listings l where l.status = 'active' and not l.hidden and (l.kind = 'gear' or l.category = 'printing')) as kit,
      (select count(*)::int from kit_printers p where p.active) as printers,
      (select count(*)::int from market_listings l where l.status = 'active' and not l.hidden and l.category = 'travel') as travel,
      (select count(*)::int from market_listings l where l.status = 'active' and not l.hidden and l.category in ('coaching','goalkeeping','fitness','physio','analysis')) as coaches,
      (select count(*)::int from market_listings l where l.status = 'active' and not l.hidden and l.category in ('accommodation','catering','facilities','medical')) as hosting,
      (select count(*)::int from club_needs n where n.club_id = ${clubId} and n.status = 'open') as needs,
      (select count(*)::int from players p join clubs c on c.id = p.club_id where p.open_to_offers and not p.hidden and not c.suspended and p.club_id <> ${clubId}) as players,
      (select count(*)::int from tournaments t where t.status = 'open') + (select count(*)::int from competition_seasons cs where cs.status = 'registration') as tournaments`);
  return rows<{ offers: number; brands: number; kit: number; printers: number; travel: number; coaches: number; hosting: number; needs: number; players: number; tournaments: number }>(res)[0];
}
