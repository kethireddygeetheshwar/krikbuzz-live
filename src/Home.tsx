import { memo, useEffect, useRef } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Compass,
  Radio,
  MessagesSquare,
  Trophy,
  Sparkles,
  Crosshair,
  Activity,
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
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const query = matchMedia('(min-width: 800px) and (prefers-reduced-motion: no-preference)')
    let clean: (() => void) | undefined,
      active = true
    function load() {
      clean?.()
      if (query.matches && document.createElement('canvas').getContext('webgl2'))
        import('./scene')
          .then(({ mount }) => {
            if (active && query.matches && ref.current) clean = mount(ref.current)
          })
          .catch(() => {})
    }
    load()
    query.addEventListener('change', load)
    return () => {
      active = false
      clean?.()
      query.removeEventListener('change', load)
    }
  }, [])
  return (
    <div className="orb" aria-hidden="true">
      <svg className="streak" viewBox="0 0 800 500" fill="none">
        <defs>
          <linearGradient id="flash" x1="0" x2="1" y1="1" y2="0">
            <stop stopColor="#7fac01" stopOpacity="0" />
            <stop offset=".28" stopColor="#c3ff46" />
            <stop offset=".64" stopColor="#dcff95" />
            <stop offset="1" stopColor="#aaff00" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3].map((v) => (
          <path
            key={v}
            stroke="url(#flash)"
            strokeWidth={[2, 0.8, 5, 0.6][v]}
            opacity={[1, 0.8, 0.4, 0.7][v]}
            transform={'translate(0 ' + [0, -9, 6, 24][v] + ')'}
            d="M0 436 Q440 363 795 40"
          />
        ))}
      </svg>
      <div ref={ref} className="sphere">
        <img alt="" src="/ball.webp" />
      </div>
      {Array.from({ length: 65 }, (_, n) => (
        <i
          key={n}
          style={{
            left: ((n * 53) % 157) - 30 + '%',
            top: ((n * 73) % 123) - 10 + '%',
            animationDelay: -n * 0.4 + 's',
            opacity: 0.25 + (n % 6) * 0.12,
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
            <span>the action.</span>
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
  ['live', Radio, 'Live match centre', 'Follow the score, every ball and the full scorecard.'],
  ['predictions', Crosshair, 'Over predictions', 'Call the next over and earn up to 10 points.'],
  ['leaderboard', Trophy, 'Leaderboard', 'See how your calls stack up against fellow fans.'],
  ['chat', MessagesSquare, 'Fan zone', 'Celebrate a six or debate the next over together.'],
  ['ask', Sparkles, 'Ask the Match', 'Ask about runs, wickets and standout performances.'],
  [
    'commentary',
    Activity,
    'Ball by ball',
    'Read instant delivery notes with optional AI commentary.',
  ],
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
        </section>
        <section id="features">
          <div className="eyebrow">
            <b className="slashes">///</b> Explore Krikbuzz
          </div>
          <h2>Inside the game</h2>
          <div className="features">
            {features.map(([id, Icon, title, text]) => (
              <a className="panel feature" key={id} href={'#' + id}>
                <Icon />
                <ArrowUpRight />
                <h3>{title}</h3>
                <p>{text}</p>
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
