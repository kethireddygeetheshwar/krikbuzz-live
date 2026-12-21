export const buckets = ['0-5', '6-10', '11+'] as const
export type Bucket = (typeof buckets)[number]
export function points(runs: number, bucket: Bucket) {
  return [10, 3, 0][Math.abs((runs <= 5 ? 0 : runs <= 10 ? 1 : 2) - buckets.indexOf(bucket))]
}
const teams = ['India', 'Australia']
const players = [
  [
    'A. Sharma',
    'S. Gill',
    'T. Varma',
    'S. Yadav',
    'R. Singh',
    'H. Pandya',
    'A. Patel',
    'K. Yadav',
    'J. Bumrah',
    'A. Singh',
    'V. Chakravarthy',
  ],
  [
    'T. Head',
    'M. Marsh',
    'J. Inglis',
    'C. Green',
    'G. Maxwell',
    'T. David',
    'M. Stoinis',
    'P. Cummins',
    'M. Starc',
    'A. Zampa',
    'J. Hazlewood',
  ],
]
export function innings(n: number, target = 0) {
  const side = n - 1
  return {
    number: n,
    battingTeam: teams[side],
    bowlingTeam: teams[1 - side],
    target,
    runs: 0,
    wickets: 0,
    legal: 0,
    attempts: 0,
    extras: 0,
    partnership: 0,
    freeHit: false,
    striker: 0,
    other: 1,
    batters: players[side].map((name) => ({
      name,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      out: '',
    })),
    bowlers: players[1 - side].slice(-5).map((name) => ({ name, runs: 0, balls: 0, wickets: 0 })),
    overs: [] as number[],
    fall: [] as string[],
    done: false,
  }
}
export type Innings = ReturnType<typeof innings>
export const initial = (round = 1, seq = 0) => ({
  id: 'demo',
  round,
  seq,
  current: innings(1),
  first: null as Innings | null,
  result: '',
})
export type State = ReturnType<typeof initial>
export const notation = (n: number) => Math.floor(n / 6) + '.' + (n % 6)
export const rate = (i: Innings) => (i.legal ? (6 * i.runs) / i.legal : 0).toFixed(2)
export const bowlerIndex = (i: Innings) => Math.floor(i.legal / 6) % 5
export function upcoming(s: State) {
  const i = s.current
  const over = Math.floor(i.legal / 6) + 1 + (i.attempts ? 1 : 0)
  if (!i.done && over <= 20) return { round: s.round, innings: i.number, over }
  return { round: s.round + Number(i.number === 2), innings: i.number === 1 ? 2 : 1, over: 1 }
}
export type Event = {
  runs: number
  extra?: 'wide' | 'no-ball' | 'bye' | 'leg-bye'
  wicket?: 'run out' | 'caught' | 'bowled' | 'lbw'
}
export function randomEvent(free: boolean, r = Math.random()): Event {
  if (r < 0.03) return { runs: 0, extra: 'wide' }
  if (r < 0.043) return { runs: r < 0.04 ? 0 : 2, extra: 'no-ball' }
  if (r < 0.061) return { runs: 1, extra: r < 0.056 ? 'leg-bye' : 'bye' }
  if (r < 0.068) return { runs: 0, wicket: 'run out' }
  if (!free && r < 0.112)
    return { runs: 0, wicket: r < 0.08 ? 'bowled' : r < 0.089 ? 'lbw' : 'caught' }
  return { runs: r < 0.36 ? 0 : r < 0.675 ? 1 : r < 0.787 ? 2 : r < 0.795 ? 3 : r < 0.94 ? 4 : 6 }
}
// Mutates only the private snapshot read inside the match transaction.
export function deliver(s: State, event?: Event, createdAt = Date.now()) {
  if (s.current.done) {
    if (s.current.number === 2) Object.assign(s, initial(s.round + 1, s.seq))
    else {
      s.first = s.current
      s.current = innings(2, s.first!.runs + 1)
    }
  }
  const i = s.current,
    { runs, extra, wicket } = event ?? randomEvent(i.freeHit)
  const isLegalDelivery = extra !== 'wide' && extra !== 'no-ball'
  if (i.freeHit && wicket && wicket !== 'run out') throw Error('Invalid free hit dismissal')
  const batterRuns = extra && extra !== 'no-ball' ? 0 : runs
  const totalRuns = runs + Number(!isLegalDelivery),
    extras = totalRuns - batterRuns
  const overNumber = Math.floor(i.legal / 6) + 1,
    legalBallNumber = (i.legal % 6) + 1
  const bat = i.batters[i.striker],
    bowl = i.bowlers[bowlerIndex(i)]
  const rotate = () => {
    ;[i.striker, i.other] = [i.other, i.striker]
  }
  const ball = {
    matchId: s.id,
    seq: ++s.seq,
    round: s.round,
    innings: i.number,
    overNumber,
    legalBallNumber,
    batter: bat.name,
    bowler: bowl.name,
    batterRuns,
    extras,
    totalRuns,
    extraType: extra ?? null,
    isLegalDelivery,
    isWicket: !!wicket,
    wicketType: wicket ?? null,
    dismissedPlayer: wicket ? bat.name : null,
    createdAt,
  }
  i.runs += totalRuns
  i.extras += extras
  i.partnership += totalRuns
  i.attempts++
  i.overs[overNumber - 1] = (i.overs[overNumber - 1] ?? 0) + totalRuns
  bat.runs += batterRuns
  bat.balls += Number(extra !== 'wide')
  bat.fours += Number(batterRuns === 4)
  bat.sixes += Number(batterRuns === 6)
  bowl.runs += batterRuns + Number(!isLegalDelivery)
  if (isLegalDelivery) {
    i.legal++
    bowl.balls++
    i.freeHit = false
  }
  if (extra === 'no-ball') i.freeHit = true
  if (wicket) {
    bat.out = wicket + (wicket === 'run out' ? '' : ' · ' + bowl.name)
    if (wicket !== 'run out') bowl.wickets++
    i.wickets++
    i.partnership = 0
    i.fall.push(i.runs + ' / ' + i.wickets + ' · ' + bat.name + ' (' + notation(i.legal) + ')')
    if (i.wickets < 10) i.striker = i.wickets + 1
  } else if (runs % 2) rotate()
  const completed = isLegalDelivery && i.legal % 6 === 0
  if (completed) {
    rotate()
    i.attempts = 0
  }
  i.done = i.legal === 120 || i.wickets === 10 || (!!i.target && i.runs >= i.target)
  if (i.done && i.target)
    s.result =
      i.runs >= i.target
        ? 'Australia win by ' + (10 - i.wickets) + ' wicket(s)'
        : i.runs === i.target - 1
          ? 'Match tied'
          : 'India win by ' + (i.target - 1 - i.runs) + ' run(s)'
  return { ...ball, overEnd: completed || i.done, overRuns: i.overs[overNumber - 1] }
}
export type Ball = ReturnType<typeof deliver> & { commentary?: string; status?: string }
export const symbol = (b: Ball) =>
  b.isWicket
    ? 'W'
    : b.extraType
      ? b.totalRuns + { wide: 'wd', 'no-ball': 'nb', bye: 'b', 'leg-bye': 'lb' }[b.extraType]
      : b.totalRuns || '•'
export type Chat = { id: number; name: string; text: string; createdAt: number; userId: string }
export type User = { id: string; name: string; email: string; role: string }
export type PickRow = {
  round: number
  innings: number
  over: number
  bucket: Bucket
  points: number | null
  actual: number | null
  voided: boolean
}
export type Rank = {
  id: string
  name: string
  points: number
  correct: number
  total: number
  recent: number[]
}
