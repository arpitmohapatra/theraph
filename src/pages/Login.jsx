import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Lock, Eye, EyeOff, AlertTriangle, ShieldCheck, FileLock2,
  KeyRound, ArrowRight, Quote, Sun, Moon,
} from 'lucide-react'
import { useAuthStore } from '../store'
import { BrandMark, WordMark } from '../App'
import { StaggerContainer, StaggerItem, FadeIn } from '../components/Motion'

const DEMO_ACCOUNTS = [
  { email: 'clinician@theragraph.app', password: 'demo1234', role: 'counsellor', name: 'Dr. Sarah Chen',  credential: 'PhD, Clinical Psychologist' },
  { email: 'supervisor@theragraph.app', password: 'demo1234', role: 'counsellor', name: 'Dr. Marcus Reid', credential: 'Clinical Director' },
]

export default function Login({ theme, toggleTheme }) {
  const login = useAuthStore(s => s.login)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    setTimeout(() => {
      const acct = DEMO_ACCOUNTS.find(a => a.email === email && a.password === password)
      if (acct) login({ email: acct.email, name: acct.name }, acct.role)
      else setError('Credentials not recognised. Use a demo account below.')
      setLoading(false)
    }, 600)
  }

  const autofill = (acct) => { setEmail(acct.email); setPassword(acct.password); setError('') }

  return (
    <div className="login-shell" style={{
      display: 'flex', height: '100vh', overflow: 'hidden',
      background: 'var(--bg-base)',
    }}>
      <style>{`
        @media (max-width: 900px) {
          .login-shell { flex-direction: column !important; height: 100dvh !important; overflow-y: auto !important; }
          .login-shell .login-pitch { flex: none !important; padding: 28px 20px !important; }
          .login-shell .login-pitch h1 { font-size: 2rem !important; }
          .login-shell .login-pitch .login-features { grid-template-columns: 1fr !important; gap: 16px !important; }
          .login-shell .login-pitch .login-quote { display: none !important; }
          .login-shell .login-pitch .login-trust { gap: 12px !important; flex-wrap: wrap; }
          .login-shell .login-form { flex: none !important; padding: 24px 20px 40px !important; }
        }
      `}</style>

      {/* ── Left: Pitch panel ───────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}
        className="paper-grain mesh-bg login-pitch"
        style={{
          flex: 1.15,
          display: 'flex', flexDirection: 'column',
          padding: '40px 56px',
          background: 'var(--bg-base)',
          borderRight: '1px solid var(--rule)',
          position: 'relative', overflowY: 'auto', overflowX: 'hidden',
          minHeight: 0,
        }}
      >
        {/* Brand + theme toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 'auto' }}>
          <BrandMark size={32} />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <WordMark />
            <span className="eyebrow" style={{ marginTop: 1 }}>Clinical Workspace · Beta</span>
          </div>
          <div style={{ flex: 1 }} />
          {toggleTheme && (
            <motion.button
              type="button"
              onClick={toggleTheme}
              className="theme-toggle"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              whileTap={{ scale: 0.92 }}
            >
              {theme === 'dark' ? <Sun size={15} strokeWidth={1.8} /> : <Moon size={15} strokeWidth={1.8} />}
            </motion.button>
          )}
        </div>

        {/* Hero copy */}
        <StaggerContainer style={{ maxWidth: 540, margin: '40px 0' }} delay={0.1}>
          <StaggerItem>
            <div className="eyebrow" style={{ color: 'var(--sage-600)' }}>For psychotherapists & counselling clinicians</div>
          </StaggerItem>
          <StaggerItem>
            <h1 style={{
              fontFamily: 'var(--font-serif)', fontWeight: 500,
              fontSize: 'clamp(2.4rem, 4.2vw, 3.4rem)', lineHeight: 1.05,
              letterSpacing: '-0.025em', color: 'var(--ink-900)',
              marginTop: 18,
            }}>
              Case formulation,<br />
              <motion.span
                initial={{ backgroundSize: '0% 100%' }}
                animate={{ backgroundSize: '100% 100%' }}
                transition={{ delay: 0.7, duration: 0.9, ease: [0.22,1,0.36,1] }}
                className="serif-italic"
                style={{
                  color: 'var(--sage-700)',
                  background: 'linear-gradient(120deg, rgba(91,110,79,0.12), rgba(196,106,79,0.10))',
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: '0 90%',
                  backgroundSize: '0% 100%',
                  paddingInline: 4,
                  borderRadius: 4,
                }}
              >made visible.</motion.span>
            </h1>
          </StaggerItem>
          <StaggerItem>
            <p style={{
              marginTop: 22, fontSize: '1.05rem', lineHeight: 1.55,
              color: 'var(--ink-700)', fontWeight: 400, maxWidth: 480,
            }}>
              A practitioner-grade workspace for mapping presenting concerns, planning interventions,
              and tracking outcomes — in the room with your client, between sessions, and across
              an entire course of care.
            </p>
          </StaggerItem>

          {/* Three feature points, editorial style */}
          <StaggerItem>
            <StaggerContainer className="login-features" style={{
              marginTop: 36,
              display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '22px 32px',
              maxWidth: 520,
            }} delay={0.5}>
              {[
                { eyebrow: 'In-session', title: 'Live formulation map',  body: 'Sketch CBT, ACT, or schema cycles collaboratively as the client speaks.' },
                { eyebrow: 'Between sessions', title: 'Structured notes', body: 'Notes attach to the formulation — never lose the link between insight and intervention.' },
                { eyebrow: 'Across episodes', title: 'Outcome tracking',  body: 'Watch affect intensity, pattern complexity, and engagement evolve over time.' },
                { eyebrow: 'For your practice', title: 'Quietly secure',  body: 'Field-level encryption, audit trails, role-based access — without the EHR bloat.' },
              ].map((f, i) => (
                <StaggerItem key={i}>
                  <div className="eyebrow">{f.eyebrow}</div>
                  <div style={{
                    fontFamily: 'var(--font-serif)', fontSize: '1.05rem',
                    fontWeight: 500, color: 'var(--ink-900)', marginTop: 4,
                    letterSpacing: '-0.01em',
                  }}>{f.title}</div>
                  <div style={{
                    fontSize: '0.85rem', color: 'var(--ink-600)',
                    lineHeight: 1.5, marginTop: 4,
                  }}>{f.body}</div>
                </StaggerItem>
              ))}
            </StaggerContainer>
          </StaggerItem>
        </StaggerContainer>

        {/* Testimonial pull-quote */}
        <div className="login-quote glass-surface" style={{
          maxWidth: 540, padding: '20px 22px',
          borderLeft: '2px solid var(--sage-500)',
          borderRadius: 6,
        }}>
          <Quote size={14} color="var(--sage-600)" strokeWidth={1.6} />
          <div style={{
            fontFamily: 'var(--font-serif)', fontStyle: 'italic',
            fontSize: '1rem', lineHeight: 1.5, color: 'var(--ink-800)',
            marginTop: 8,
          }}>
            "Clients see their own pattern emerge on screen. The formulation stops being mine and
            starts being theirs — that shift alone has changed how I run sessions."
          </div>
          <div style={{ marginTop: 10, fontSize: '0.78rem', color: 'var(--ink-500)' }}>
            <span style={{ fontWeight: 600, color: 'var(--ink-700)' }}>Dr. Imani Coleman</span>
            <span> · Clinical Psychologist, Bristol </span>
          </div>
        </div>

        {/* Footer trust bar */}
        <div className="login-trust" style={{
          display: 'flex', alignItems: 'center', gap: 22,
          marginTop: 28, paddingTop: 18,
          borderTop: '1px solid var(--rule)',
          fontSize: '0.74rem', color: 'var(--ink-500)',
        }}>
          {[
            { icon: <ShieldCheck size={14} strokeWidth={1.6} />, label: 'HIPAA-ready by design' },
            { icon: <FileLock2  size={14} strokeWidth={1.6} />, label: 'Client-side data isolation' },
            { icon: <KeyRound   size={14} strokeWidth={1.6} />, label: 'Role-based workflows' },
          ].map((it, i) => (
            <div key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <span style={{ color: 'var(--sage-600)' }}>{it.icon}</span>
              <span>{it.label}</span>
            </div>
          ))}
        </div>
      </motion.div>

      {/* ── Right: Sign in ──────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5 }}
        className="login-form"
        style={{
          flex: 0.95, display: 'flex', flexDirection: 'column',
          alignItems: 'center',
          padding: '40px',
          background: 'var(--bg-surface)',
          position: 'relative',
          overflowY: 'auto', overflowX: 'hidden',
          minHeight: 0,
        }}
      >
        <div style={{ width: '100%', maxWidth: 380, margin: 'auto 0' }}>
          <FadeIn delay={0.05}>
          <h2 style={{
            fontFamily: 'var(--font-serif)', fontWeight: 500,
            fontSize: '1.85rem', color: 'var(--ink-900)', letterSpacing: '-0.018em',
          }}>
            Sign in
          </h2>
          </FadeIn>
          <FadeIn delay={0.12}>
          <p style={{
            marginTop: 6, fontSize: '0.92rem', color: 'var(--ink-600)', lineHeight: 1.5,
          }}>
            Access your secure clinical workspace.
          </p>
          </FadeIn>

          <motion.form
            onSubmit={handleSubmit}
            initial="hidden" animate="show"
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.18 } } }}
            style={{ marginTop: 28, display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <motion.div variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}>
              <label className="eyebrow" htmlFor="login-email" style={{ display: 'block', marginBottom: 7 }}>
                Work email
              </label>
              <input
                id="login-email"
                className="input"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="Email"
                required
                autoComplete="email"
                style={{ height: 44 }}
              />
            </motion.div>

            <motion.div variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 7 }}>
                <label className="eyebrow" htmlFor="login-password">Password</label>
                <button type="button" className="btn-quiet" style={{ padding: '2px 4px', fontSize: '0.72rem' }}>Forgot?</button>
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-password"
                  className="input"
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Password"
                  required
                  autoComplete="current-password"
                  style={{ paddingRight: 42, height: 44 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPw(v => !v)}
                  style={{
                    position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', color: 'var(--ink-500)',
                    cursor: 'pointer', padding: 4,
                  }}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </motion.div>

            {error && (
              <motion.div
                initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: [0, -6, 6, -3, 3, 0] }}
                transition={{ duration: 0.4 }}
                style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '10px 14px', background: '#f9ece6',
                border: '1px solid #ecd6cb', borderRadius: 8,
                color: 'var(--alert-500)', fontSize: '0.82rem', fontWeight: 500,
              }}>
                <AlertTriangle size={14} /> {error}
              </motion.div>
            )}

            <motion.button
              id="login-submit" className="btn-primary" type="submit" disabled={loading}
              variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              style={{ height: 44, justifyContent: 'center' }}
            >
              {loading ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 14, height: 14, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fbfaf4', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.6s linear infinite' }} />
                  Signing in…
                </span>
              ) : (
                <><Lock size={14} strokeWidth={2} /> Sign in to workspace</>
              )}
            </motion.button>
          </motion.form>

          {/* Demo accounts */}
          <motion.div
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.45, ease: [0.22,1,0.36,1] }}
            style={{ marginTop: 32 }}
          >
            <div className="hairline" style={{ marginBottom: 18 }} />
            <div className="eyebrow" style={{ marginBottom: 10 }}>Demo access</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {DEMO_ACCOUNTS.map((a, i) => (
                <motion.button
                  key={a.email}
                  id={`demo-${a.role}`}
                  onClick={() => autofill(a)}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.6 + i * 0.06, duration: 0.4 }}
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.98 }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: '11px 14px',
                    background: 'var(--bg-base)',
                    border: '1px solid var(--rule)',
                    borderRadius: 8,
                    cursor: 'pointer', transition: 'all 0.15s ease',
                    textAlign: 'left',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--sage-500)'; e.currentTarget.style.background = 'var(--sage-50)' }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--rule)';     e.currentTarget.style.background = 'var(--bg-base)' }}
                >
                  <span style={{
                    width: 30, height: 30, borderRadius: '50%',
                    background: 'var(--avatar-bg)', color: 'var(--avatar-fg)',
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '0.7rem', fontWeight: 600,
                  }}>
                    {a.name.split(' ').map(n => n[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--ink-900)' }}>{a.name}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--ink-500)' }}>{a.credential}</div>
                  </div>
                  <ArrowRight size={14} color="var(--ink-400)" />
                </motion.button>
              ))}
            </div>
          </motion.div>

          <div style={{
            marginTop: 28, paddingTop: 18,
            borderTop: '1px solid var(--rule-soft)',
            fontSize: '0.74rem', color: 'var(--ink-500)', lineHeight: 1.6,
          }}>
            By signing in you confirm you are a licensed mental-health professional
            and accept TheraGraph's clinical use terms.
          </div>

          <div style={{
            marginTop: 14,
            display: 'inline-flex', alignItems: 'center', gap: 7,
            padding: '5px 10px', borderRadius: 99,
            background: '#f8eedb', border: '1px solid #ebd9b3',
            fontSize: '0.68rem', fontWeight: 600, color: '#7a5b27',
          }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#c08a3e' }} />
            Demo mode — data stored locally in your browser
          </div>
        </div>

        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </motion.div>
    </div>
  )
}
