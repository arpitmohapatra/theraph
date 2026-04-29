import React, { useState, useEffect, lazy, Suspense } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useAuthStore, useAppStore } from './store'
import Login from './pages/Login'
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Canvas    = lazy(() => import('./pages/Canvas'))
const Analytics = lazy(() => import('./pages/Analytics'))
import {
  Users, LineChart, Workflow, Lock, ChevronDown, User, Sun, Moon,
} from 'lucide-react'

// ── Theme ────────────────────────────────────────────────────────
const THEME_KEY = 'theragraph-theme'
function getInitialTheme() {
  if (typeof window === 'undefined') return 'light'
  const saved = window.localStorage.getItem(THEME_KEY)
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}
export function useTheme() {
  const [theme, setTheme] = useState(getInitialTheme)
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try { window.localStorage.setItem(THEME_KEY, theme) } catch {}
  }, [theme])
  return [theme, () => setTheme(t => t === 'dark' ? 'light' : 'dark')]
}

function ThemeToggle({ theme, onToggle }) {
  return (
    <motion.button
      type="button"
      onClick={onToggle}
      className="theme-toggle"
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      whileTap={{ scale: 0.92 }}
      whileHover={{ rotate: theme === 'dark' ? -8 : 8 }}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={{ opacity: 0, y: 4, rotate: -30 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          exit={{ opacity: 0, y: -4, rotate: 30 }}
          transition={{ duration: 0.22 }}
          style={{ display: 'inline-flex' }}
        >
          {theme === 'dark'
            ? <Sun size={15} strokeWidth={1.8} />
            : <Moon size={15} strokeWidth={1.8} />}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  )
}

// ── Responsive hook ──────────────────────────────────────────────
export function useIsMobile() {
  const [m, setM] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false
  )
  useEffect(() => {
    const mql = window.matchMedia('(max-width: 767px)')
    const onChange = (e) => setM(e.matches)
    mql.addEventListener?.('change', onChange) || mql.addListener(onChange)
    return () => mql.removeEventListener?.('change', onChange) || mql.removeListener(onChange)
  }, [])
  return m
}

// ── Brand mark ─────────────────────────────────────────────────────
export function BrandMark({ size = 28 }) {
  return (
    <span
      aria-hidden
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: size, height: size, borderRadius: 6,
        background: 'var(--sage-700)',
        color: '#fbfaf4',
        fontFamily: 'var(--font-serif)',
        fontWeight: 600,
        fontSize: size * 0.46,
        letterSpacing: '-0.02em',
        boxShadow: 'inset 0 -1px 0 rgba(0,0,0,0.18), 0 1px 2px rgba(40,50,37,0.18)',
      }}
    >tg</span>
  )
}

export function WordMark() {
  return (
    <span style={{
      fontFamily: 'var(--font-serif)',
      fontWeight: 500,
      fontSize: '1.05rem',
      letterSpacing: '-0.01em',
      color: 'var(--ink-900)',
    }}>
      TheraGraph
    </span>
  )
}

// ── Top bar (shown on dashboard / analytics) ─────────────────────
function TopBar({ page, onNavigate, isMobile, theme, toggleTheme }) {
  const { user, logout } = useAuthStore()
  const hasClient = useAppStore(s => !!s.activeClientId)
  const hasSession = useAppStore(s => !!s.activeSessionId)
  const [menuOpen, setMenuOpen] = React.useState(false)

  if (page === 'canvas') return null

  const items = [
    { id: 'dashboard', label: 'Caseload',  icon: <Users size={14} strokeWidth={1.8} /> },
    ...(hasClient  ? [{ id: 'analytics', label: 'Outcomes', icon: <LineChart size={14} strokeWidth={1.8} /> }] : []),
    ...(hasSession ? [{ id: 'canvas',    label: 'Formulation', icon: <Workflow size={14} strokeWidth={1.8} /> }] : []),
  ]

  const initials = (user?.name || 'C').split(' ').map(n => n[0]).filter(Boolean).join('').slice(0, 2).toUpperCase()

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0,
      height: 'var(--topbar-h)',
      paddingTop: 'env(safe-area-inset-top)',
      background: 'var(--bg-surface-strong)',
      backdropFilter: 'var(--glass-blur-strong)',
      WebkitBackdropFilter: 'var(--glass-blur-strong)',
      borderBottom: '1px solid var(--rule)',
      zIndex: 50, display: 'flex', alignItems: 'center',
      padding: isMobile ? '0 14px' : '0 24px',
      gap: isMobile ? 10 : 18,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <BrandMark size={isMobile ? 24 : 26} />
        {!isMobile && <WordMark />}
      </div>

      {!isMobile && <div style={{ width: 1, height: 22, background: 'var(--rule)' }} />}

      {/* Desktop nav pills (animated active indicator via layoutId) */}
      {!isMobile && (
        <div style={{ display: 'flex', gap: 2, position: 'relative' }}>
          {items.map(item => {
            const active = page === item.id
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                style={{
                  position: 'relative',
                  display: 'inline-flex', alignItems: 'center', gap: 7,
                  padding: '7px 14px', borderRadius: 8,
                  fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: '0.83rem',
                  background: 'transparent',
                  color: active ? 'var(--ink-900)' : 'var(--ink-600)',
                  border: 'none',
                  cursor: 'pointer', transition: 'color 0.18s ease',
                  zIndex: 1,
                }}
                onMouseEnter={e => { if (!active) e.currentTarget.style.color = 'var(--ink-900)' }}
                onMouseLeave={e => { if (!active) e.currentTarget.style.color = 'var(--ink-600)' }}
              >
                {active && (
                  <motion.span
                    layoutId="topnav-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    style={{
                      position: 'absolute', inset: 0, borderRadius: 8,
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--rule)',
                      boxShadow: 'var(--shadow-sm)',
                      zIndex: -1,
                    }}
                  />
                )}
                {item.icon} {item.label}
              </button>
            )
          })}
        </div>
      )}

      {/* Mobile centered page title */}
      {isMobile && (
        <div style={{
          flex: 1, textAlign: 'center',
          fontFamily: 'var(--font-serif)', fontWeight: 500,
          fontSize: '1rem', color: 'var(--ink-900)',
          letterSpacing: '-0.01em',
        }}>
          {items.find(i => i.id === page)?.label || 'TheraGraph'}
        </div>
      )}

      {!isMobile && <div style={{ flex: 1 }} />}

      {!isMobile && (
        <motion.div
          initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.4, ease: [0.22,1,0.36,1] }}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            padding: '5px 10px', borderRadius: 99,
            background: 'var(--sage-50)', border: '1px solid var(--sage-100)',
            color: 'var(--sage-700)', fontSize: '0.71rem', fontWeight: 600,
          }}
        >
          <span style={{
            width: 6, height: 6, borderRadius: '50%',
            background: 'var(--sage-600)',
          }} className="pulse-dot" />
          <Lock size={11} strokeWidth={2} /> Encrypted session · HIPAA-aligned
        </motion.div>
      )}

      <ThemeToggle theme={theme} onToggle={toggleTheme} />

      <div style={{ position: 'relative' }}>
        <button
          onClick={() => setMenuOpen(v => !v)}
          aria-label="Account menu"
          style={{
            display: 'inline-flex', alignItems: 'center', gap: isMobile ? 0 : 8,
            padding: isMobile ? 4 : '4px 8px 4px 4px',
            borderRadius: 99,
            background: 'transparent',
            border: isMobile ? 'none' : '1px solid var(--rule)',
            cursor: 'pointer', color: 'var(--ink-700)',
            minHeight: 36,
          }}
        >
          <span style={{
            width: isMobile ? 30 : 26, height: isMobile ? 30 : 26, borderRadius: '50%',
            background: 'var(--avatar-bg)', color: 'var(--avatar-fg)',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '0.7rem', fontWeight: 600, fontFamily: 'var(--font-sans)',
          }}>{initials}</span>
          {!isMobile && <>
            <span style={{ fontSize: '0.78rem', fontWeight: 500 }}>{user?.name?.split(' ')[0] || 'Clinician'}</span>
            <ChevronDown size={12} strokeWidth={1.8} />
          </>}
        </button>
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
              style={{
                position: 'absolute', right: 0, top: 'calc(100% + 6px)',
                background: 'var(--bg-popup)', border: '1px solid var(--rule)',
                borderRadius: 10, padding: 6, minWidth: 200,
                boxShadow: 'var(--shadow-lg)',
                zIndex: 100,
              }}
              onMouseLeave={() => setMenuOpen(false)}
            >
              <div style={{ padding: '10px 12px 8px' }}>
                <div style={{ fontSize: '0.83rem', fontWeight: 600, color: 'var(--ink-900)' }}>{user?.name}</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--ink-500)', marginTop: 2 }}>{user?.email}</div>
              </div>
              {isMobile && (
                <div style={{
                  padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 6,
                  fontSize: '0.7rem', color: 'var(--sage-700)', fontWeight: 600,
                }}>
                  <Lock size={10} /> HIPAA-aligned · Encrypted
                </div>
              )}
              <div className="divider" style={{ margin: '4px 0' }} />
              <button className="btn-quiet" style={{ width: '100%', justifyContent: 'flex-start' }} onClick={logout}>
                Sign out
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

// ── Mobile bottom tab bar ────────────────────────────────────────
function BottomTabBar({ page, onNavigate }) {
  const hasClient = useAppStore(s => !!s.activeClientId)
  const hasSession = useAppStore(s => !!s.activeSessionId)

  if (page === 'canvas') return null

  const tabs = [
    { id: 'dashboard', label: 'Caseload', icon: Users, enabled: true },
    { id: 'analytics', label: 'Outcomes', icon: LineChart, enabled: hasClient },
    { id: 'canvas', label: 'Formulation', icon: Workflow, enabled: hasSession },
    { id: 'profile', label: 'Profile', icon: User, enabled: true },
  ]

  return (
    <nav
      style={{
        position: 'fixed', left: 0, right: 0, bottom: 0,
        zIndex: 60,
        background: 'var(--bg-surface-strong)',
        backdropFilter: 'var(--glass-blur-strong)',
        WebkitBackdropFilter: 'var(--glass-blur-strong)',
        borderTop: '1px solid var(--rule)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        display: 'flex',
      }}
    >
      {tabs.map(t => {
        const Icon = t.icon
        const active = page === t.id
        return (
          <button
            key={t.id}
            disabled={!t.enabled}
            onClick={() => t.enabled && onNavigate(t.id)}
            style={{
              flex: 1, height: 'var(--tabbar-h)', position: 'relative',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              gap: 3,
              background: 'transparent', border: 'none',
              color: active ? 'var(--sage-700)' : t.enabled ? 'var(--ink-500)' : 'var(--ink-300)',
              cursor: t.enabled ? 'pointer' : 'not-allowed',
              padding: '6px 4px',
              fontFamily: 'var(--font-sans)',
              opacity: t.enabled ? 1 : 0.5,
              transition: 'color 0.2s ease',
            }}
          >
            {active && (
              <motion.span
                layoutId="tabbar-active"
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                style={{
                  position: 'absolute', top: 8, left: '50%', transform: 'translateX(-50%)',
                  width: 28, height: 28, borderRadius: 8,
                  background: 'var(--sage-50)',
                  zIndex: 0,
                }}
              />
            )}
            <motion.span
              animate={active ? { scale: 1.05, y: -1 } : { scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 25 }}
              style={{ position: 'relative', zIndex: 1 }}
            >
              <Icon size={20} strokeWidth={active ? 2 : 1.6} />
            </motion.span>
            <span style={{
              fontSize: '0.66rem', fontWeight: active ? 600 : 500,
              letterSpacing: '0.02em', position: 'relative', zIndex: 1,
            }}>{t.label}</span>
            {active && (
              <motion.span
                layoutId="tabbar-dot"
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                style={{
                  position: 'absolute', bottom: 8, width: 4, height: 4, borderRadius: '50%',
                  background: 'var(--sage-600)', zIndex: 1,
                }}
              />
            )}
          </button>
        )
      })}
    </nav>
  )
}

// ── Mobile profile screen (placeholder) ──────────────────────────
function ProfileScreen({ onNavigate }) {
  const { user, logout } = useAuthStore()
  const initials = (user?.name || 'C').split(' ').map(n => n[0]).filter(Boolean).join('').slice(0, 2).toUpperCase()
  return (
    <div style={{
      padding: '20px 18px 100px',
      maxWidth: 560, marginInline: 'auto',
    }}>
      <div className="paper" style={{ padding: 24, display: 'flex', alignItems: 'center', gap: 16 }}>
        <span style={{
          width: 56, height: 56, borderRadius: '50%',
          background: 'var(--avatar-bg)', color: 'var(--avatar-fg)',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '1rem', fontWeight: 600,
        }}>{initials}</span>
        <div>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.15rem', fontWeight: 500 }}>{user?.name}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)' }}>{user?.email}</div>
        </div>
      </div>
      <div className="paper" style={{ marginTop: 14, padding: 16 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--sage-700)', fontSize: '0.8rem', fontWeight: 600 }}>
          <Lock size={12} /> HIPAA-aligned · AES-256 encrypted
        </div>
      </div>
      <button className="btn-ghost" style={{ marginTop: 14, width: '100%', justifyContent: 'center' }} onClick={logout}>
        Sign out
      </button>
    </div>
  )
}

// ── Splash ────────────────────────────────────────────────────────
function Splash({ onFinish }) {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: 0 }}
      transition={{ duration: 0.55, delay: 1.6, ease: [0.22,1,0.36,1] }}
      onAnimationComplete={onFinish}
      className="mesh-bg"
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'var(--bg-base)',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.65, ease: [0.22,1,0.36,1] }}
        style={{ textAlign: 'center', maxWidth: 380, padding: 20, position: 'relative' }}
      >
        <motion.div
          initial={{ rotate: -8, scale: 0.7, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 220, damping: 14, delay: 0.05 }}
          style={{ display: 'inline-block', filter: 'drop-shadow(0 12px 32px rgba(91,110,79,0.28))' }}
        >
          <BrandMark size={56} />
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.5 }}
          style={{
            fontFamily: 'var(--font-serif)', fontWeight: 500,
            fontSize: '1.85rem', marginTop: 24, color: 'var(--ink-900)',
            letterSpacing: '-0.022em',
          }}
        >TheraGraph</motion.h1>
        <motion.p
          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          transition={{ delay: 0.4, duration: 0.5 }}
          style={{
            marginTop: 6, fontSize: '0.9rem', color: 'var(--ink-500)',
            letterSpacing: '0.01em',
          }}
        >
          <span className="serif-italic">Clinical formulation,</span> mapped.
        </motion.p>

        <motion.div
          initial={{ width: 0 }} animate={{ width: 80 }}
          transition={{ delay: 0.5, duration: 0.7, ease: [0.22,1,0.36,1] }}
          style={{
            marginTop: 30, height: 1, marginInline: 'auto',
            background: 'linear-gradient(90deg, transparent, var(--sage-500), transparent)',
          }}
        />
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          transition={{ delay: 0.7, duration: 0.4 }}
          style={{
            marginTop: 14, fontSize: '0.7rem', color: 'var(--ink-400)',
            letterSpacing: '0.16em', textTransform: 'uppercase', fontWeight: 500,
            display: 'inline-flex', alignItems: 'center', gap: 8,
          }}
        >
          <span style={{
            width: 6, height: 6, borderRadius: '50%',
            background: 'var(--sage-500)',
          }} className="pulse-dot" />
          Securing workspace
        </motion.div>
      </motion.div>
    </motion.div>
  )
}

export default function App() {
  const isAuthenticated = useAuthStore(s => s.isAuthenticated)
  const [page, setPage] = useState('dashboard')
  const [initializing, setInitializing] = useState(true)
  const isMobile = useIsMobile()
  const [theme, toggleTheme] = useTheme()

  if (initializing) return <Splash onFinish={() => setInitializing(false)} />

  if (!isAuthenticated) return <Login theme={theme} toggleTheme={toggleTheme} />

  const handleNavigate = (p) => setPage(p)

  const showTabBar = isMobile && page !== 'canvas'
  const padTop = page === 'canvas' ? 0 : 'calc(var(--topbar-h) + env(safe-area-inset-top))'
  const padBottom = showTabBar ? 'calc(var(--tabbar-h) + env(safe-area-inset-bottom))' : 0

  return (
    <div style={{ paddingTop: padTop, paddingBottom: padBottom }}>
      <TopBar page={page} onNavigate={handleNavigate} isMobile={isMobile} theme={theme} toggleTheme={toggleTheme} />
      <Suspense fallback={null}>
      <AnimatePresence mode="wait">
        <motion.div
          key={page}
          initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -6, filter: 'blur(3px)' }}
          transition={{ duration: 0.32, ease: [0.22,1,0.36,1] }}
        >
          {page === 'dashboard' && <Dashboard onNavigate={handleNavigate} isMobile={isMobile} />}
          {page === 'canvas'    && <Canvas    onNavigate={handleNavigate} isMobile={isMobile} />}
          {page === 'analytics' && <Analytics onNavigate={handleNavigate} isMobile={isMobile} />}
          {page === 'profile'   && <ProfileScreen onNavigate={handleNavigate} />}
        </motion.div>
      </AnimatePresence>
      </Suspense>
      {showTabBar && <BottomTabBar page={page} onNavigate={handleNavigate} />}
    </div>
  )
}
