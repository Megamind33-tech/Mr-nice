import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { dropDuplicateLive, type EventKind, type EventRow } from "./event-rules";

export type EventFilter = { kind?: EventKind; sport?: string; q?: string; days: number };

type Raw = { kind: EventKind; id: string; title: string; detail: string | null; place: string | null; when: string | Date | null; sport: string; href: string; clubs: string | null; fixture: string | null };

/**
 * One list of what is coming up, read from the modules that already own each kind of event: association fixtures,
 * club-run tournaments (games and open entries), live streams and ticket sales. Nothing is copied into a new table.
 * Suspended clubs and organisations are left out, as everywhere else.
 */
export async function upcomingEvents(f: EventFilter): Promise<EventRow[]> {
  const db = await getDb();
  const q = f.q ? `%${f.q}%` : null;
  const res = await db.execute(sql`
    with ev as (
      select 'fixture' as kind, fx.id, c.name || ': ' || coalesce(hc.name, '?') || ' v ' || coalesce(ac.name, '?') as title,
        coalesce(fx.stage, 'Round ' || fx.round) as detail, fx.venue as place, fx.kickoff_at::text as "when", sp.slug as sport,
        '/competitions/' || cs.id as href, concat_ws(',', hc.slug, ac.slug) as clubs, fx.id::text as fixture
      from fixtures fx
        join competition_seasons cs on cs.id = fx.competition_season_id join competitions c on c.id = cs.competition_id
        join organizations o on o.id = c.organization_id join sports sp on sp.id = c.sport_id
        left join teams ht on ht.id = fx.home_team_id left join clubs hc on hc.id = ht.club_id
        left join teams awt on awt.id = fx.away_team_id left join clubs ac on ac.id = awt.club_id
      where fx.confirmed_at is null and fx.status in ('scheduled','live','postponed') and cs.status <> 'draft' and not o.suspended
        and (fx.kickoff_at is null or fx.kickoff_at >= current_date) and (fx.kickoff_at is null or fx.kickoff_at < current_date + ${f.days}::int * interval '1 day')
      union all
      select 'cup', tm.id, t.name || ': ' || coalesce(h.name, '?') || ' v ' || coalesce(a.name, '?'), 'Round ' || tm.round, t.location, tm.play_on::text, 'football',
        '/tournaments/' || t.id, concat_ws(',', h.slug, a.slug), null
      from tournament_matches tm join tournaments t on t.id = tm.tournament_id join clubs oc on oc.id = t.organiser_id
        left join clubs h on h.id = tm.home_id left join clubs a on a.id = tm.away_id
      where tm.winner_id is null and tm.home_id is not null and tm.away_id is not null and not oc.suspended
        and tm.play_on >= current_date and tm.play_on < current_date + ${f.days}::int
      union all
      select 'tournament', t.id, t.name, initcap(t.format), t.location, t.starts_on::text, 'football', '/tournaments/' || t.id, oc.slug, null
      from tournaments t join clubs oc on oc.id = t.organiser_id
      where t.status = 'open' and not oc.suspended and (t.starts_on is null or t.starts_on >= current_date)
      union all
      select 'live', l.id, l.title, 'v ' || l.opponent, l.venue, l.starts_at::text, 'football', '/live/' || l.id, c.slug, l.fixture_id::text
      from live_matches l join clubs c on c.id = l.club_id
      where l.status in ('scheduled','live') and not c.suspended and l.starts_at >= current_date - interval '1 day' and l.starts_at < current_date + ${f.days}::int * interval '1 day'
      union all
      select 'tickets', e.id, e.title, case when e.opponent is null then null else 'v ' || e.opponent end, e.venue, e.starts_at::text, 'football', '/clubs/' || c.slug || '/tickets/' || e.id, c.slug, null
      from ticket_events e join clubs c on c.id = e.club_id
      where e.active and e.status = 'published' and not c.suspended and e.starts_at >= current_date and e.starts_at < current_date + ${f.days}::int * interval '1 day'
    )
    select * from ev
    where (${f.kind ?? null}::text is null or kind = ${f.kind ?? null})
      and (${f.sport ?? null}::text is null or sport = ${f.sport ?? null})
      and (${q}::text is null or title ilike ${q} or coalesce(place, '') ilike ${q})
    limit 400`);
  const rows = (Array.isArray(res) ? res : (res as unknown as { rows: unknown[] }).rows) as Raw[];
  const shownFixtures = new Set(rows.filter((r) => r.kind === "fixture").map((r) => r.id));
  const linked = new Map(rows.filter((r) => r.kind === "live" && r.fixture && shownFixtures.has(r.fixture)).map((r) => [r.fixture!, r.id]));
  const out = rows.map((r): EventRow => ({ kind: r.kind, id: r.id, title: r.title, detail: r.detail, place: r.place,
    when: r.when === null ? null : typeof r.when === "string" ? r.when : r.when.toISOString(), sport: r.sport, href: r.href, clubSlugs: r.clubs ? r.clubs.split(",") : [] }));
  // A fixture with a linked live stream is shown once, with the stream as its link.
  for (const e of out) if (e.kind === "fixture" && linked.has(e.id)) e.href = `/live/${linked.get(e.id)}`;
  return dropDuplicateLive(out, linked);
}

export async function sportsList() {
  const db = await getDb();
  const res = await db.execute(sql`select slug, name from sports order by name`);
  return ((Array.isArray(res) ? res : (res as unknown as { rows: unknown[] }).rows) as { slug: string; name: string }[]);
}
