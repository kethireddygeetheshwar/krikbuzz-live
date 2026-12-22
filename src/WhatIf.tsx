import { useEffect, useId, useState } from 'react'
import { GitFork, RefreshCw, Pin, Radio, Info } from 'lucide-react'
import { notation, symbol, type State, type Ball } from './game'
import { outcomes, describe, trials, type Comparison, type Outcome } from './scenarios'
import './whatif.css'

function Tiles({ count }: { count: number }) {
  const id = useId()
  const rows = Math.floor(count / 50)
  return (
    <svg className="tiles" viewBox="0 0 500 100" aria-hidden="true">
      <defs>
        <pattern id={id} width="10" height="10" patternUnits="userSpaceOnUse">
          <rect x="1" y="1" width="7.5" height="7.5" rx="1.8" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="500" height="100" fill={`url(#${id})`} opacity=".13" />
      <path
        d={`M0 0h500v${rows * 10}H0z M0 ${rows * 10}h${(count % 50) * 10}v10H0z`}
        fill={`url(#${id})`}
      />
    </svg>
  )
}

function Results({ snapshot, data }: { snapshot: State; data: Comparison }) {
  const { current: i } = snapshot
  const [goal, setGoal] = useState(data.goal)
  const [choices, choose] = useState<[Outcome, Outcome]>(['6', 'W'])
  const labels = choices.map((c) => describe(c, i.freeHit))
  const counts = choices.map((c) => data.results[c].scores.filter((x) => x >= goal).length)
  const difference = counts[0] - counts[1]
  const best = difference > 0 ? 0 : 1
  const phrases = {
    Dot: 'a dot ball',
    '1': 'a single',
    '2': 'two runs',
    '4': 'a four',
    '6': 'a six',
    W: i.freeHit ? 'a run out' : 'a wicket',
  }
  const pct = (x: number) => Number(((x * 100) / trials).toFixed(1))
  return (
    <>
      <div className="scenarioGoal">
        {i.target ? (
          <span>
            {i.battingTeam} need <strong>{goal - i.runs}</strong> off{' '}
            <strong>{120 - i.legal}</strong> to win · Target {goal}
          </span>
        ) : (
          <>
            <label htmlFor="finishGoal">
              Can {i.battingTeam} reach <strong>{goal}</strong> runs?
            </label>
            <input
              id="finishGoal"
              aria-label="First innings run goal"
              type="range"
              min={data.low}
              max={data.high}
              value={goal}
              onChange={(e) => setGoal(Number(e.target.value))}
            />
          </>
        )}
      </div>
      <div className="branches">
        {choices.map((c, index) => {
          const r = data.results[c]
          const side = index ? 'B' : 'A'
          return (
            <section key={side} className="branch">
              <div className="between">
                <h3>
                  <span>{side}</span>
                  {labels[index]}
                </h3>
                <small>
                  After ball{' '}
                  <b>
                    {r.runs}/{r.wickets}
                  </b>
                </small>
              </div>
              <div role="group" aria-label={'Scenario ' + side} className="outcomes">
                {outcomes.map((o) => (
                  <button
                    type="button"
                    aria-label={describe(o, i.freeHit)}
                    key={o}
                    aria-pressed={c === o}
                    onClick={() => {
                      if (c === o) return
                      const other = choices[1 - index] === o ? c : choices[1 - index]
                      choose(index ? [other, o] : [o, other])
                    }}
                  >
                    {o === 'W' && i.freeHit ? 'RO' : o}
                  </button>
                ))}
              </div>
              <div className="caseValue">
                <strong>{pct(counts[index])}%</strong>
                <span>
                  {counts[index]} of {trials} {i.target ? 'wins' : 'reached ' + goal}
                </span>
              </div>
              <Tiles count={counts[index]} />
              <div className="between branchStats">
                {i.target ? (
                  <>
                    <small>
                      Ties <b>{r.scores.filter((x) => x === goal - 1).length}</b>
                    </small>
                    <small>
                      Losses <b>{r.scores.filter((x) => x < goal - 1).length}</b>
                    </small>
                  </>
                ) : (
                  <>
                    <small>
                      Avg. finish <b>{r.average.toFixed(1)}</b>
                    </small>
                    <small>
                      Range{' '}
                      <b>
                        {Math.min(...r.scores)}–{Math.max(...r.scores)}
                      </b>
                    </small>
                  </>
                )}
              </div>
            </section>
          )
        })}
      </div>
      <p role="status" className="impact">
        {difference ? (
          <>
            {i.battingTeam} {i.target ? 'won' : 'reached ' + goal + ' in'}{' '}
            <strong>
              {Math.abs(difference)} more{' '}
              {Math.abs(difference) === 1 ? 'simulation' : 'simulations'}
            </strong>{' '}
            with <b>{phrases[choices[best]]}</b> than with {phrases[choices[1 - best]]}.
          </>
        ) : (
          <>
            Both scenarios {i.target ? 'won' : 'reached ' + goal + ' in'}{' '}
            <strong>
              {counts[0]} of {trials}
            </strong>{' '}
            simulations.
          </>
        )}
      </p>
    </>
  )
}

function Experiment({ snapshot, feed }: { snapshot: State; feed: Ball[] }) {
  const [data, setData] = useState<Comparison>()
  const [failed, fail] = useState(false)
  const [actual, setActual] = useState<Ball>()
  const i = snapshot.current
  useEffect(() => {
    if (actual) return
    const ball = feed.find((b) => b.seq === snapshot.seq + 1)
    if (ball) setActual(ball)
  }, [feed, snapshot, actual])
  useEffect(() => {
    let worker: Worker
    try {
      worker = new Worker(new URL('./scenario.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }: MessageEvent<Comparison>) => {
        setData(data)
        worker.terminate()
      }
      worker.onerror = () => {
        fail(true)
        worker.terminate()
      }
      worker.postMessage(snapshot)
      return () => worker.terminate()
    } catch {
      fail(true)
    }
  }, [snapshot])
  return (
    <>
      <div className="pinLine">
        <span>
          <Pin />
          Round {snapshot.round} · {i.battingTeam} {i.runs}/{i.wickets} · {notation(i.legal)} ov
          {i.freeHit ? ' · Free hit' : ''}
        </span>
        <span>
          <Radio />
          {actual
            ? 'Actual next ball · ' +
              (actual.isWicket
                ? actual.wicketType
                : actual.extraType
                  ? symbol(actual)
                  : actual.totalRuns === 0
                    ? 'Dot ball'
                    : actual.totalRuns + (actual.totalRuns === 1 ? ' run' : ' runs'))
            : 'Waiting for the next ball'}
        </span>
      </div>
      {data ? (
        <Results snapshot={snapshot} data={data} />
      ) : (
        <p className="scenarioWait" role="status">
          {failed
            ? 'Simulations unavailable. Try reloading this page.'
            : 'Playing out 500 finishes for each choice…'}
        </p>
      )}
    </>
  )
}

export function WhatIf({ s, feed, connected }: { s: State; feed: Ball[]; connected: boolean }) {
  const [pinned, pin] = useState<State>()
  useEffect(() => {
    if (!pinned && connected && !s.current.done) pin(s)
  }, [s, pinned, connected])
  return (
    <section className="panel lab">
      <div className="labTop">
        <div>
          <h2>
            <GitFork />
            What if?
          </h2>
          <p>Change the next ball in each scenario. Compare 500 simulated finishes.</p>
        </div>
        <button
          className="btn"
          disabled={!connected || s.current.done || pinned?.seq === s.seq}
          onClick={() => pin(s)}
        >
          <RefreshCw />
          Use latest score
        </button>
      </div>
      {pinned ? (
        <Experiment key={pinned.seq} snapshot={pinned} feed={feed} />
      ) : (
        <p className="scenarioWait">
          {connected ? 'Waiting for the next innings to start…' : 'Waiting for the live score…'}
        </p>
      )}
      <details>
        <summary>
          <Info /> How it works
        </summary>
        <p>
          The pinned score stays fixed while the match continues. Each square represents one
          simulated finish. A bright square means the batting team reached the goal. Pick the other
          scenario’s outcome to swap them.
        </p>
        <p>
          Both sides use the same random draws for the remaining deliveries and the same rules as
          the demo. W means bowled, or a run out (RO) on a free hit. These estimates use no player
          form or real match data. They never change the score or your prediction points.
        </p>
      </details>
    </section>
  )
}
