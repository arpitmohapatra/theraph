import { useState, useMemo, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus, Search, Calendar, ChevronRight, Trash2, X,
  AlertCircle, ShieldCheck, Workflow, FileText, Clock,
  TrendingUp, MoreHorizontal,
} from 'lucide-react'
import { useAppStore, TREATMENT_PHASES } from '../store'
import { CountUp, StaggerContainer, StaggerItem, FadeIn } from '../components/Motion'

// Risk pill -----------------------------------------------------
function RiskPill({ level }) {
  const m = {
    low:      { bg: 'var(--sage-50)', fg: 'var(--sage-700)', bd: 'var(--sage-100)', label: 'Low risk' },
    moderate: { bg: '#f8eedb',         fg: '#7a5b27',         bd: '#ebd9b3',         label: 'Moderate' },
    elevated: { bg: '#f9ece6',         fg: 'var(--alert-500)', bd: '#ecd6cb',        label: 'Elevated' },
  }
  const s = m[level] || m.low
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: '2px 8px', borderRadius: 99,
      background: s.bg, color: s.fg, border: `1px solid ${s.bd}`,
      fontSize: '0.68rem', fontWeight: 600, letterSpacing: '0.01em',
    }}>
      <span style={{ width: 5, height: 5, borderRadius: '50%', background: s.fg }} />
      {s.label}
    </span>
  )
}

function PhaseBadge({ phaseId }) {
  const phase = TREATMENT_PHASES.find(p => p.id === phaseId) || TREATMENT_PHASES[0]
  const idx = TREATMENT_PHASES.findIndex(p => p.id === phase.id)
  return (
    <div title={phase.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <div style={{ display: 'flex', gap: 2 }}>
        {TREATMENT_PHASES.map((_, i) => (
          <span key={i} style={{
            width: 14, height: 3, borderRadius: 2,
            background: i <= idx ? phase.color : 'var(--ink-100)',
          }} />
        ))}
      </div>
      <span style={{ fontSize: '0.72rem', color: 'var(--ink-600)', fontWeight: 500 }}>{phase.label}</span>
    </div>
  )
}

function ClientRow({ client, active, onClick, onDelete, onEdit }) {
  const [menu, setMenu] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const sessions = useAppStore(s => s.sessions)
  const count = sessions.filter(s => s.clientId === client.id).length

  return (
    <motion.div
      role="button"
      tabIndex={0}
      initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } }}
      style={{
        textAlign: 'left',
        padding: '14px 14px 13px',
        borderRadius: 9,
        border: `1px solid ${active ? 'var(--ink-700)' : 'var(--rule)'}`,
        background: active ? 'var(--bg-surface)' : 'transparent',
        cursor: 'pointer', position: 'relative',
        transition: 'all 0.15s ease',
        boxShadow: active ? 'var(--shadow-sm)' : 'none',
        outline: 'none',
      }}
      onFocus={e => { e.currentTarget.style.boxShadow = '0 0 0 3px rgba(91,110,79,0.18)' }}
      onBlur={e =>  { e.currentTarget.style.boxShadow = active ? 'var(--shadow-sm)' : 'none' }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <span style={{
          width: 36, height: 36, borderRadius: '50%',
          background: 'var(--avatar-bg)', color: 'var(--avatar-fg)',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: 'var(--font-sans)', fontSize: '0.77rem', fontWeight: 600,
          flexShrink: 0,
        }}>{client.initials}</span>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{
              fontFamily: 'var(--font-serif)', fontWeight: 500,
              fontSize: '0.95rem', color: 'var(--ink-900)', letterSpacing: '-0.005em',
            }}>{client.name}</span>
            <span className="mono" style={{ fontSize: '0.66rem', color: 'var(--ink-400)' }}>{client.code}</span>
          </div>
          <div style={{
            fontSize: '0.78rem', color: 'var(--ink-600)', marginTop: 3,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>{client.presentingConcern}</div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 9, flexWrap: 'wrap' }}>
            <RiskPill level={client.riskLevel} />
            <span style={{ fontSize: '0.7rem', color: 'var(--ink-500)' }}>
              {count} {count === 1 ? 'session' : 'sessions'}
            </span>
          </div>
        </div>

        <button
          onClick={e => { e.stopPropagation(); setMenu(v => !v); setConfirmDelete(false) }}
          style={{
            background: 'none', border: 'none',
            color: 'var(--ink-400)', cursor: 'pointer', padding: 4, borderRadius: 6,
          }}
        ><MoreHorizontal size={14} /></button>
      </div>

      <AnimatePresence>
        {menu && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
            style={{
              position: 'absolute', right: 8, top: 46, zIndex: 20,
              background: 'var(--bg-popup)', border: '1px solid var(--rule)',
              borderRadius: 8, padding: 4, minWidth: 180,
              boxShadow: 'var(--shadow-lg)',
            }}
            onClick={e => e.stopPropagation()}
          >
            {!confirmDelete ? (
              <>
                <button
                  className="btn-quiet"
                  onClick={() => { onEdit(client); setMenu(false) }}
                  style={{ width: '100%', justifyContent: 'flex-start' }}
                >
                  Edit details
                </button>
                <button
                  className="btn-quiet"
                  onClick={() => setConfirmDelete(true)}
                  style={{ width: '100%', justifyContent: 'flex-start', color: 'var(--alert-500)' }}
                >
                  <Trash2 size={13} /> Delete client
                </button>
              </>
            ) : (
              <div style={{ padding: '8px 10px' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-700)', marginBottom: 10, lineHeight: 1.4 }}>
                  Delete <strong>{client.name}</strong> and all {count} session{count !== 1 ? 's' : ''}? This cannot be undone.
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn-quiet"
                    onClick={() => setConfirmDelete(false)}
                    style={{ flex: 1, justifyContent: 'center', fontSize: '0.78rem' }}
                  >Cancel</button>
                  <button
                    onClick={() => { onDelete(client.id); setMenu(false) }}
                    style={{
                      flex: 1, justifyContent: 'center', fontSize: '0.78rem',
                      background: 'var(--alert-500)', color: '#fff',
                      border: 'none', borderRadius: 6, padding: '6px 10px',
                      cursor: 'pointer', fontWeight: 600,
                    }}
                  >Delete</button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function AddClientModal({ onClose }) {
  const addClient = useAppStore(s => s.addClient)
  const [form, setForm] = useState({
    name: '', age: '', pronouns: '',
    presentingConcern: '', modality: 'CBT',
    riskLevel: 'low', referralSource: '',
  })
  const submit = (e) => {
    e.preventDefault()
    addClient({ ...form, age: form.age ? Number(form.age) : undefined })
    onClose()
  }
  return (
    <div
      style={{
        position: 'fixed', inset: 0,
        background: 'var(--modal-scrim)',
        backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
        zIndex: 200,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 20,
      }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}
        className="modal-card"
        style={{ width: '100%', maxWidth: 520, padding: 0, position: 'relative', overflow: 'hidden' }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ padding: '22px 28px 18px', borderBottom: '1px solid var(--rule)' }}>
          <button onClick={onClose} style={{
            position: 'absolute', top: 16, right: 16,
            background: 'none', border: 'none', color: 'var(--ink-500)', cursor: 'pointer', padding: 4,
          }}><X size={18} /></button>
          <div className="eyebrow" style={{ color: 'var(--sage-600)' }}>New client record</div>
          <h2 style={{ marginTop: 4, fontSize: '1.4rem' }}>Open clinical file</h2>
          <p style={{ marginTop: 4, color: 'var(--ink-600)', fontSize: '0.85rem' }}>
            All identifying fields are encrypted at rest. A pseudonymous code is generated automatically for case notes.
          </p>
        </div>

        <form onSubmit={submit} style={{ padding: '20px 28px 24px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div style={{ gridColumn: 'span 2' }}>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Display name</label>
            <input className="input" required placeholder="Name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
          </div>
          <div>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Age</label>
            <input className="input" type="number" min="0" placeholder="Age" value={form.age} onChange={e => setForm(f => ({ ...f, age: e.target.value }))} />
          </div>
          <div>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Pronouns</label>
            <input className="input" placeholder="Pronouns" value={form.pronouns} onChange={e => setForm(f => ({ ...f, pronouns: e.target.value }))} />
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Presenting concern</label>
            <input className="input" placeholder="Presenting concern" value={form.presentingConcern} onChange={e => setForm(f => ({ ...f, presentingConcern: e.target.value }))} />
          </div>
          <div>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Modality</label>
            <select className="input" value={form.modality} onChange={e => setForm(f => ({ ...f, modality: e.target.value }))}>
              <option>CBT</option>
              <option>ACT</option>
              <option>Schema</option>
              <option>EMDR</option>
              <option>Psychodynamic</option>
              <option>Integrative</option>
            </select>
          </div>
          <div>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Risk level</label>
            <select className="input" value={form.riskLevel} onChange={e => setForm(f => ({ ...f, riskLevel: e.target.value }))}>
              <option value="low">Low</option>
              <option value="moderate">Moderate</option>
              <option value="elevated">Elevated</option>
            </select>
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Referral source</label>
            <input className="input" placeholder="Referral source" value={form.referralSource} onChange={e => setForm(f => ({ ...f, referralSource: e.target.value }))} />
          </div>

          <div style={{ gridColumn: 'span 2', display: 'flex', gap: 10, marginTop: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary"><Plus size={14} /> Open file</button>
          </div>
        </form>
      </motion.div>
    </div>
  )
}

function EditClientModal({ client, onClose }) {
  const updateClient = useAppStore(s => s.updateClient)
  const [form, setForm] = useState({
    name:             client.name || '',
    age:              client.age  != null ? String(client.age) : '',
    pronouns:         client.pronouns || '',
    presentingConcern:client.presentingConcern || '',
    modality:         client.modality || 'CBT',
    riskLevel:        client.riskLevel || 'low',
    treatmentPhase:   client.treatmentPhase || 'intake',
    status:           client.status || 'active',
    referralSource:   client.referralSource || '',
  })
  const submit = (e) => {
    e.preventDefault()
    const initials = (form.name || 'NC')
      .split(' ').map(n => n[0]).filter(Boolean).join('').slice(0, 2).toUpperCase()
    updateClient(client.id, {
      ...form,
      initials,
      age: form.age ? Number(form.age) : undefined,
    })
    onClose()
  }
  return (
    <div
      style={{
        position: 'fixed', inset: 0,
        background: 'var(--modal-scrim)',
        backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
        zIndex: 200,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 20,
      }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}
        className="modal-card"
        style={{ width: '100%', maxWidth: 540, padding: 0, position: 'relative', overflow: 'hidden' }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ padding: '22px 28px 18px', borderBottom: '1px solid var(--rule)' }}>
          <button onClick={onClose} style={{
            position: 'absolute', top: 16, right: 16,
            background: 'none', border: 'none', color: 'var(--ink-500)', cursor: 'pointer', padding: 4,
          }}><X size={18} /></button>
          <div className="eyebrow" style={{ color: 'var(--sage-600)' }}>Edit client record</div>
          <h2 style={{ marginTop: 4, fontSize: '1.4rem' }}>{client.name}</h2>
          <p style={{ marginTop: 4, color: 'var(--ink-600)', fontSize: '0.85rem' }}>
            Case code <span className="mono">{client.code}</span> is preserved.
          </p>
        </div>

        <form onSubmit={submit} style={{ padding: '20px 28px 24px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div style={{ gridColumn: 'span 2' }}>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Display name</label>
            <input className="input" required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
          </div>
          <div>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Age</label>
            <input className="input" type="number" min="0" value={form.age} onChange={e => setForm(f => ({ ...f, age: e.target.value }))} />
          </div>
          <div>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Pronouns</label>
            <input className="input" value={form.pronouns} onChange={e => setForm(f => ({ ...f, pronouns: e.target.value }))} />
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Presenting concern</label>
            <input className="input" value={form.presentingConcern} onChange={e => setForm(f => ({ ...f, presentingConcern: e.target.value }))} />
          </div>
          <div>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Modality</label>
            <select className="input" value={form.modality} onChange={e => setForm(f => ({ ...f, modality: e.target.value }))}>
              <option>CBT</option>
              <option>ACT</option>
              <option>Schema</option>
              <option>EMDR</option>
              <option>Psychodynamic</option>
              <option>Integrative</option>
            </select>
          </div>
          <div>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Risk level</label>
            <select className="input" value={form.riskLevel} onChange={e => setForm(f => ({ ...f, riskLevel: e.target.value }))}>
              <option value="low">Low</option>
              <option value="moderate">Moderate</option>
              <option value="elevated">Elevated</option>
            </select>
          </div>
          <div>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Treatment phase</label>
            <select className="input" value={form.treatmentPhase} onChange={e => setForm(f => ({ ...f, treatmentPhase: e.target.value }))}>
              {TREATMENT_PHASES.map(p => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Status</label>
            <select className="input" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
              <option value="active">Active</option>
              <option value="inactive">Inactive / Closed</option>
              <option value="waitlist">Waitlist</option>
            </select>
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Referral source</label>
            <input className="input" value={form.referralSource} onChange={e => setForm(f => ({ ...f, referralSource: e.target.value }))} />
          </div>

          <div style={{ gridColumn: 'span 2', display: 'flex', gap: 10, marginTop: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary">Save changes</button>
          </div>
        </form>
      </motion.div>
    </div>
  )
}

// helper -- relative date
function relDays(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d)) return iso
  const days = Math.round((Date.now() - d.getTime()) / 86400000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 0)   return `In ${Math.abs(days)}d`
  return `${days}d ago`
}

// ─── Main Dashboard ──────────────────────────────────────────────
export default function Dashboard({ onNavigate, isMobile }) {
  const { clients, activeClientId, setActiveClient, deleteClient, addSession } = useAppStore()
  const sessions = useAppStore(s => s.sessions)
  const [search, setSearch] = useState('')
  const [showAddClient, setShowAddClient] = useState(false)
  const [editingClient, setEditingClient] = useState(null)

  const filtered = clients.filter(c =>
    c.name?.toLowerCase().includes(search.toLowerCase()) ||
    (c.presentingConcern || '').toLowerCase().includes(search.toLowerCase()) ||
    (c.code || '').toLowerCase().includes(search.toLowerCase())
  )
  const activeClient = clients.find(c => c.id === activeClientId)
  const clientSessions = useMemo(
    () => sessions.filter(s => s.clientId === activeClientId)
                  .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [sessions, activeClientId]
  )

  const handleNewSession = () => {
    if (!activeClientId) return
    addSession(activeClientId, { title: `Session ${clientSessions.length + 1} — formulation update` })
    onNavigate('canvas')
  }

  // Mobile: show caseload list when no active client; client detail when one is selected.
  if (isMobile) {
    return (
      <div style={{
        height: 'calc(100vh - var(--topbar-h) - var(--tabbar-h) - env(safe-area-inset-top) - env(safe-area-inset-bottom))',
        overflow: 'hidden', background: 'var(--bg-base)', display: 'flex', flexDirection: 'column',
      }}>
        {!activeClient ? (
          <MobileCaseload
            clients={filtered}
            allCount={clients.length}
            search={search} setSearch={setSearch}
            onSelect={setActiveClient}
            onAdd={() => setShowAddClient(true)}
            onDelete={deleteClient}
            onEdit={setEditingClient}
          />
        ) : (
          <div style={{ flex: 1, overflowY: 'auto' }}>
            <div style={{ padding: '12px 14px 0' }}>
              <button className="btn-quiet" onClick={() => setActiveClient(null)} style={{ marginLeft: -8 }}>
                ← Caseload
              </button>
            </div>
            <ClientDetail
              client={activeClient}
              sessions={clientSessions}
              onNewSession={handleNewSession}
              onOpenSession={(id) => { useAppStore.getState().setActiveSession(id); onNavigate('canvas') }}
              onOpenAnalytics={() => onNavigate('analytics')}
              isMobile
            />
          </div>
        )}
        <AnimatePresence>
          {showAddClient && <AddClientModal onClose={() => setShowAddClient(false)} />}
          {editingClient && <EditClientModal client={editingClient} onClose={() => setEditingClient(null)} />}
        </AnimatePresence>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - var(--topbar-h))', overflow: 'hidden', background: 'var(--bg-base)' }}>

      {/* ── Sidebar: caseload ────────────────────────────────── */}
      <aside style={{
        width: 320, flexShrink: 0,
        borderRight: '1px solid var(--rule)',
        background: 'var(--bg-surface)',
        display: 'flex', flexDirection: 'column',
      }}>
        <div style={{ padding: '20px 18px 14px', borderBottom: '1px solid var(--rule)' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 500 }}>Caseload</h2>
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-500)' }}>
              {filtered.length} / {clients.length}
            </span>
          </div>
          <div style={{ position: 'relative' }}>
            <Search size={13} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-400)' }} />
            <input
              className="input"
              placeholder="Search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ paddingLeft: 32, height: 38, fontSize: '0.85rem' }}
            />
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 12px 80px' }}>
          <StaggerContainer style={{ display: 'flex', flexDirection: 'column', gap: 6 }} delay={0.05}>
            {filtered.map(c => (
              <StaggerItem key={c.id}>
                <ClientRow
                  client={c}
                  active={c.id === activeClientId}
                  onClick={() => setActiveClient(c.id)}
                  onDelete={deleteClient}
                  onEdit={setEditingClient}
                />
              </StaggerItem>
            ))}
            {filtered.length === 0 && (
              <div style={{ textAlign: 'center', color: 'var(--ink-400)', fontSize: '0.85rem', padding: '36px 0' }}>
                No clients match.
              </div>
            )}
          </StaggerContainer>
        </div>

        <div style={{
          padding: 14, borderTop: '1px solid var(--rule)',
          background: 'var(--bg-surface)',
        }}>
          <button
            id="add-client-btn"
            className="btn-primary"
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={() => setShowAddClient(true)}
          >
            <Plus size={14} /> Open new client file
          </button>
        </div>
      </aside>

      {/* ── Main: client detail / blank state ────────────────── */}
      <main style={{ flex: 1, overflowY: 'auto' }}>
        {activeClient ? (
          <ClientDetail
            client={activeClient}
            sessions={clientSessions}
            onNewSession={handleNewSession}
            onOpenSession={(id) => { useAppStore.getState().setActiveSession(id); onNavigate('canvas') }}
            onOpenAnalytics={() => onNavigate('analytics')}
          />
        ) : (
          <BlankState onAdd={() => setShowAddClient(true)} />
        )}
      </main>

      <AnimatePresence>
        {showAddClient && <AddClientModal onClose={() => setShowAddClient(false)} />}
        {editingClient && <EditClientModal client={editingClient} onClose={() => setEditingClient(null)} />}
      </AnimatePresence>
    </div>
  )
}

// ─── Mobile Caseload ─────────────────────────────────────────────
function MobileCaseload({ clients, allCount, search, setSearch, onSelect, onAdd, onDelete, onEdit }) {
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ padding: '14px 16px 8px' }}>
        <div className="eyebrow">Today</div>
        <h2 style={{ marginTop: 2, fontSize: '1.4rem' }}>Caseload</h2>
        <div style={{ marginTop: 4, fontSize: '0.78rem', color: 'var(--ink-500)' }}>
          {allCount} active · {clients.length} match
        </div>
        <div style={{ position: 'relative', marginTop: 12 }}>
          <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-400)' }} />
          <input
            className="input"
            placeholder="Search by name, code, concern…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: 36, height: 42, fontSize: '0.9rem' }}
          />
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '10px 14px 24px' }}>
        <StaggerContainer style={{ display: 'flex', flexDirection: 'column', gap: 10 }} delay={0.05}>
          {clients.map(c => (
            <StaggerItem key={c.id}>
              <ClientRow
                client={c}
                active={false}
                onClick={() => onSelect(c.id)}
                onDelete={onDelete}
                onEdit={onEdit}
              />
            </StaggerItem>
          ))}
          {clients.length === 0 && (
            <div style={{ textAlign: 'center', color: 'var(--ink-400)', fontSize: '0.85rem', padding: '36px 0' }}>
              No clients match.
            </div>
          )}
        </StaggerContainer>
      </div>

      {/* Floating action button */}
      <motion.button
        onClick={onAdd}
        aria-label="Open new client file"
        initial={{ scale: 0, rotate: -90 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 22, delay: 0.3 }}
        whileHover={{ scale: 1.06, rotate: 90 }}
        whileTap={{ scale: 0.92 }}
        style={{
          position: 'fixed', right: 18, bottom: 'calc(var(--tabbar-h) + env(safe-area-inset-bottom) + 14px)',
          width: 56, height: 56, borderRadius: '50%',
          background: 'linear-gradient(180deg, var(--clay-500), var(--clay-600))',
          color: '#fbfaf4',
          border: '1px solid var(--clay-600)',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 12px 32px rgba(196,106,79,0.36), 0 2px 6px rgba(40,50,37,0.14)',
          cursor: 'pointer', zIndex: 55,
        }}
      >
        <Plus size={22} strokeWidth={2.2} />
      </motion.button>
    </div>
  )
}

// ─── Client Detail ───────────────────────────────────────────────
function ClientDetail({ client, sessions, onNewSession, onOpenSession, onOpenAnalytics, isMobile }) {
  const updateClient  = useAppStore(s => s.updateClient)
  const deleteSession = useAppStore(s => s.deleteSession)
  const totalNodes = sessions.reduce((a, s) => a + (s.nodes?.length || 0), 0)
  const totalEdges = sessions.reduce((a, s) => a + (s.edges?.length || 0), 0)
  const avgAffect = (() => {
    const vals = sessions.map(s => s.affectMean).filter(v => typeof v === 'number')
    if (!vals.length) return null
    return (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)
  })()
  const phaseIdx = TREATMENT_PHASES.findIndex(p => p.id === client.treatmentPhase)
  const nextPhase = TREATMENT_PHASES[phaseIdx + 1]

  return (
    <div style={{
      padding: isMobile ? '16px 16px 40px' : '32px 40px 60px',
      maxWidth: 1080, marginInline: 'auto',
    }}>

      {/* ── Header ── */}
      <div style={{
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        alignItems: isMobile ? 'stretch' : 'flex-start',
        gap: isMobile ? 14 : 22,
        paddingBottom: isMobile ? 16 : 22,
        borderBottom: '1px solid var(--rule)',
      }}>
        <span style={{
          width: 56, height: 56, borderRadius: '50%',
          background: 'var(--avatar-bg)', color: 'var(--avatar-fg)',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: 'var(--font-sans)', fontSize: '1rem', fontWeight: 600,
          flexShrink: 0,
        }}>{client.initials}</span>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '1.85rem' }}>{client.name}</h1>
            <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-500)' }}>{client.code}</span>
            {client.pronouns && <span style={{ fontSize: '0.78rem', color: 'var(--ink-500)' }}>· {client.pronouns}</span>}
            {client.age && <span style={{ fontSize: '0.78rem', color: 'var(--ink-500)' }}>· age {client.age}</span>}
          </div>

          <div style={{
            marginTop: 8, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap',
            color: 'var(--ink-700)', fontSize: '0.92rem',
          }}>
            <span className="serif-italic" style={{ fontFamily: 'var(--font-serif)' }}>
              {client.presentingConcern}
            </span>
          </div>

          <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <PhaseBadge phaseId={client.treatmentPhase} />
            {nextPhase && (
              <button
                className="btn-quiet"
                onClick={() => updateClient(client.id, { treatmentPhase: nextPhase.id })}
                title={`Advance to ${nextPhase.label}`}
                style={{ fontSize: '0.7rem', padding: '2px 8px', color: 'var(--ink-600)' }}
              >
                → {nextPhase.label}
              </button>
            )}
            <RiskPill level={client.riskLevel} />
            <span className="badge">
              {client.modality}
            </span>
            {client.status && client.status !== 'active' && (
              <span className="badge" style={{ background: 'var(--bg-tint)', color: 'var(--ink-500)' }}>
                {client.status}
              </span>
            )}
          </div>
        </div>

        <div style={{
          display: 'flex', gap: 10, flexShrink: 0,
          flexDirection: isMobile ? 'row' : 'row',
        }}>
          <button
            className="btn-ghost"
            onClick={onOpenAnalytics}
            disabled={sessions.length < 2}
            style={isMobile ? { flex: 1, justifyContent: 'center' } : undefined}
          >
            <TrendingUp size={14} /> Outcomes
          </button>
          <button
            id="new-session-btn"
            className="btn-primary"
            onClick={onNewSession}
            style={isMobile ? { flex: 1, justifyContent: 'center' } : undefined}
          >
            <Plus size={14} /> New session
          </button>
        </div>
      </div>

      {/* ── KPI strip ── */}
      <StaggerContainer style={{
        display: 'grid',
        gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)',
        gap: isMobile ? 10 : 14,
        marginTop: isMobile ? 18 : 26,
      }} delay={0.05}>
        {[
          { label: 'Sessions',           num: sessions.length,                                                            sub: 'on file',           icon: <Calendar size={14} /> },
          { label: 'Last contact',       text: relDays(client.lastContact),                                                sub: client.lastContact || '—', icon: <Clock size={14} /> },
          { label: 'Mean affect',        num: avgAffect ? Number(avgAffect) : null,  decimals: 1, fallback: '—',           sub: avgAffect ? '/ 10 across sessions' : 'no ratings yet', icon: <Workflow size={14} /> },
          { label: 'Formulation breadth',text: `${totalNodes} · ${totalEdges}`,                                            sub: 'nodes · edges',     icon: <FileText size={14} /> },
        ].map((m, i) => (
          <StaggerItem key={i}>
            <motion.div
              className="card-3d"
              whileHover={{ y: -3 }}
              style={{ padding: '14px 16px' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--ink-500)' }}>
                {m.icon}
                <span className="eyebrow" style={{ color: 'var(--ink-500)' }}>{m.label}</span>
              </div>
              <div style={{
                marginTop: 8, fontFamily: 'var(--font-serif)', fontWeight: 500,
                fontSize: '1.55rem', color: 'var(--ink-900)', letterSpacing: '-0.018em',
              }}>
                {m.num != null
                  ? <CountUp value={m.num} decimals={m.decimals || 0} />
                  : (m.text ?? m.fallback ?? '—')}
              </div>
              <div style={{ marginTop: 2, fontSize: '0.78rem', color: 'var(--ink-500)' }}>{m.sub}</div>
            </motion.div>
          </StaggerItem>
        ))}
      </StaggerContainer>

      {/* ── Risk callout if needed ── */}
      {client.riskLevel === 'elevated' && (
        <div style={{
          marginTop: 18, padding: '14px 16px',
          background: '#fbf2ec', border: '1px solid #ecd6cb',
          borderRadius: 10, display: 'flex', gap: 12,
        }}>
          <AlertCircle size={16} color="var(--alert-500)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--alert-500)' }}>Elevated risk flagged</div>
            <div style={{ fontSize: '0.83rem', color: 'var(--ink-700)', marginTop: 2 }}>
              Review safety plan and supervisory note before next session.
            </div>
          </div>
        </div>
      )}

      {/* ── Session history ── */}
      <div style={{ marginTop: 32, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <div>
          <div className="eyebrow">Clinical record</div>
          <h2 style={{ marginTop: 4, fontSize: '1.3rem' }}>Session timeline</h2>
        </div>
      </div>

      {sessions.length === 0 ? (
        <div className="paper" style={{ marginTop: 16, padding: '60px 32px', textAlign: 'center' }}>
          <h3 className="serif-italic" style={{ fontFamily: 'var(--font-serif)', fontSize: '1.15rem', color: 'var(--ink-700)' }}>
            No sessions on file yet.
          </h3>
          <p style={{ marginTop: 8, color: 'var(--ink-500)', maxWidth: 360, marginInline: 'auto' }}>
            Start a formulation map to begin building this client’s clinical record.
          </p>
          <button className="btn-primary" style={{ marginTop: 18 }} onClick={onNewSession}>
            <Plus size={14} /> Begin first session
          </button>
        </div>
      ) : (
        <div style={{ marginTop: 16, position: 'relative' }}>
          {/* timeline rail */}
          <div style={{
            position: 'absolute', left: 12, top: 12, bottom: 12,
            width: 1, background: 'var(--rule)',
          }} />
          <StaggerContainer style={{ display: 'flex', flexDirection: 'column', gap: 12 }} delay={0.1}>
            {sessions.map((sess, i) => (
              <StaggerItem key={sess.id}>
                <SessionRow
                  index={sessions.length - i}
                  session={sess}
                  onClick={() => onOpenSession(sess.id)}
                  onDelete={deleteSession}
                />
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      )}
    </div>
  )
}

function SessionRow({ session, onClick, onDelete }) {
  const [menu, setMenu] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const menuRef = useRef(null)

  // Close on outside click
  useEffect(() => {
    if (!menu) return
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenu(false)
        setConfirmDelete(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [menu])

  return (
    <div style={{ position: 'relative', marginLeft: 28, zIndex: menu ? 10 : undefined }}>
      <motion.div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } }}
        whileHover={{ x: 2 }}
        style={{
          textAlign: 'left',
          display: 'flex', alignItems: 'stretch', gap: 18,
          background: 'var(--bg-popup)', border: '1px solid var(--rule)',
          borderRadius: 10, padding: '16px 18px',
          cursor: 'pointer',
          boxShadow: 'var(--shadow-sm)',
          position: 'relative',
          outline: 'none',
        }}
        onFocus={e => { e.currentTarget.style.boxShadow = '0 0 0 3px rgba(91,110,79,0.18)' }}
        onBlur={e  => { e.currentTarget.style.boxShadow = 'var(--shadow-sm)' }}
      >
        {/* dot on rail */}
        <span style={{
          position: 'absolute', left: -22, top: 22,
          width: 10, height: 10, borderRadius: '50%',
          background: 'var(--bg-base)', border: '2px solid var(--sage-500)',
        }} />

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
            <span style={{
              fontFamily: 'var(--font-serif)', fontWeight: 500,
              fontSize: '1rem', color: 'var(--ink-900)',
            }}>{session.title}</span>
            <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-500)' }}>
              {session.date}
            </span>
            {session.durationMin && (
              <span style={{ fontSize: '0.74rem', color: 'var(--ink-400)' }}>· {session.durationMin}m</span>
            )}
          </div>
          {session.notes && (
            <p style={{
              marginTop: 6, fontSize: '0.85rem', color: 'var(--ink-600)',
              lineHeight: 1.55,
              display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
            }}>{session.notes}</p>
          )}
          <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge sage">{session.nodes?.length || 0} formulation nodes</span>
            <span className="badge">{session.edges?.length || 0} relations</span>
            {typeof session.affectMean === 'number' && (
              <span className="badge clay">affect {session.affectMean.toFixed(1)}/10</span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
          <button
            onClick={e => { e.stopPropagation(); setMenu(v => !v); setConfirmDelete(false) }}
            style={{
              background: 'none', border: 'none',
              color: 'var(--ink-400)', cursor: 'pointer', padding: 4, borderRadius: 6,
            }}
          ><MoreHorizontal size={14} /></button>
          <ChevronRight size={16} color="var(--ink-400)" />
        </div>
      </motion.div>

      <AnimatePresence>
        {menu && (
          <motion.div
            ref={menuRef}
            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
            style={{
              position: 'absolute', right: 0, top: '100%', marginTop: 4, zIndex: 20,
              background: 'var(--bg-popup)', border: '1px solid var(--rule)',
              borderRadius: 8, padding: 4, minWidth: 200,
              boxShadow: 'var(--shadow-lg)',
            }}
            onMouseDown={e => e.stopPropagation()}
            onClick={e => e.stopPropagation()}
          >
            {!confirmDelete ? (
              <button
                className="btn-quiet"
                onClick={() => setConfirmDelete(true)}
                style={{ width: '100%', justifyContent: 'flex-start', color: 'var(--alert-500)' }}
              >
                <Trash2 size={13} /> Delete session
              </button>
            ) : (
              <div style={{ padding: '8px 10px' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-700)', marginBottom: 10, lineHeight: 1.4 }}>
                  Delete <strong>{session.title}</strong>? Cannot be undone.
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn-quiet"
                    onClick={() => setConfirmDelete(false)}
                    style={{ flex: 1, justifyContent: 'center', fontSize: '0.78rem' }}
                  >Cancel</button>
                  <button
                    onClick={() => { onDelete(session.id); setMenu(false) }}
                    style={{
                      flex: 1, justifyContent: 'center', fontSize: '0.78rem',
                      background: 'var(--alert-500)', color: '#fff',
                      border: 'none', borderRadius: 6, padding: '6px 10px',
                      cursor: 'pointer', fontWeight: 600,
                    }}
                  >Delete</button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ─── Empty state ─────────────────────────────────────────────────
function BlankState({ onAdd }) {
  return (
    <div style={{
      flex: 1, height: '100%',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 40,
    }}>
      <div style={{ maxWidth: 420, textAlign: 'center' }}>
        <div style={{
          width: 64, height: 64, borderRadius: 14,
          background: 'var(--bg-surface)', border: '1px solid var(--rule)',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          marginBottom: 18, boxShadow: 'var(--shadow-sm)',
        }}>
          <ShieldCheck size={26} color="var(--sage-600)" strokeWidth={1.5} />
        </div>
        <h2 style={{ fontSize: '1.4rem' }}>Select a client to begin.</h2>
        <p style={{ marginTop: 10, color: 'var(--ink-600)', lineHeight: 1.6 }}>
          Pick a record from the caseload to view their formulation history, plan an
          intervention, or open a new session map.
        </p>
        <button className="btn-ghost" style={{ marginTop: 20 }} onClick={onAdd}>
          <Plus size={14} /> Or open a new file
        </button>
      </div>
    </div>
  )
}
