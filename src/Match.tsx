import { Replay } from './Replay'
import { WhatIf } from './WhatIf'
import { Voice, Alerts } from './Extras'
import { useState, useEffect, useRef, type ReactNode } from 'react'
import {
  ArrowRight,
  Send,
  Sparkles,
  Radio,
  Trophy,
  ChevronDown,
  ArrowUp,
  LockKeyhole,
  MessagesSquare,
  Target,
  Activity,
  GitFork,
} from 'lucide-react'
import {
  notation,
  rate,
  bowlerIndex,
  buckets,
  upcoming,
  type User,
  type State,
  type Ball,
  type PickRow,
  type Bucket,
  type Rank,
  type Innings,
} from './game'
import { api, path, type Live } from './live'
import { Flag, Chip, Recent, LiveTitle } from './Home'
type Props = { live: Live; s: State; user?: User; login: () => void; page: string }
const tabs = {
  live: 'Overview',
  whatif: 'What If?',
  commentary: 'Commentary',
  scorecard: 'Scorecard',
  predictions: 'Predictions',
  leaderboard: 'Leaderboard',
  chat: 'Fan Chat',
  ask: 'Ask the Match',
}
function Score({ s, live }: Props) {
  const i = s.current,
    bowl = i.bowlers[bowlerIndex(i)],
    bat = i.batters
  return (
    <section className="panel score">
      <div className="between">
        <LiveTitle status={live.status} />
        <small>
          Round {s.round} · {i.number === 1 ? '1st' : '2nd'} innings
        </small>
      </div>
      <div className="scoreGrid">
        <div>
          <h3>
            <Flag team={i.battingTeam} />
            {i.battingTeam} <small>vs {i.bowlingTeam}</small>
          </h3>
          <div className="big">
            <span key={i.runs + '/' + i.wickets}>
              {i.runs}/{i.wickets}
            </span>{' '}
            <small>{notation(i.legal)} / 20 ov</small>
          </div>
          <span className="sr" aria-live="polite">
            {i.battingTeam} {i.runs} for {i.wickets} after {Math.floor(i.legal / 6)} completed overs
          </span>
          <div className="metrics">
            CRR <b>{rate(i)}</b>
            {i.target > 0 && (
              <>
                Target <b>{i.target}</b>
                {!i.done && (
                  <>
                    RRR <b>{((6 * (i.target - i.runs)) / (120 - i.legal)).toFixed(2)}</b>
                  </>
                )}
              </>
            )}
          </div>
        </div>
        <div className="players">
          {[bat[i.striker], bat[i.other]].map((p, k) => (
            <div key={p.name} className="between">
              {p.name}
              {!k && !i.done ? ' *' : ''}
              <strong>
                {p.runs} <small>({p.balls})</small>
              </strong>
            </div>
          ))}
          <div className="between">
            Partnership <strong>{i.partnership}</strong>
          </div>
          <div className="between">
            {i.done ? 'Innings complete' : bowl.name}{' '}
            <strong>
              {!i.done && (
                <>
                  {bowl.wickets}/{bowl.runs} <small>({notation(bowl.balls)})</small>
                </>
              )}
            </strong>
          </div>
        </div>
        <div>
          <div className="between recentLabel">
            <small>Last 6 balls</small>
            <Alerts />
          </div>
          <Recent feed={live.feed} />
          <p>
            {s.result ||
              (i.done
                ? 'Innings break'
                : i.freeHit
                  ? 'Free hit coming up'
                  : i.target
                    ? 'Australia need ' + (i.target - i.runs) + ' off ' + (120 - i.legal)
                    : 'India batting first')}
          </p>
        </div>
      </div>
      <div className="inningsTrack" aria-label="Innings progress">
        <div style={{ width: (100 * i.legal) / 120 + '%' }} />
      </div>
    </section>
  )
}
function CompactScore({ s, live }: Props) {
  const anchor = useRef<HTMLDivElement>(null)
  const [show, display] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      display(entry.boundingClientRect.top < 0),
    )
    observer.observe(anchor.current!)
    return () => observer.disconnect()
  }, [])
  const i = s.current
  return (
    <div ref={anchor} className="scoreAnchor">
      {show && (
        <button
          className="miniScore"
          aria-label="Return to live scoreboard"
          onClick={() => window.scrollTo(0, 0)}
        >
          <Flag team={i.battingTeam} />
          <strong>
            {i.runs}/{i.wickets}
          </strong>
          <span>{notation(i.legal)} ov</span>
          <small>{live.status === 'Connected' ? 'Demo' : live.status}</small>
          <ArrowUp />
        </button>
      )}
    </div>
  )
}
export function Match(p: Props) {
  const { page } = p
  return (
    <div className="wrap centre">
      <Score {...p} />
      <nav className="tabs" aria-label="Match sections">
        {Object.entries(tabs).map(([id, name]) => (
          <a
            className={page === id ? 'active' : ''}
            aria-current={page === id ? 'page' : undefined}
            key={id}
            href={'#' + id}
          >
            {id === 'whatif' && <GitFork />}
            {name}
          </a>
        ))}
      </nav>
      <CompactScore {...p} />
      <div className="switch" key={page}>
        {page === 'live' ? (
          <div className="columns">
            <div className="matchStream">
              <Replay feed={p.live.feed} />
              <Feed balls={p.live.feed.slice(-8)} />
            </div>
            <aside>
              <Call {...p} compact />
              <Runs i={p.s.current} key={p.s.round + '-' + p.s.current.number} />
              <Panel title="Ask the Match" icon={<Sparkles />}>
                <p>Every answer starts with the game.</p>
                <a className="link" href="#ask">
                  Ask a question <ArrowRight />
                </a>
              </Panel>
            </aside>
          </div>
        ) : page === 'whatif' ? (
          <WhatIf s={p.s} feed={p.live.feed} connected={p.live.status === 'Connected'} />
        ) : page === 'scorecard' ? (
          <>
            <Summaries s={p.s} />
            {[p.s.current, p.s.first].map((i) => (i ? <Card i={i} key={i.number} /> : null))}
          </>
        ) : page === 'commentary' ? (
          <Feed balls={p.live.feed} />
        ) : page === 'predictions' ? (
          <div className="columns">
            <Call {...p} />
            <Board {...p} compact />
          </div>
        ) : page === 'leaderboard' ? (
          <Board {...p} />
        ) : page === 'admin' && p.user?.role === 'admin' ? (
          <Admin {...p} />
        ) : page === 'chat' ? (
          <FanChat {...p} />
        ) : (
          <Ask />
        )}
      </div>
    </div>
  )
}
function Panel({
  title,
  icon,
  children,
}: {
  title: string
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="panel box">
      <h3>
        {icon}
        {title}
      </h3>
      {children}
    </section>
  )
}
function Feed({ balls }: { balls: Ball[] }) {
  return (
    <Panel title="Ball by ball" icon={<Radio />}>
      {!balls.length && <p>Waiting for the first delivery…</p>}
      {balls
        .slice()
        .reverse()
        .map((b) => (
          <article className="delivery" key={b.seq}>
            <small>
              {b.overNumber - 1}.{b.legalBallNumber}
            </small>
            <Chip b={b} />
            <div>
              <b>
                {b.bowler} to {b.batter}
              </b>
              <p>{b.commentary || 'Commentary pending…'}</p>
              <small>
                #{b.seq} · Innings {b.innings} · {b.totalRuns} run{b.totalRuns === 1 ? '' : 's'}{' '}
                {b.extras ? ' · ' + b.extras + ' extras' : ''} {b.wicketType}{' '}
                {b.status === 'ai' ? ' · AI commentary' : b.commentary ? ' · Match log' : ''}
              </small>
            </div>
          </article>
        ))}
    </Panel>
  )
}
function Summaries({ s }: { s: State }) {
  const { value } = useResource<{
    summaries: { seq: number; round: number; team: string; status: string; facts: string[] }[]
  }>(
    path + '/summaries',
    [s.round, s.current.number, s.current.done, Math.min(3, s.current.legal)].join('/'),
  )
  if (!value?.summaries.length) return null
  return (
    <Panel title="Completed innings" icon={<Activity />}>
      {value.summaries.map((row) => (
        <div key={row.seq}>
          <h4>
            Round {row.round} · {row.team}
          </h4>
          <small>{row.status === 'ai' ? 'AI-curated highlights' : 'Scorecard highlights'}</small>
          {row.facts.map((fact) => (
            <p key={fact}>{fact}</p>
          ))}
        </div>
      ))}
    </Panel>
  )
}
function Runs({ i }: { i: Innings }) {
  const [pin, setPin] = useState<number>()
  const selected = pin ?? i.overs.length - 1
  const max = Math.max(12, ...i.overs)
  return (
    <section className="runs">
      <div className="between">
        <h3>
          <Activity />
          Runs by over
        </h3>
        {pin !== undefined && (
          <button className="link" onClick={() => setPin(undefined)}>
            Latest
          </button>
        )}
      </div>
      <div className="bars" aria-label="Select an over">
        {Array.from({ length: 20 }, (_, k) => {
          const runs = i.overs[k]
          return (
            <button
              type="button"
              key={k}
              disabled={runs === undefined}
              aria-label={
                'Over ' + (k + 1) + (runs === undefined ? ' upcoming' : ', ' + runs + ' runs')
              }
              aria-pressed={selected === k}
              onClick={() => setPin(pin === k ? undefined : k)}
            >
              <span style={{ height: Math.max(3, ((runs ?? 0) / max) * 100) + '%' }} />
              <small>{k === 0 || (k + 1) % 5 === 0 ? k + 1 : ''}</small>
            </button>
          )
        })}
      </div>
      <div className="between">
        <small>
          {selected < 0
            ? 'Waiting for first ball'
            : 'Over ' +
              (selected + 1) +
              (selected >= Math.floor(i.legal / 6) && !i.done ? ' · In progress' : '')}
        </small>
        {selected >= 0 && (
          <strong>
            {i.overs[selected]} {i.overs[selected] === 1 ? 'run' : 'runs'}
          </strong>
        )}
      </div>
    </section>
  )
}
function Card({ i }: { i: Innings }) {
  return (
    <Panel title={i.battingTeam + ' · ' + i.runs + '/' + i.wickets} icon={<Activity />}>
      <table>
        <thead>
          <tr>
            <th>Batting</th>
            <th>R</th>
            <th>B</th>
            <th>4s</th>
            <th>6s</th>
            <th>SR</th>
          </tr>
        </thead>
        <tbody>
          {i.batters.map((b, k) => (
            <tr key={b.name}>
              <td>
                {b.name}
                <small>
                  {b.out || (k === i.striker || k === i.other ? 'Not out' : 'Did not bat')}
                </small>
              </td>
              <td>{b.runs}</td>
              <td>{b.balls}</td>
              <td>{b.fours}</td>
              <td>{b.sixes}</td>
              <td>{b.balls ? ((100 * b.runs) / b.balls).toFixed(1) : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Extras {i.extras} · {notation(i.legal)} overs · Run rate {rate(i)}
      </p>
      <table>
        <thead>
          <tr>
            <th>Bowling</th>
            <th>O</th>
            <th>R</th>
            <th>W</th>
            <th>Econ</th>
          </tr>
        </thead>
        <tbody>
          {i.bowlers.map((b) => (
            <tr key={b.name}>
              <td>{b.name}</td>
              <td>{notation(b.balls)}</td>
              <td>{b.runs}</td>
              <td>{b.wickets}</td>
              <td>{b.balls ? ((6 * b.runs) / b.balls).toFixed(2) : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h4>Fall of wickets</h4>
      {i.fall.length ? i.fall.map((x) => <p key={x}>{x}</p>) : <p>No wickets yet</p>}
      <Runs i={i} />
    </Panel>
  )
}
function useResource<T>(url: string, key: string) {
  const [value, set] = useState<T>(),
    [error, fail] = useState('')
  useEffect(() => {
    let active = true
    set(undefined)
    if (!url) return
    api<T>(url)
      .then((data) => {
        if (active) {
          set(data)
          fail('')
        }
      })
      .catch((e) => {
        if (active) fail(e.message)
      })
    return () => {
      active = false
    }
  }, [url, key])
  return { value, error }
}
function Call({ s, user, login, compact, live }: Props & { compact?: boolean }) {
  const n = upcoming(s),
    id = JSON.stringify(n)
  const [choice, choose] = useState<Bucket>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [nonce, refresh] = useState(0)
  const { value, error: fetchErr } = useResource<{ predictions: PickRow[] }>(
    user ? path + '/predictions' : '',
    id + nonce + user?.id + live.status + s.current.done + Math.floor(s.current.legal / 6),
  )
  const picks = value?.predictions || [],
    saved = picks.find((p) => p.round === n.round && p.innings === n.innings && p.over === n.over)
  useEffect(() => {
    choose(undefined)
    fail('')
  }, [id])
  async function save() {
    if (!user) return login()
    wait(true)
    fail('')
    try {
      await api(path + '/predictions', { ...n, bucket: choice })
      refresh((v) => v + 1)
    } catch (e) {
      fail((e as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <Panel
      title={compact ? 'Predict the over' : 'Your call. Your cricket instincts.'}
      icon={<Target />}
    >
      <p>
        Current over {Math.min(20, Math.floor(s.current.legal / 6) + 1)} · Innings{' '}
        {s.current.number}
      </p>
      <h4>How many runs in over {n.over}?</h4>
      <small>
        Round {n.round} · Innings {n.innings} · Closes on the first delivery
      </small>
      <div className="choices">
        {buckets.map((v, k) => (
          <button
            key={v}
            disabled={!!saved || busy}
            aria-pressed={(saved?.bucket || choice) === v}
            onClick={() => choose(v)}
          >
            {v.replace('-', '–')}
            <small>{['Tight', 'Steady', 'Big over'][k]}</small>
          </button>
        ))}
      </div>
      <button
        className="btn primary full"
        disabled={busy || live.status !== 'Connected' || !!saved || (!!user && (!value || !choice))}
        onClick={save}
      >
        {saved ? (
          <>
            <LockKeyhole />
            Prediction saved
          </>
        ) : !user ? (
          'Log in to predict'
        ) : busy ? (
          'Saving…'
        ) : (
          'Submit prediction'
        )}
      </button>
      <p className="error">{error || fetchErr}</p>
      <small>Exact bucket +10 · Adjacent +3 · Other +0</small>
      {!compact && (
        <>
          <h4>Your predictions</h4>
          {!picks.length && <p>No predictions yet.</p>}
          {picks.map((p) => (
            <div className="between pick" key={p.round + '-' + p.innings + '-' + p.over}>
              <span>
                R{p.round} · Inn {p.innings} · Over {p.over}
                <small>
                  {' '}
                  Pick {p.bucket}
                  {p.actual !== null ? ' · Actual ' + p.actual : ''}
                </small>
              </span>
              <b>
                {p.voided
                  ? 'Over skipped'
                  : p.points === null
                    ? p === saved
                      ? 'Saved'
                      : 'Locked'
                    : '+' + p.points + ' pts'}
              </b>
            </div>
          ))}
        </>
      )}
      {compact && (
        <a className="link more" href="#predictions">
          Prediction history <ArrowRight />
        </a>
      )}
    </Panel>
  )
}
function Board({ s, user, compact, live }: Props & { compact?: boolean }) {
  const [limit, more] = useState(20)
  const { value, error } = useResource<{ leaderboard: Rank[] }>(
    path + '/leaderboard',
    [
      s.round,
      s.current.number,
      s.current.legal - (s.current.legal % 6),
      s.current.done,
      live.status,
    ].join('-'),
  )
  const rows = value?.leaderboard || [],
    me = rows.findIndex((r) => r.id === user?.id)
  return (
    <Panel title="Leaderboard" icon={<Trophy />}>
      <small>All demo rounds · Updated after each over</small>
      {error ? (
        <p className="error">{error}</p>
      ) : !value ? (
        <p className="loading">Loading standings…</p>
      ) : !rows.length ? (
        <div className="emptyBoard">
          <h4>Take the first spot</h4>
          <p>Predict the next over to join the leaderboard. Points appear when the over ends.</p>
          <a className="link" href="#predictions">
            Make your call <ArrowRight />
          </a>
        </div>
      ) : (
        <>
          {!compact && (
            <div className="podium">
              {rows.slice(0, 3).map((r, j) => (
                <div key={r.id}>
                  <strong>#{j + 1}</strong>
                  {r.name}
                  <small>{r.points} pts</small>
                </div>
              ))}
            </div>
          )}
          {user && (
            <p>{me < 0 ? 'Complete a prediction to rank.' : 'Your position #' + (me + 1)}</p>
          )}
          <table>
            <thead>
              <tr>
                <th>Fan</th>
                <th>Pts</th>
                <th>Hits</th>
                <th>Acc.</th>
                {!compact && <th>Last 5</th>}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, compact ? 5 : limit).map((r, j) => (
                <tr key={r.id} className={me === j ? 'mine' : ''}>
                  <td>
                    #{j + 1} {r.name}
                  </td>
                  <td>{r.points}</td>
                  <td>
                    {r.correct}/{r.total}
                  </td>
                  <td>{Math.round((100 * r.correct) / r.total)}%</td>
                  {!compact && <td>{r.recent.join(' · ')}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          {!compact && limit < rows.length && (
            <button className="btn" onClick={() => more(limit + 20)}>
              Show more
            </button>
          )}
        </>
      )}
      {compact && (
        <a href="#leaderboard" className="link more">
          View standings <ArrowRight />
        </a>
      )}
    </Panel>
  )
}
function Composer({
  send,
  placeholder,
  busy,
  max = 300,
}: {
  send: (s: string) => Promise<boolean>
  placeholder: string
  busy: boolean
  max?: number
}) {
  const [text, set] = useState('')
  return (
    <form
      className="composer"
      onSubmit={async (e) => {
        e.preventDefault()
        if (text.trim() && !busy && (await send(text))) set('')
      }}
    >
      <input
        required
        maxLength={max}
        placeholder={placeholder}
        aria-label={placeholder}
        value={text}
        onChange={(e) => set(e.target.value)}
        disabled={busy}
      />
      {max === 240 && <Voice set={set} />}
      <button aria-label="Send" className="btn primary" disabled={!text.trim() || busy}>
        <Send />
      </button>
    </form>
  )
}
function FanChat({ live, user, login }: Props) {
  const ref = useRef<HTMLDivElement>(null),
    near = useRef(true)
  const [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [unread, mark] = useState(false)
  function bottom() {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight
    near.current = true
    mark(false)
  }
  useEffect(() => {
    if (near.current) bottom()
    else mark(true)
  }, [live.chat])
  return (
    <Panel title="Fan chat" icon={<MessagesSquare />}>
      <small>{live.status} · Moderated chat · 5 messages per 10 seconds</small>
      <div
        className="thread"
        ref={ref}
        onScroll={({ currentTarget: e }) => {
          near.current = e.scrollHeight - e.clientHeight - e.scrollTop < 40
          if (near.current) mark(false)
        }}
      >
        {!live.chat.length && (
          <p>
            {live.status === 'Connected'
              ? 'Open the conversation. What’s your take on the match?'
              : 'Loading chat…'}
          </p>
        )}
        {live.chat.map((m, j) => (
          <div
            className={
              'message ' +
              (live.chat[j - 1]?.userId === m.userId ? 'grouped ' : '') +
              (m.userId === user?.id ? 'mine' : '')
            }
            key={m.id}
          >
            <b className="avatar">{m.name[0]}</b>
            <div>
              <b>{m.name}</b> <small>{new Date(m.createdAt).toLocaleTimeString()}</small>
              <p>{m.text}</p>
            </div>
          </div>
        ))}
      </div>
      {unread && (
        <button className="link" onClick={bottom}>
          New messages <ChevronDown />
        </button>
      )}
      <p className="error">{error || live.chatError}</p>
      {user ? (
        <Composer
          placeholder="Write a message…"
          busy={busy || live.status !== 'Connected'}
          send={async (text) => {
            wait(true)
            fail('')
            try {
              await api(path + '/chat', { text })
              bottom()
              return true
            } catch (e) {
              fail((e as Error).message)
              return false
            } finally {
              wait(false)
            }
          }}
        />
      ) : (
        <button className="btn primary" onClick={login}>
          Log in to chat
        </button>
      )}
    </Panel>
  )
}
function Ask() {
  const [thread, set] = useState<
      { question: string; answer: string; seq: number; source: string }[]
    >([]),
    [busy, wait] = useState(''),
    [error, fail] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight
  }, [thread, busy])
  async function ask(question: string) {
    wait(question)
    fail('')
    try {
      const data = await api(path + '/ask', { question })
      set((t) => [...t, { question, ...data }])
      return true
    } catch (e) {
      fail((e as Error).message)
      return false
    } finally {
      wait('')
    }
  }
  return (
    <Panel title="Ask the Match" icon={<Sparkles />}>
      <h4>Every answer starts with the game.</h4>
      <p>Ask about this round’s score, batters or last completed over.</p>
      <div className="pills">
        {[
          'Who is the top scorer?',
          'What is the current run rate?',
          'How many runs came in the last over?',
          'Who has taken the most wickets?',
          'What happened in the previous over?',
          'Who is currently batting?',
        ].map((q) => (
          <button key={q} disabled={!!busy} onClick={() => ask(q)}>
            {q}
          </button>
        ))}
      </div>
      <div ref={ref} className="thread ask">
        {thread.map((m, k) => (
          <div key={k}>
            <p>{m.question}</p>
            <b>{m.answer}</b>
            <small>
              {m.source === 'ai' ? 'AI formatted · ' : ''}Stored match data · Delivery #{m.seq}
            </small>
          </div>
        ))}
        {busy && <p>{busy} · Checking match data…</p>}
      </div>
      <p className="error">{error}</p>
      <Composer placeholder="Ask a question…" send={ask} busy={!!busy} max={240} />
    </Panel>
  )
}
function Admin({ s }: Props) {
  const { value, error } = useResource<Record<string, string>>(path + '/admin', String(s.seq))
  const [message, set] = useState('')
  return (
    <Panel title="Simulator controls">
      <p>Continuous demo · India vs Australia</p>
      {Object.entries(value || {}).map(([k, v]) => (
        <p className="between" key={k}>
          {k}
          <b>{String(v)}</b>
        </p>
      ))}
      <button
        className="btn primary"
        onClick={async () => {
          try {
            const { ball } = await api(path + '/simulate', {})
            set('Sent #' + ball.seq)
          } catch (e) {
            set((e as Error).message)
          }
        }}
      >
        Simulate one ball
      </button>
      <p>{error || message}</p>
    </Panel>
  )
}
