import { createRoot } from 'react-dom/client'
import { useState, useEffect, useRef } from 'react'
import { Menu, X, UserRound, Radio, Sparkles } from 'lucide-react'
import { Home, Logo } from './Home'
import { Match } from './Match'
import { api, useLive } from './live'
import type { User } from './game'

import '@fontsource/anton/latin-400.css'
import './styles.css'
import './broadcast.css'

const nav = {
  home: 'Home',
  live: 'Live Match',
  predictions: 'Predictions',
  leaderboard: 'Leaderboard',
  chat: 'Fan Zone',
  ask: 'Ask the Match',
}
type Mode = 'login' | 'signup' | 'profile' | ''
function App() {
  const [hash, route] = useState(location.hash.slice(1)),
    [menu, toggle] = useState(false),
    [mode, modal] = useState<Mode>(''),
    [user, setUser] = useState<User>()
  const live = useLive()
  const page = hash === 'features' || !hash ? 'home' : hash
  function logout() {
    sessionStorage.removeItem('token')
    setUser(undefined)
    modal('')
    if (location.hash === '#admin') location.hash = 'live'
  }
  useEffect(() => {
    function change() {
      route(location.hash.slice(1))
      toggle(false)
      if (location.hash === '#features')
        requestAnimationFrame(() => document.getElementById('features')?.scrollIntoView())
      else window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('expired', logout)
    if (sessionStorage.getItem('token')) api('/api/me').then(setUser).catch(logout)
    change()
    return () => {
      window.removeEventListener('hashchange', change)
      window.removeEventListener('expired', logout)
    }
  }, [])
  const connected = live.status === 'Connected'
  return (
    <>
      <header>
        <div className="wrap bar">
          <Logo />
          <nav className={menu ? 'open' : ''} aria-label="Main">
            {Object.entries(nav).map(([id, text]) => (
              <a
                key={id}
                href={'#' + id}
                onClick={() => toggle(false)}
                className={
                  page === id ||
                  (id === 'live' && ['scorecard', 'commentary', 'whatif'].includes(page))
                    ? 'active'
                    : ''
                }
              >
                {id === 'ask' && <Sparkles />}
                {text}
              </a>
            ))}
            {user?.role === 'admin' && <a href="#admin">Admin</a>}
          </nav>
          <div className="account">
            <span
              className={'signal ' + (connected ? 'connected' : '')}
              aria-label={live.status}
              title={live.status}
            >
              <Radio />
            </span>
            {user ? (
              <button className="user" onClick={() => modal('profile')}>
                <UserRound />
                {user.name}
              </button>
            ) : (
              <>
                <button className="login" onClick={() => modal('login')}>
                  Log in
                </button>
                <button className="btn primary" onClick={() => modal('signup')}>
                  Sign up
                </button>
              </>
            )}
            <button
              className="hamburger"
              aria-label="Menu"
              aria-expanded={menu}
              onClick={() => toggle(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {!connected && (
        <div className="notice" role="status">
          {live.status === 'Reconnecting' ? 'Connection interrupted. Reconnecting...' : live.status}
        </div>
      )}
      <main>
        {page === 'home' ? (
          <Home live={live} />
        ) : page === 'admin' && user?.role !== 'admin' ? (
          <p className="wrap loading">Admin access required.</p>
        ) : live.state ? (
          <Match {...{ live, user, page }} s={live.state} login={() => modal('login')} />
        ) : (
          <div className="wrap loading">Loading match…</div>
        )}
      </main>
      {mode && <Auth key={mode} {...{ mode, modal, user, logout, setUser }} />}
    </>
  )
}
function Auth({
  mode,
  modal,
  user,
  logout,
  setUser,
}: {
  mode: Mode
  modal: (m: Mode) => void
  user?: User
  logout: () => void
  setUser: (u: User) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [busy, wait] = useState(false),
    [error, fail] = useState('')
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const signup = mode === 'signup'
  return (
    <dialog aria-label="Account" ref={ref} onCancel={() => modal('')}>
      <button className="close" aria-label="Close" onClick={() => modal('')}>
        <X />
      </button>
      <Logo />
      {user ? (
        <>
          <h3>{user.name}</h3>
          <p>
            {user.email} · {user.role}
          </p>
          <button className="btn full" onClick={logout}>
            Log out
          </button>
        </>
      ) : (
        <>
          <h3>{signup ? 'Join the fan zone' : 'Welcome back'}</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              wait(true)
              fail('')
              const fields = Object.fromEntries(new FormData(e.currentTarget))
              try {
                const result = await api('/api/auth/' + mode, fields)
                sessionStorage.setItem('token', result.token)
                setUser(result.user)
                modal('')
              } catch (e) {
                fail((e as Error).message)
              } finally {
                wait(false)
              }
            }}
          >
            {signup && (
              <label>
                Display name
                <input required minLength={2} maxLength={40} name="name" autoComplete="name" />
              </label>
            )}
            <label>
              Email
              <input required type="email" name="email" autoComplete="email" />
            </label>
            <label>
              Password
              <input
                required
                type="password"
                name="password"
                minLength={8}
                maxLength={72}
                placeholder="At least 8 characters"
                autoComplete={signup ? 'new-password' : 'current-password'}
              />
            </label>
            <p role="alert" className="error">
              {error}
            </p>
            <button disabled={busy} className="btn primary full">
              {busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'}
            </button>
          </form>
          <button className="link more" onClick={() => modal(signup ? 'login' : 'signup')}>
            {signup ? 'Already registered? Log in' : 'New here? Sign up'}
          </button>
        </>
      )}
    </dialog>
  )
}
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => {})
createRoot(document.getElementById('root')!).render(<App />)
