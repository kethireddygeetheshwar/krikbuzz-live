import { deliver, randomEvent, type State, type Event } from './game.ts'

export const outcomes = ['Dot', '1', '2', '4', '6', 'W'] as const
export type Outcome = (typeof outcomes)[number]
export const trials = 500
export function describe(outcome: Outcome, freeHit: boolean) {
  if (outcome === 'W') return freeHit ? 'Run out' : 'Wicket'
  return outcome === 'Dot' ? 'Dot ball' : outcome + (outcome === '1' ? ' run' : ' runs')
}

// Every branch sees the same stream for a given snapshot and trial.
// Restart it per trial so an early chase win cannot skew later pairs.
function stream(seq: number, trial: number) {
  let seed = Math.imul(seq + 1, 0x9e3779b1) ^ Math.imul(trial + 1, 0x85ebca6b)
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function simulateFinish(snapshot: State, choice: Outcome) {
  if (snapshot.current.done) throw Error('Wait for the next innings.')
  const event: Event =
    choice === 'W'
      ? { runs: 0, wicket: snapshot.current.freeHit ? 'run out' : 'bowled' }
      : { runs: choice === 'Dot' ? 0 : Number(choice) }
  const branch = structuredClone(snapshot)
  deliver(branch, event, 0)
  const after = branch.current
  const scores = Array.from({ length: trials }, (_, k) => {
    if (after.done) return after.runs
    const rand = stream(snapshot.seq, k)
    const copy: State = { ...branch, current: structuredClone(after) }
    while (!copy.current.done) deliver(copy, randomEvent(copy.current.freeHit, rand()), 0)
    return copy.current.runs
  })
  return {
    runs: after.runs,
    wickets: after.wickets,
    scores,
    average: scores.reduce((n, x) => n + x, 0) / trials,
  }
}
export type Finishes = Record<Outcome, ReturnType<typeof simulateFinish>>
export function compare(snapshot: State) {
  const results = {} as Finishes
  for (const outcome of outcomes) results[outcome] = simulateFinish(snapshot, outcome)
  const scores = Object.values(results).flatMap((r) => r.scores)
  const low = Math.min(...scores)
  const high = Math.max(...scores)
  const goal =
    snapshot.current.target ||
    Math.max(low + 1, Math.min(high, Math.round((results['6'].average + results.W.average) / 2)))
  return { results, low, high, goal }
}
export type Comparison = ReturnType<typeof compare>
