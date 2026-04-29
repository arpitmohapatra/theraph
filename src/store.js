import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// ─── Auth Store ──────────────────────────────────────────────────
export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      role: null, // 'counsellor' | 'client'
      isAuthenticated: false,

      login: (user, role) => set({ user, role, isAuthenticated: true }),
      logout: () => set({ user: null, role: null, isAuthenticated: false }),
    }),
    { name: 'theragraph-auth' }
  )
)

// ─── Node Type Config ─────────────────────────────────────────────
// `iconKey` maps to a Lucide icon, resolved in NodeTypes.jsx
// Refined node taxonomy uses CBT/SFT formulation language.
export const NODE_TYPES_CONFIG = {
  trigger: {
    label: 'Activating event',
    short: 'Trigger',
    color: 'var(--node-trigger)',
    iconKey: 'Zap',
    description: 'Internal or external situation that activates the pattern',
  },
  thought: {
    label: 'Cognition',
    short: 'Thought',
    color: 'var(--node-thought)',
    iconKey: 'BrainCircuit',
    description: 'Automatic thought, appraisal, or core belief',
  },
  emotion: {
    label: 'Affect',
    short: 'Emotion',
    color: 'var(--node-emotion)',
    iconKey: 'Waves',
    description: 'Felt emotional response and intensity',
  },
  sensation: {
    label: 'Somatic',
    short: 'Body',
    color: 'var(--node-sensation)',
    iconKey: 'Activity',
    description: 'Bodily sensation or physiological response',
  },
  behavior: {
    label: 'Behaviour',
    short: 'Action',
    color: 'var(--node-behavior)',
    iconKey: 'Footprints',
    description: 'Action, avoidance, or safety behaviour',
  },
  outcome: {
    label: 'Consequence',
    short: 'Outcome',
    color: 'var(--node-outcome)',
    iconKey: 'CornerDownRight',
    description: 'Short- and long-term consequences that maintain the cycle',
  },
  intervention: {
    label: 'Intervention',
    short: 'Plan',
    color: 'var(--node-intervention)',
    iconKey: 'Sprout',
    description: 'Therapeutic technique introduced to interrupt or shift the cycle',
  },
}

// ─── Relation labels — derive a clinical default for new edges ──
// Indexed by `${sourceType}->${targetType}`. Falls back to a generic.
export const RELATION_LABELS = {
  'trigger->thought':       'activates',
  'trigger->emotion':       'triggers',
  'trigger->sensation':     'elicits',
  'trigger->behavior':      'prompts',
  'thought->emotion':       'evokes',
  'thought->sensation':     'manifests as',
  'thought->behavior':      'drives',
  'thought->outcome':       'shapes',
  'emotion->thought':       'biases',
  'emotion->sensation':     'manifests as',
  'emotion->behavior':      'drives',
  'emotion->outcome':       'colours',
  'sensation->emotion':     'amplifies',
  'sensation->thought':     'is read as',
  'sensation->behavior':    'leads to',
  'behavior->outcome':      'produces',
  'behavior->emotion':      'reinforces',
  'behavior->thought':      'confirms',
  'outcome->trigger':       'primes',
  'outcome->thought':       'reinforces',
  'outcome->emotion':       'reinforces',
  'intervention->thought':  'challenges',
  'intervention->emotion':  'regulates',
  'intervention->sensation':'down-regulates',
  'intervention->behavior': 'replaces',
  'intervention->outcome':  'reshapes',
  'intervention->trigger':  'reframes',
}

export function relationLabel(sourceType, targetType) {
  return RELATION_LABELS[`${sourceType}->${targetType}`] || 'leads to'
}

// ─── Frequency units (trigger nodes) ────────────────────────────
export const FREQUENCY_UNITS = [
  { id: 'day',   label: 'per day',   short: '/d',  perMonth: 30 },
  { id: 'week',  label: 'per week',  short: '/wk', perMonth: 4 },
  { id: 'month', label: 'per month', short: '/mo', perMonth: 1 },
]
export const FREQUENCY_UNIT_MAP = Object.fromEntries(FREQUENCY_UNITS.map(u => [u.id, u]))
export function frequencyPerMonth(value, unit) {
  if (typeof value !== 'number' || isNaN(value)) return null
  const u = FREQUENCY_UNIT_MAP[unit] || FREQUENCY_UNIT_MAP.month
  return value * u.perMonth
}

// ─── Treatment phases (used in dashboard / canvas) ──────────────
export const TREATMENT_PHASES = [
  { id: 'intake',       label: 'Intake & Assessment',  color: 'var(--ink-500)' },
  { id: 'formulation',  label: 'Case Formulation',     color: 'var(--node-thought)' },
  { id: 'active',       label: 'Active Treatment',     color: 'var(--sage-600)' },
  { id: 'consolidation',label: 'Consolidation',        color: 'var(--node-emotion)' },
  { id: 'discharge',    label: 'Discharge Planning',   color: 'var(--clay-600)' },
]

const generateId = () => Math.random().toString(36).slice(2, 10)

// ─── Pre-defined intervention library ───────────────────────────
export const INTERVENTION_LIBRARY = [
  { id: 'i1', title: 'Cognitive restructuring',        category: 'CBT',         description: 'Identify, examine, and reframe distorted automatic thoughts using a thought record.' },
  { id: 'i2', title: 'Behavioural activation',         category: 'CBT',         description: 'Schedule mastery and pleasure activities to reverse depressive avoidance loops.' },
  { id: 'i3', title: 'Behavioural experiment',         category: 'CBT',         description: 'Test a specific belief by predicting an outcome and gathering evidence in vivo.' },
  { id: 'i4', title: 'Box breathing (4-4-4-4)',        category: 'Somatic',     description: 'Down-regulate sympathetic arousal via paced respiration.' },
  { id: 'i5', title: 'Values clarification',           category: 'ACT',         description: 'Articulate life domains and committed actions aligned with personal values.' },
  { id: 'i6', title: 'Cognitive defusion',             category: 'ACT',         description: 'Observe thoughts as mental events rather than literal truths.' },
  { id: 'i7', title: 'Progressive muscle relaxation',  category: 'Somatic',     description: 'Sequenced tension–release through major muscle groups.' },
  { id: 'i8', title: 'Imagery rescripting',            category: 'Trauma',      description: 'Re-author distressing memory imagery to reduce intrusion frequency.' },
]

export const useAppStore = create(
  persist(
    (set, get) => ({
      clients: [],
      sessions: [],
      activeClientId: null,
      activeSessionId: null,

      // Client CRUD
      addClient: (data) => {
        const initials = (data.name || 'New Client')
          .split(' ').map(n => n[0]).filter(Boolean).join('').slice(0, 2).toUpperCase()
        const client = {
          id: generateId(),
          initials,
          code: `${initials}-${new Date().getFullYear().toString().slice(-2)}${(Math.random() * 99 | 0).toString().padStart(2, '0')}`,
          presentingConcern: data.presentingConcern || data.diagnosis || 'Not yet specified',
          modality: data.modality || 'CBT',
          treatmentPhase: 'intake',
          riskLevel: 'low',
          status: 'active',
          lastContact: new Date().toISOString().split('T')[0],
          ...data,
        }
        set(s => ({ clients: [...s.clients, client] }))
      },
      updateClient: (id, data) => set(s => ({ clients: s.clients.map(c => c.id === id ? { ...c, ...data } : c) })),
      deleteClient: (id) => set(s => ({ clients: s.clients.filter(c => c.id !== id), sessions: s.sessions.filter(sess => sess.clientId !== id) })),
      setActiveClient: (id) => set({ activeClientId: id, activeSessionId: null }),

      // Session CRUD
      addSession: (clientId, data) => {
        const today = new Date().toISOString().split('T')[0]
        const session = {
          id: generateId(), clientId,
          nodes: [], edges: [], notes: '',
          date: today,
          durationMin: 50,
          ...data,
        }
        set(s => ({
          sessions: [...s.sessions, session],
          activeSessionId: session.id,
          clients: s.clients.map(c =>
            c.id === clientId ? { ...c, lastContact: session.date || today } : c
          ),
        }))
        return session.id
      },
      updateSession: (id, data) => set(s => ({ sessions: s.sessions.map(sess => sess.id === id ? { ...sess, ...data } : sess) })),
      deleteSession: (id) => set(s => ({
        sessions: s.sessions.filter(sess => sess.id !== id),
        activeSessionId: s.activeSessionId === id ? null : s.activeSessionId,
      })),
      setActiveSession: (id) => set({ activeSessionId: id }),

      // Graph mutations
      updateGraph: (sessionId, nodes, edges) => set(s => ({ sessions: s.sessions.map(sess => sess.id === sessionId ? { ...sess, nodes, edges } : sess) })),

      // Selectors
      getActiveClient:  () => { const s = get(); return s.clients.find(c => c.id === s.activeClientId) || null },
      getActiveSession: () => { const s = get(); return s.sessions.find(sess => sess.id === s.activeSessionId) || null },
      getClientSessions: (clientId) => get().sessions.filter(sess => sess.clientId === clientId),
    }),
    { name: 'theragraph-data-v3' }
  )
)
