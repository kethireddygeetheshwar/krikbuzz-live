import type { Innings } from './game.ts'
import type { DB } from './db.ts'
import { model } from './ai.ts'
export function highlights(i: Innings) {
  const bat = [...i.batters].sort((a, b) => b.runs - a.runs)[0]
  const bowl = [...i.bowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0]
  const runs = Math.max(...i.overs)
  return [
    bat.runs
      ? bat.name + ' led with ' + bat.runs + ' off ' + bat.balls + '.'
      : 'No runs off the bat.',
    bowl.wickets
      ? bowl.name + ' took ' + bowl.wickets + ' for ' + bowl.runs + '.'
      : 'No wickets credited to a bowler.',
    'Over ' + (i.overs.indexOf(runs) + 1) + ' produced ' + runs + ' runs.',
  ]
}
export async function summarize(db: DB) {
  const [row] = await db.q(
    "update summaries set lease=clock_timestamp()+interval '15 seconds' where seq=(select seq from summaries where status='pending' and lease<=clock_timestamp() order by seq limit 1 for update skip locked) returning *",
  )
  if (!row) return
  const facts: string[] = row.facts
  const result = await model(
    'Order these three cricket highlights by importance. Return the exact three sentences separated by a single newline. No bullets.',
    facts,
  )
  const order = result.split('\n')
  const ai = order.length === 3 && facts.every((x) => order.includes(x))
  await db.q("update summaries set facts=$1,status=$2 where seq=$3 and status='pending'", [
    JSON.stringify(ai ? order : facts),
    ai ? 'ai' : 'local',
    row.seq,
  ])
}
