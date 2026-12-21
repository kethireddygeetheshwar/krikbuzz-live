import { highlights } from './summary.ts'
import { publish, type DB, type Query } from './db.ts'
import { points, buckets, deliver, type Event, type State, type Ball } from './game.ts'
export async function settle(q: Query, b: Ball) {
  if (!b.overEnd) return
  await q(
    `update predictions set actual=$4,scored_at=now(),points=case bucket when '0-5' then $5::int when '6-10' then $6::int else $7::int end
where match='demo' and round=$1 and inning=$2 and over_no=$3 and points is null and not voided`,
    [b.round, b.innings, b.overNumber, b.overRuns, ...buckets.map((k) => points(b.overRuns, k))],
  )
}
export function simulate(db: DB, manual = false, event?: Event) {
  return db.tx(async (q) => {
    // The due timestamp is a one-delivery lease. A contender observes the winner's new deadline.
    const [row] = await q(
      "select state from matches where id='demo' " +
        (manual ? '' : 'and due<=clock_timestamp() ') +
        'for update',
    )
    if (!row) return
    const s: State = row.state,
      b = deliver(s, event),
      i = s.current
    const key = [s.round, i.number]
    await q(
      "insert into innings values('demo',$1,$2,$3,$4,$5,$6) on conflict(match,round,inning) do update set finished=excluded.finished",
      [...key, i.battingTeam, i.bowlingTeam, i.target, i.done],
    )
    await q(
      "insert into balls(match,seq,round,inning,over_no,delivery) values ('demo',$1,$2,$3,$4,$5)",
      [s.seq, ...key, b.overNumber, JSON.stringify(b)],
    )
    await q("insert into commentary(match,seq) values('demo',$1)", [s.seq])
    await settle(q, b)
    if (i.done)
      await q('insert into summaries(seq,round,team,facts) values($1,$2,$3,$4)', [
        s.seq,
        s.round,
        i.battingTeam,
        JSON.stringify(highlights(i)),
      ])
    if (i.done)
      await q(
        "update predictions set voided=true where match='demo' and round=$1 and inning=$2 and points is null",
        key,
      )
    await q(
      "update matches set state=$1,seq=$2,updated_at=now(),due=clock_timestamp()+interval '2300 milliseconds' where id='demo'",
      [JSON.stringify(s), s.seq],
    )
    await publish(q, { type: 'ball', seq: s.seq, ball: b, state: s })
    return b
  })
}
