import { useMemo } from 'react'
import {
  ArrowLeft, Activity, TrendingDown, Target, Workflow,
  AlertCircle, Sparkles, Zap,
} from 'lucide-react'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar, Cell, ComposedChart, LineChart, Line, Legend,
} from 'recharts'
import { useAppStore, NODE_TYPES_CONFIG, TREATMENT_PHASES, frequencyPerMonth } from '../store'
import { motion } from 'framer-motion'
import { CountUp, StaggerContainer, StaggerItem, FadeIn, Reveal, TrendBadge } from '../components/Motion'

// Resolve the CSS-var node colours back to concrete values for charts
const NODE_HEX = {
  trigger:      '#b8492f',
  thought:      '#6b5d8a',
  emotion:      '#c08a3e',
  sensation:    '#3d7491',
  behavior:     '#5b8463',
  outcome:      '#475940',
  intervention: '#c46a4f',
}

function formatDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d)) return iso
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function StatCard({ label, value, numericValue, decimals = 0, sub, trend, accent = 'var(--ink-700)', icon }) {
  const hasNum = typeof numericValue === 'number' && !isNaN(numericValue)
  return (
    <motion.div
      className="card-3d"
      whileHover={{ y: -4 }}
      style={{ padding: '18px 20px', position: 'relative', overflow: 'hidden' }}
    >
      {/* subtle accent gradient */}
      <span style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        background: `radial-gradient(120% 60% at 100% 0%, ${accent === 'var(--sage-700)' ? 'rgba(91,110,79,0.08)' : accent === 'var(--clay-700)' ? 'rgba(196,106,79,0.08)' : 'rgba(40,50,37,0.04)'}, transparent 70%)`,
      }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--ink-500)', position: 'relative' }}>
        {icon}
        <span className="eyebrow" style={{ color: 'var(--ink-500)' }}>{label}</span>
      </div>
      <div style={{
        marginTop: 10,
        fontFamily: 'var(--font-serif)', fontWeight: 500,
        fontSize: '2rem', color: accent, letterSpacing: '-0.02em', lineHeight: 1,
        fontFeatureSettings: '"tnum"',
        position: 'relative',
      }}>
        {hasNum ? <CountUp value={numericValue} decimals={decimals} /> : value}
      </div>
      <div style={{ marginTop: 6, fontSize: '0.82rem', color: 'var(--ink-600)', position: 'relative' }}>{sub}</div>
      {trend && (
        <motion.div
          initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.4 }}
          style={{
            marginTop: 8, display: 'inline-flex', alignItems: 'center', gap: 5,
            fontSize: '0.74rem', fontWeight: 600,
            color: trend.dir === 'down' ? 'var(--sage-700)' : trend.dir === 'up' ? 'var(--clay-700)' : 'var(--ink-500)',
            position: 'relative',
          }}
        >
          <motion.span
            animate={{ y: trend.dir === 'down' ? [0, 2, 0] : [0, -2, 0] }}
            transition={{ duration: 1.6, repeat: Infinity }}
          >
            {trend.dir === 'down' && <TrendingDown size={12} />}
          </motion.span>
          {trend.label}
        </motion.div>
      )}
    </motion.div>
  )
}

export default function Analytics({ onNavigate, isMobile }) {
  const { clients, sessions, activeClientId } = useAppStore()
  const activeClient = clients.find(c => c.id === activeClientId)
  const clientSessions = useMemo(
    () => sessions.filter(s => s.clientId === activeClientId)
                  .sort((a, b) => (a.date || '').localeCompare(b.date || '')),
    [sessions, activeClientId]
  )

  const series = clientSessions.map((s, i) => {
    const emoNodes = (s.nodes || []).filter(n => n.data?.type === 'emotion' || n.data?.type === 'sensation')
    const intensities = emoNodes.map(n => n.data?.intensity).filter(v => typeof v === 'number')
    const meanIntensity = intensities.length
      ? intensities.reduce((a, b) => a + b, 0) / intensities.length
      : (typeof s.affectMean === 'number' ? s.affectMean : null)
    const triggerNodes = (s.nodes || []).filter(n => n.data?.type === 'trigger')
    const triggerFreq = triggerNodes.reduce((sum, n) => {
      const perMo = frequencyPerMonth(n.data?.frequency, n.data?.frequencyUnit)
      return sum + (perMo ?? 0)
    }, 0)
    const triggerCount = triggerNodes.length
    const interventions = (s.nodes || []).filter(n => n.data?.type === 'intervention').length
    return {
      i: i + 1,
      name: formatDate(s.date),
      complexity: (s.nodes?.length || 0) + (s.edges?.length || 0),
      affect: meanIntensity ? Number(meanIntensity.toFixed(1)) : null,
      triggerFreq: triggerFreq > 0 ? Number(triggerFreq.toFixed(1)) : null,
      triggerCount,
      interventions,
      title: s.title,
      phq9: typeof s.phq9 === 'number' ? s.phq9 : null,
      gad7: typeof s.gad7 === 'number' ? s.gad7 : null,
    }
  })

  const allNodes = clientSessions.flatMap(s => s.nodes || [])
  const nodeFreq = allNodes.reduce((acc, n) => {
    const t = n.data?.type
    if (!t) return acc
    acc[t] = (acc[t] || 0) + 1
    return acc
  }, {})
  const distData = Object.entries(NODE_TYPES_CONFIG).map(([type, cfg]) => ({
    type, name: cfg.short, color: NODE_HEX[type] || '#b3b6a9', count: nodeFreq[type] || 0,
  }))

  // Derive outcome narrative
  const affectVals = series.map(s => s.affect).filter(v => typeof v === 'number')
  const affectStart = affectVals[0] ?? null
  const affectEnd   = affectVals[affectVals.length - 1] ?? null
  const affectDelta = (affectStart != null && affectEnd != null) ? (affectEnd - affectStart) : null
  const affectImproved = affectDelta != null && affectDelta < 0

  const freqVals = series.map(s => s.triggerFreq).filter(v => typeof v === 'number')
  const freqStart = freqVals[0] ?? null
  const freqEnd   = freqVals[freqVals.length - 1] ?? null
  const freqDelta = (freqStart != null && freqEnd != null) ? (freqEnd - freqStart) : null
  const freqImproved = freqDelta != null && freqDelta < 0
  const freqDropPct = (freqStart && freqStart > 0 && freqEnd != null)
    ? Math.round(((freqStart - freqEnd) / freqStart) * 100)
    : null

  const interventionsTotal = series.reduce((a, s) => a + (s.interventions || 0), 0)

  const phase = TREATMENT_PHASES.find(p => p.id === activeClient?.treatmentPhase)

  if (!activeClient) {
    return (
      <div style={{ padding: 40 }}>
        <button className="btn-ghost" onClick={() => onNavigate('dashboard')}><ArrowLeft size={14} /> Back</button>
        <div className="paper" style={{ marginTop: 24, padding: 40, textAlign: 'center' }}>
          <h2>Select a client first.</h2>
        </div>
      </div>
    )
  }

  return (
    <div style={{
      height: isMobile
        ? 'calc(100vh - var(--topbar-h) - var(--tabbar-h) - env(safe-area-inset-top) - env(safe-area-inset-bottom))'
        : 'calc(100vh - var(--topbar-h))',
      overflowY: 'auto',
      padding: isMobile ? '20px 16px 32px' : '36px 40px 80px',
      background: 'var(--bg-base)',
    }}>
      <div style={{ maxWidth: 1180, marginInline: 'auto' }}>

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22,1,0.36,1] }}
          style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 28 }}
        >
          <button
            id="back-dashboard-btn"
            onClick={() => onNavigate('dashboard')}
            className="btn-quiet"
            style={{ marginTop: 4 }}
          >
            <ArrowLeft size={15} /> Back
          </button>
          <div style={{ flex: 1 }}>
            <div className="eyebrow">Outcome review</div>
            <h1 style={{ marginTop: 4 }}>
              {activeClient.name} <span className="serif-italic" style={{ color: 'var(--ink-500)', fontSize: '1.1rem', fontWeight: 400 }}>· {phase?.label}</span>
            </h1>
            <p style={{ marginTop: 6, color: 'var(--ink-600)', fontSize: '0.95rem', lineHeight: 1.55 }}>
              {clientSessions.length < 2
                ? 'Begin to map at least two sessions to surface comparative outcome data.'
                : `${clientSessions.length} sessions on file · ${interventionsTotal} interventions deployed across the formulation.`}
            </p>
          </div>
        </motion.div>

        {/* Insufficient data */}
        {clientSessions.length < 2 ? (
          <div className="paper" style={{ padding: '60px 32px', textAlign: 'center' }}>
            <AlertCircle size={22} color="var(--ink-500)" strokeWidth={1.6} />
            <h2 className="serif-italic" style={{ fontFamily: 'var(--font-serif)', marginTop: 10, fontSize: '1.3rem', color: 'var(--ink-700)' }}>
              Two or more sessions required.
            </h2>
            <p style={{ marginTop: 10, color: 'var(--ink-600)', maxWidth: 460, marginInline: 'auto', lineHeight: 1.6 }}>
              Outcome metrics depend on at least two formulation maps so we can compare affect intensity and pattern complexity over time.
            </p>
          </div>
        ) : (
          <>
            {/* KPI strip — actually-derived metrics */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)',
              gap: isMobile ? 10 : 14,
            }}>
              <StatCard
                label="Affect at intake"
                numericValue={affectStart}
                decimals={1}
                value="—"
                sub="mean intensity, first session"
                accent="var(--ink-800)"
                icon={<Activity size={14} />}
              />
              <StatCard
                label="Affect now"
                numericValue={affectEnd}
                decimals={1}
                value="—"
                sub="most recent session"
                accent={affectImproved ? 'var(--sage-700)' : 'var(--ink-800)'}
                icon={<Activity size={14} />}
                trend={affectDelta != null ? {
                  dir: affectImproved ? 'down' : 'up',
                  label: `${affectDelta > 0 ? '+' : ''}${affectDelta.toFixed(1)} since intake`,
                } : null}
              />
              <StatCard
                label="Trigger frequency"
                numericValue={freqEnd}
                decimals={1}
                value={freqEnd != null ? String(freqEnd) : '—'}
                sub={freqStart != null ? `from ${freqStart.toFixed(1)} at intake · /mo` : 'events per month'}
                accent={freqImproved ? 'var(--sage-700)' : 'var(--ink-800)'}
                icon={<Zap size={14} />}
                trend={freqDelta != null ? {
                  dir: freqImproved ? 'down' : 'up',
                  label: `${freqDelta > 0 ? '+' : ''}${freqDelta.toFixed(1)} /mo${freqDropPct != null ? ` · ${freqDropPct > 0 ? '−' : '+'}${Math.abs(freqDropPct)}%` : ''}`,
                } : null}
              />
              <StatCard
                label="Interventions"
                numericValue={interventionsTotal}
                value={String(interventionsTotal)}
                sub="techniques placed in formulation"
                accent="var(--clay-700)"
                icon={<Target size={14} />}
              />
            </div>

            {/* Charts row */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: isMobile ? '1fr' : '1.6fr 1fr',
              gap: isMobile ? 14 : 18,
              marginTop: isMobile ? 16 : 22,
            }}>

              {/* Affect over time */}
              <Reveal delay={0.1}>
              <motion.div className="card-3d" whileHover={{ y: -2 }} style={{ padding: 22 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <div>
                    <div className="eyebrow">Subjective affect</div>
                    <h3 style={{ marginTop: 4 }}>Intensity across sessions</h3>
                  </div>
                  <span style={{ fontSize: '0.78rem', color: 'var(--ink-500)' }}>
                    SUDs scale, 0–10 · lower is better
                  </span>
                </div>
                <div style={{ width: '100%', height: 280, marginTop: 14 }}>
                  <ResponsiveContainer>
                    <AreaChart data={series} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="gradAffect" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%"  stopColor="#5b6e4f" stopOpacity={0.28} />
                          <stop offset="100%" stopColor="#5b6e4f" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ece7d8" />
                      <XAxis dataKey="name" fontSize={11} stroke="#8f9489" axisLine={false} tickLine={false} dy={6} />
                      <YAxis domain={[0, 10]} fontSize={11} stroke="#8f9489" axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          background: '#fff', border: '1px solid #e3ddcc',
                          borderRadius: 8, fontSize: '0.78rem',
                          fontFamily: 'var(--font-sans)',
                          boxShadow: '0 8px 22px rgba(40,50,37,0.08)',
                        }}
                        labelStyle={{ color: '#3d4540', fontWeight: 600 }}
                      />
                      <Area type="monotone" dataKey="affect" stroke="#475940" strokeWidth={2}
                            fill="url(#gradAffect)" dot={{ r: 3, fill: '#475940' }} activeDot={{ r: 5 }} connectNulls />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                {affectDelta != null && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.6, duration: 0.5 }}
                    style={{
                      marginTop: 12, padding: '10px 14px',
                      borderRadius: 8,
                      background: affectImproved ? 'var(--sage-50)' : 'var(--bg-tint)',
                      border: '1px solid', borderColor: affectImproved ? 'var(--sage-100)' : 'var(--rule)',
                      display: 'flex', gap: 10, alignItems: 'flex-start',
                    }}
                  >
                    <motion.span
                      animate={{ rotate: [0, 14, -10, 0], scale: [1, 1.15, 1] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
                      style={{ marginTop: 2, display: 'inline-block' }}
                    >
                      <Sparkles size={14} color={affectImproved ? 'var(--sage-700)' : 'var(--ink-600)'} />
                    </motion.span>
                    <div style={{ fontSize: '0.84rem', color: 'var(--ink-700)', lineHeight: 1.5 }}>
                      Mean affect intensity has{' '}
                      <strong style={{ color: affectImproved ? 'var(--sage-700)' : 'var(--ink-900)' }}>
                        {affectImproved ? 'decreased' : 'increased'} by {Math.abs(affectDelta).toFixed(1)} points
                      </strong>{' '}
                      since intake — {affectImproved
                        ? 'consistent with successful intervention engagement.'
                        : 'consider reviewing the maintaining cycle and intervention fidelity.'}
                    </div>
                  </motion.div>
                )}
              </motion.div>
              </Reveal>

              {/* Pattern composition */}
              <Reveal delay={0.2}>
              <motion.div className="card-3d" whileHover={{ y: -2 }} style={{ padding: 22 }}>
                <div className="eyebrow">Formulation composition</div>
                <h3 style={{ marginTop: 4 }}>Pattern emphasis</h3>

                <div style={{ width: '100%', height: 220, marginTop: 14 }}>
                  <ResponsiveContainer>
                    <BarChart data={distData} layout="vertical" margin={{ left: 0, right: 12, top: 4, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#ece7d8" />
                      <XAxis type="number" fontSize={10} stroke="#8f9489" axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" fontSize={11} stroke="#3d4540" axisLine={false} tickLine={false} width={70} />
                      <Tooltip
                        contentStyle={{
                          background: '#fff', border: '1px solid #e3ddcc',
                          borderRadius: 8, fontSize: '0.78rem',
                        }}
                      />
                      <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                        {distData.map((d, i) => <Cell key={i} fill={d.color} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div style={{
                  marginTop: 8, fontSize: '0.78rem', color: 'var(--ink-500)', lineHeight: 1.5,
                }}>
                  Distribution of node types across all sessions. Heavily-weighted areas often indicate where the maintaining cycle concentrates.
                </div>
              </motion.div>
              </Reveal>
            </div>

            {/* Trigger frequency over time — outcome attributable to intervention */}
            <Reveal delay={0.15}>
            <motion.div className="card-3d" whileHover={{ y: -2 }} style={{ padding: 22, marginTop: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <div className="eyebrow">Trigger frequency · outcome</div>
                  <h3 style={{ marginTop: 4 }}>Activating events per month</h3>
                </div>
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-500)' }}>
                  Sum across triggers · interventions overlay
                </span>
              </div>

              {freqVals.length < 1 ? (
                <div style={{
                  marginTop: 14, padding: '24px 18px',
                  borderRadius: 8, border: '1px dashed var(--rule)',
                  fontSize: '0.85rem', color: 'var(--ink-500)', textAlign: 'center', lineHeight: 1.5,
                }}>
                  Add a frequency value to your trigger nodes to plot how often activating events occur — and watch it drop as interventions land.
                </div>
              ) : (
                <>
                  <div style={{ width: '100%', height: 240, marginTop: 12 }}>
                    <ResponsiveContainer>
                      <ComposedChart data={series} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                        <defs>
                          <linearGradient id="gradFreq" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%"  stopColor="#c46a4f" stopOpacity={0.30} />
                            <stop offset="100%" stopColor="#c46a4f" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ece7d8" />
                        <XAxis dataKey="name" fontSize={11} stroke="#8f9489" axisLine={false} tickLine={false} dy={6} />
                        <YAxis fontSize={11} stroke="#8f9489" axisLine={false} tickLine={false} allowDecimals />
                        <Tooltip
                          contentStyle={{
                            background: '#fff', border: '1px solid #e3ddcc',
                            borderRadius: 8, fontSize: '0.78rem',
                            boxShadow: '0 8px 22px rgba(40,50,37,0.08)',
                          }}
                          labelStyle={{ color: '#3d4540', fontWeight: 600 }}
                          formatter={(value, key) => {
                            if (key === 'triggerFreq')   return [value, 'Frequency /mo']
                            if (key === 'interventions') return [value, 'Interventions']
                            return [value, key]
                          }}
                        />
                        <Bar dataKey="interventions" fill="rgba(91,110,79,0.22)" radius={[3, 3, 0, 0]} />
                        <Area
                          type="monotone" dataKey="triggerFreq"
                          stroke="#c46a4f" strokeWidth={2}
                          fill="url(#gradFreq)"
                          dot={{ r: 3, fill: '#c46a4f' }} activeDot={{ r: 5 }}
                          connectNulls
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>

                  {freqDelta != null && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.5, duration: 0.45 }}
                      style={{
                        marginTop: 10, padding: '10px 14px',
                        borderRadius: 8,
                        background: freqImproved ? 'var(--sage-50)' : 'var(--bg-tint)',
                        border: '1px solid', borderColor: freqImproved ? 'var(--sage-100)' : 'var(--rule)',
                        display: 'flex', gap: 10, alignItems: 'flex-start',
                      }}
                    >
                      <Sparkles size={14} color={freqImproved ? 'var(--sage-700)' : 'var(--ink-600)'} style={{ marginTop: 2 }} />
                      <div style={{ fontSize: '0.84rem', color: 'var(--ink-700)', lineHeight: 1.5 }}>
                        Activating events have{' '}
                        <strong style={{ color: freqImproved ? 'var(--sage-700)' : 'var(--ink-900)' }}>
                          {freqImproved ? 'dropped' : 'risen'} by {Math.abs(freqDelta).toFixed(1)} /mo
                          {freqDropPct != null ? ` (${freqDropPct > 0 ? '−' : '+'}${Math.abs(freqDropPct)}%)` : ''}
                        </strong>{' '}
                        since intake — {freqImproved
                          ? `${interventionsTotal} intervention${interventionsTotal === 1 ? '' : 's'} appear to be reducing exposure to maintaining triggers.`
                          : 'consider revisiting trigger identification and intervention fit.'}
                      </div>
                    </motion.div>
                  )}
                </>
              )}
            </motion.div>
            </Reveal>

            {/* PHQ-9 / GAD-7 trend */}
            {series.some(s => s.phq9 != null || s.gad7 != null) && (
              <Reveal delay={0.2}>
              <motion.div className="card-3d" whileHover={{ y: -2 }} style={{ padding: 22, marginTop: 14 }}>
                <div>
                  <div className="eyebrow">Standardised measures</div>
                  <h3 style={{ marginTop: 4 }}>PHQ-9 · GAD-7 across sessions</h3>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)', marginTop: 4 }}>
                  Lower is better · PHQ-9 depression (0–27) · GAD-7 anxiety (0–21)
                </div>
                <div style={{ width: '100%', height: 240, marginTop: 14 }}>
                  <ResponsiveContainer>
                    <LineChart data={series} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ece7d8" />
                      <XAxis dataKey="name" fontSize={11} stroke="#8f9489" axisLine={false} tickLine={false} dy={6} />
                      <YAxis domain={[0, 30]} fontSize={11} stroke="#8f9489" axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{ background: '#fff', border: '1px solid #e3ddcc', borderRadius: 8, fontSize: '0.78rem', boxShadow: '0 8px 22px rgba(40,50,37,0.08)' }}
                        labelStyle={{ color: '#3d4540', fontWeight: 600 }}
                        formatter={(value, key) => [value, key === 'phq9' ? 'PHQ-9' : 'GAD-7']}
                      />
                      <Legend
                        formatter={v => v === 'phq9' ? 'PHQ-9' : 'GAD-7'}
                        wrapperStyle={{ fontSize: '0.74rem', paddingTop: 8 }}
                      />
                      <Line type="monotone" dataKey="phq9" stroke="#6b5d8a" strokeWidth={2}
                            dot={{ r: 3, fill: '#6b5d8a' }} activeDot={{ r: 5 }} connectNulls />
                      <Line type="monotone" dataKey="gad7" stroke="#c08a3e" strokeWidth={2}
                            dot={{ r: 3, fill: '#c08a3e' }} activeDot={{ r: 5 }} connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </motion.div>
              </Reveal>
            )}

            {/* Session table */}
            <Reveal delay={0.05}>
            <motion.div className="card-3d" style={{ padding: 22, marginTop: 18 }}>
              <div className="eyebrow">Per-session record</div>
              <h3 style={{ marginTop: 4 }}>Sessions</h3>

              <div style={{ marginTop: 14, overflowX: 'auto', overflowY: 'hidden', borderRadius: 8, border: '1px solid var(--rule)' }}>
                <table style={{ width: '100%', minWidth: isMobile ? 560 : 'auto', borderCollapse: 'collapse', fontFamily: 'var(--font-sans)' }}>
                  <thead>
                    <tr style={{ background: 'var(--bg-base)' }}>
                      <Th>#</Th>
                      <Th>Date</Th>
                      <Th>Session</Th>
                      <Th align="right">Affect</Th>
                      <Th align="right">PHQ-9</Th>
                      <Th align="right">GAD-7</Th>
                      <Th align="right">Trigger /mo</Th>
                      <Th align="right">Nodes</Th>
                      <Th align="right">Edges</Th>
                      <Th align="right">Interventions</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {series.map((s, i) => (
                      <motion.tr
                        key={i}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.05 * i, duration: 0.35 }}
                        whileHover={{ backgroundColor: 'rgba(91,110,79,0.04)' }}
                        style={{ borderTop: '1px solid var(--rule-soft)' }}
                      >
                        <Td muted>{s.i}</Td>
                        <Td muted mono>{s.name}</Td>
                        <Td>
                          <span style={{ fontFamily: 'var(--font-serif)', fontWeight: 500 }}>{s.title}</span>
                        </Td>
                        <Td align="right" mono>{s.affect ?? '—'}</Td>
                        <Td align="right" mono>{s.phq9 ?? '—'}</Td>
                        <Td align="right" mono>{s.gad7 ?? '—'}</Td>
                        <Td align="right" mono>{s.triggerFreq ?? '—'}</Td>
                        <Td align="right" mono>{clientSessions[i].nodes?.length || 0}</Td>
                        <Td align="right" mono>{clientSessions[i].edges?.length || 0}</Td>
                        <Td align="right" mono>{s.interventions}</Td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
            </Reveal>
          </>
        )}
      </div>
    </div>
  )
}

function Th({ children, align }) {
  return <th style={{
    textAlign: align || 'left',
    padding: '10px 14px',
    fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase',
    color: 'var(--ink-500)',
  }}>{children}</th>
}
function Td({ children, align, muted, mono }) {
  return <td style={{
    textAlign: align || 'left',
    padding: '12px 14px',
    fontSize: '0.86rem',
    color: muted ? 'var(--ink-500)' : 'var(--ink-800)',
    fontFamily: mono ? 'var(--font-mono)' : 'var(--font-sans)',
    fontFeatureSettings: mono ? '"tnum"' : 'inherit',
  }}>{children}</td>
}
