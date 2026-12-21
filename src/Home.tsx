import { memo, useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Compass,
  Rotate3D,
  Box,
  MessagesSquare,
  Trophy,
  Sparkles,
  Crosshair,
  AudioLines,
} from 'lucide-react'
import { notation, rate, symbol, type Ball, type State } from './game'
import type { Live } from './live'
export function Logo() {
  return (
    <a href="#home" className="logo" aria-label="Krikbuzz Live home">
      <img alt="" src="/mark.svg" />
      KRIKBUZZ <em>LIVE</em>
    </a>
  )
}
function Orb() {
  const ref = useRef<HTMLButtonElement>(null)
  const [enabled, setEnabled] = useState(false)
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: no-preference)')
    let clean: (() => void) | undefined,
      version = 0
    async function load() {
      const current = ++version
      clean?.()
      clean = undefined
      setEnabled(false)
      if (!query.matches || !window.WebGL2RenderingContext) return
      try {
        const { mount } = await import('./scene')
        if (current !== version || !ref.current) return
        clean = mount(ref.current)
        setEnabled(true)
      } catch {
        /* The static ball remains visible when WebGL is unavailable. */
      }
    }
    void load()
    query.addEventListener('change', load)
    return () => {
      version++
      clean?.()
      query.removeEventListener('change', load)
    }
  }, [])
  return (
    <div className="orb">
      <button
        ref={ref}
        type="button"
        className="sphere"
        disabled={!enabled}
        aria-label="Spin the cricket ball"
        title="Drag to rotate or click to spin"
      >
        <img alt="" draggable="false" src="/ball.webp" />
      </button>
      {enabled && (
        <span className="drag-hint">
          <Rotate3D />
          Drag to spin
        </span>
      )}
      {Array.from({ length: 45 }, (_, n) => (
        <i
          key={n}
          aria-hidden="true"
          style={{
            left: ((n * 53) % 164) - 24 + '%',
            top: ((n * 73) % 106) - 4 + '%',
            animationDelay: -n * 0.4 + 's',
            opacity: 0.23 + (n % 6) * 0.12,
          }}
        />
      ))}
    </div>
  )
}
const Hero = memo(function Hero() {
  return (
    <section className="hero">
      <div className="wrap">
        <Orb />
        <div className="copy">
          <div className="eyebrow">
            <b className="slashes">///</b>Every ball. Every moment. Every fan.
          </div>
          <h1>
            Cricket never stops.
            <br />
            Neither should
            <br />
            <span>
              the action.
              <svg
                className="underline"
                viewBox="0 0 340 21"
                aria-hidden="true"
                preserveAspectRatio="none"
              >
                <path d="M1 16Q135 -3 339 6Q240 4 71 18L87 14 3 20Z M172 15L328 9 251 10Z" />
              </svg>
            </span>
          </h1>
          <p>
            Follow every delivery, predict every over and experience cricket with AI-powered
            insights.
          </p>
          <div className="buttons">
            <a className="btn primary" href="#live">
              Enter Live Match <ArrowRight />
            </a>
            <a className="btn" href="#features">
              <Compass /> Explore Krikbuzz
            </a>
          </div>
        </div>
      </div>
    </section>
  )
})
export function Flag({ team }: { team: string }) {
  return team === 'India' ? (
    <svg className="flag" role="img" aria-label="India" viewBox="0 0 60 40">
      <path fill="#fff" d="M0 0h60v40H0z" />
      <path fill="#ff9431" d="M0 0h60v13.33H0z" />
      <path fill="#0c993e" d="M0 26.67h60V40H0z" />
      <g stroke="#183589" fill="none">
        <circle cx="30" cy="20" r="5.8" />
        {Array.from({ length: 12 }, (_, n) => (
          <path
            key={n}
            strokeWidth=".42"
            d="M30 14v12"
            transform={'rotate(' + n * 15 + ' 30 20)'}
          />
        ))}
      </g>
    </svg>
  ) : (
    <svg className="flag" role="img" aria-label="Australia" viewBox="0 0 60 40">
      <path fill="#143798" d="M0 0h60v40H0z" />
      <path stroke="white" strokeWidth="4" d="M0 0l29 19M0 19L29 0" />
      <path stroke="#fc203a" strokeWidth="1.5" d="M0 0l29 19M0 19L29 0" />
      <path stroke="white" strokeWidth="6" d="M14 0v20M0 10h30" />
      <path stroke="#ed203a" strokeWidth="3" d="M14 0v20M0 10h30" />
      {[
        [14, 30, 1.55],
        [45, 7, 1],
        [38, 17, 1],
        [53, 15, 1],
        [45, 32, 1],
        [49, 22, 0.6],
      ].map(([x, y, r]) => (
        <path
          key={x + '-' + y}
          fill="white"
          transform={'translate(' + x + ' ' + y + ') scale(' + r + ')'}
          d="M0 -4L1 -1.6 3 -2.5 1.8 0 4 1 1.5 1.2 2 3.5 0 2 -2 3.5 -1.5 1 -4 1 -1.8 0 -3 -2.5 -1 -1.6Z"
        />
      ))}
    </svg>
  )
}
export function Chip({ b }: { b: Ball }) {
  return (
    <span
      className={'chip ' + (b.isWicket ? 'out' : b.extraType ? 'extra' : 'r' + b.totalRuns)}
      title={b.wicketType || b.extraType || b.totalRuns + ' runs'}
    >
      {symbol(b)}
    </span>
  )
}
export function Recent({ feed }: { feed: Ball[] }) {
  return (
    <div className="recent">
      {feed.slice(-6).map((b) => (
        <Chip key={b.seq} b={b} />
      ))}
      {Array.from({ length: Math.max(0, 6 - feed.length) }, (_, n) => (
        <span className="chip blank" key={'empty' + n}>
          –
        </span>
      ))}
    </div>
  )
}
export function LiveTitle({ status }: { status: string }) {
  return (
    <div className="meta">
      {status === 'Connected' ? (
        <b className="badge">
          <i />
          Live
        </b>
      ) : (
        <b>{status}</b>
      )}
      <strong>T20</strong>
      <span>Simulated demo</span>
    </div>
  )
}
function Preview({ s, feed }: { s: State; feed: Ball[] }) {
  const i = s.current
  return (
    <div className="matchline">
      <div className="team">
        <Flag team="India" />
        <b>IND</b>
        <strong>
          {(s.first || i).runs}/{(s.first || i).wickets}
        </strong>
        <small>({notation((s.first || i).legal)} ov)</small>
      </div>
      <span className="vs">VS</span>
      <div className="team">
        <Flag team="Australia" />
        <b>AUS</b>
        {s.first ? (
          <>
            <strong>
              {i.runs}/{i.wickets}
            </strong>
            <small>({notation(i.legal)} ov)</small>
          </>
        ) : (
          <small>Yet to bat</small>
        )}
      </div>
      <div className="rr">
        CRR <b>{rate(i)}</b>
      </div>
      <div className="last">
        <small>Last 6 balls</small>
        <Recent feed={feed} />
      </div>
    </div>
  )
}
const features = [
  ['predictions', Crosshair, 'Over predictions', 'Call the next over. Earn up to 10 points.'],
  ['leaderboard', Trophy, 'Leaderboard', 'See how your calls stack up.'],
  ['ask', Sparkles, 'Ask the Match', 'Get answers from the scorecard.'],
] as const
const shortcuts = [
  ['live', Box, '3D match replay', 'Watch recent deliveries'],
  ['chat', MessagesSquare, 'Fan zone', 'Join the conversation'],
  ['commentary', AudioLines, 'Ball by ball', 'Read the latest commentary'],
] as const
export function Home({ live }: { live: Live }) {
  return (
    <>
      <Hero />
      <div className="wrap">
        <section className="preview panel">
          <div className="between">
            <LiveTitle status={live.status} />
            <a href="#live" className="link">
              Match Centre <ChevronRight />
            </a>
          </div>
          {live.state ? (
            <Preview s={live.state} feed={live.feed} />
          ) : (
            <div className="loading">Connecting to the match…</div>
          )}
          {live.state && (
            <div className="matchfoot">
              <span>
                <strong>{live.state.current.number === 1 ? '1st' : '2nd'} innings</strong>
                <i />
                {live.state.result ||
                  (live.state.current.target
                    ? 'Australia need ' +
                      Math.max(0, live.state.current.target - live.state.current.runs) +
                      ' off ' +
                      (120 - live.state.current.legal) +
                      ' balls'
                    : 'India batting first')}
              </span>
              <a href="#live">
                <Box />
                3D replay
              </a>
            </div>
          )}
        </section>
        <section id="features">
          <div className="eyebrow">
            <b className="slashes">///</b> Explore Krikbuzz
          </div>
          <h2>Inside the game</h2>
          <div className="features">
            {features.map(([id, Icon, title, text]) => (
              <a
                className="panel feature"
                key={id}
                href={'#' + id}
                onPointerMove={(e) => {
                  if (e.pointerType === 'touch') return
                  const el = e.currentTarget,
                    box = el.getBoundingClientRect()
                  el.style.setProperty('--rx', 4 - (8 * (e.clientY - box.top)) / box.height + 'deg')
                  el.style.setProperty(
                    '--ry',
                    (9 * (e.clientX - box.left)) / box.width - 4.5 + 'deg',
                  )
                }}
              >
                <div className="card-art" />
                <div className="card-text">
                  <Icon />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
                <ArrowUpRight />
              </a>
            ))}
          </div>
          <div className="shortcuts">
            {shortcuts.map(([id, Icon, title, text]) => (
              <a key={id} href={'#' + id}>
                <Icon />
                <div>
                  <b>{title}</b>
                  <small>{text}</small>
                </div>
                <ChevronRight />
              </a>
            ))}
          </div>
        </section>
        <footer>
          <Logo />
          <span>Every ball. Every moment. Every fan.</span>
          <a href="#home">Back to top ↑</a>
        </footer>
      </div>
    </>
  )
}
