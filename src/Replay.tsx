import { useRef, useEffect, useState } from 'react'
import { RotateCcw, Box, Video, Radio, Maximize2, Minimize2, ChevronDown } from 'lucide-react'
import { Chip } from './Home'
import type { Ball } from './game'
import type { stadium } from './ground'

function label(b: Ball) {
  if (b.isWicket) return 'Wicket · ' + b.wicketType
  if (b.extraType) return b.extraType + ' · ' + b.totalRuns
  return (
    ['Dot ball', 'Single', 'Two runs', 'Three runs', 'Four', '', 'Six'][b.batterRuns] ||
    b.totalRuns + ' runs'
  )
}
export function Replay({ feed }: { feed: Ball[] }) {
  const host = useRef<HTMLDivElement>(null),
    scene = useRef<ReturnType<typeof stadium> | null>(null)
  const panel = useRef<HTMLElement>(null)
  const [view, angle] = useState(0),
    [expanded, expand] = useState(false),
    [failed, fail] = useState(false)
  const [selection, select] = useState<{ group: Ball[]; b: Ball } | null>(null)
  const [allowed, allow] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [ready, loaded] = useState(false)
  const group = selection?.group || feed.slice(-6),
    b = selection?.b || group.at(-1)
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    function change() {
      allow(!mq.matches)
    }
    mq.addEventListener('change', change)
    return () => mq.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    if (!allowed || !host.current) return
    let active = true
    const el = host.current
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        import('./ground')
          .then(({ stadium }) => {
            if (active) {
              scene.current = stadium(el)
              loaded(true)
            }
          })
          .catch(() => {
            if (active) fail(true)
          })
      },
      { rootMargin: '200px' },
    )
    observer.observe(el)
    return () => {
      active = false
      observer.disconnect()
      scene.current?.dispose()
      scene.current = null
      loaded(false)
    }
  }, [allowed])
  useEffect(() => {
    if (b && ready)
      scene.current?.set(b, !matchMedia('(prefers-reduced-motion: reduce)').matches || !!selection)
  }, [b?.seq, ready, selection])
  useEffect(() => {
    if (ready) scene.current?.view(view)
  }, [view, ready])
  useEffect(() => {
    if (!expanded) return
    function close(e: KeyboardEvent) {
      if (e.key === 'Escape') expand(false)
    }
    document.addEventListener('keydown', close)
    panel.current?.scrollIntoView({ block: 'center' })
    return () => document.removeEventListener('keydown', close)
  }, [expanded])
  return (
    <section
      className={'replay panel' + (expanded ? ' expanded' : '')}
      aria-label="3D replay"
      ref={panel}
    >
      <div className="between replaybar">
        <h3>
          <Box />
          3D replay
        </h3>
        {ready && (
          <div className="angles">
            <Video />
            <select
              aria-label="Replay camera"
              value={view}
              onChange={(e) => angle(Number(e.target.value))}
            >
              <option value="0">Side view</option>
              <option value="1">Bowler view</option>
              <option value="2">Overhead</option>
            </select>
            <ChevronDown />
          </div>
        )}
        <button
          aria-label={expanded ? 'Shrink replay' : 'Expand replay'}
          onClick={() => expand(!expanded)}
        >
          {expanded ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>
      <div className="pitchWrap">
        <div className="pitch" ref={host} aria-hidden="true" />
        {(!allowed || failed) && (
          <div className="replayFallback">
            {failed ? (
              <small>3D unavailable · Delivery timeline</small>
            ) : (
              <button className="btn" onClick={() => allow(true)}>
                <Box />
                Load 3D replay
              </button>
            )}
          </div>
        )}
        {b && (
          <div className="replaycaption">
            <span>
              Over {b.overNumber - 1}.{b.legalBallNumber} · Innings {b.innings}
            </span>
            <strong className={b.isWicket ? 'wicket' : ''}>{label(b)}</strong>
            <span>
              {b.bowler} to {b.batter}
            </span>
          </div>
        )}
        <small className="illustration">Illustrative path</small>
      </div>
      <div className="replaytools">
        <button
          className="rerun"
          aria-label="Replay this delivery"
          title="Replay this delivery"
          disabled={!b || !ready}
          onClick={() => b && select({ group, b })}
        >
          <RotateCcw />
        </button>
        <div className="recent" aria-label="Select delivery">
          {group.map((item) => (
            <button
              type="button"
              key={item.seq}
              aria-pressed={item.seq === b?.seq}
              aria-label={'View delivery ' + item.seq + ', ' + label(item)}
              onClick={() => select({ group, b: item })}
            >
              <Chip b={item} />
            </button>
          ))}
        </div>
        <button className="follow" disabled={!selection} onClick={() => select(null)}>
          <Radio />
          {selection ? 'Latest' : 'Auto'}
        </button>
      </div>
    </section>
  )
}
