import { it, expect } from 'vitest'
import { initial, deliver, innings } from '../src/game.ts'
import { compare, simulateFinish, trials } from '../src/scenarios.ts'

it('pairs identical future draws and preserves the authoritative snapshot', () => {
  const s = initial()
  for (let n = 0; n < 84; n++) deliver(s, { runs: 1 })
  const copy = structuredClone(s)
  const { results, low, high, goal } = compare(s)
  expect(s).toEqual(copy)
  expect(results['6'].scores).toHaveLength(trials)
  expect(results['6'].scores).toEqual(results.Dot.scores.map((r) => r + 6))
  expect(simulateFinish(s, 'W')).toEqual(results.W)
  expect(goal).toBeGreaterThan(low)
  expect(goal).toBeLessThanOrEqual(high)
})
it('ends a chase at the target and separates wins, ties and losses on the last ball', () => {
  const s = initial()
  s.current = innings(2, 121)
  for (let n = 0; n < 119; n++) deliver(s, { runs: 1 })
  const { results, goal } = compare(s)
  expect(goal).toBe(121)
  expect(results['1'].average).toBe(120)
  expect(results['2'].average).toBe(121)
  expect(results.W.average).toBe(119)
  expect(results['6'].average).toBe(125)
  deliver(s, { runs: 2 })
  expect(() => compare(s)).toThrow(/next innings/)
})
it('allows a free-hit run out and stops at ten wickets', () => {
  const s = initial()
  for (let n = 0; n < 9; n++) deliver(s, { runs: 0, wicket: 'caught' })
  deliver(s, { runs: 0, extra: 'no-ball' })
  expect(s.current.freeHit).toBe(true)
  const finish = simulateFinish(s, 'W')
  expect(finish.wickets).toBe(10)
  expect(finish.scores.every((x) => x === 1)).toBe(true)
  expect(s.current.wickets).toBe(9)
})
