import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react'
import {
  ReactFlow, addEdge, Background, Controls, MiniMap,
  useNodesState, useEdgesState, Panel, BackgroundVariant, MarkerType,
  ConnectionMode, BaseEdge, EdgeLabelRenderer, getSmoothStepPath,
  Position,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import dagre from '@dagrejs/dagre'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus, Save, ArrowLeft, Trash2, X, ChevronDown, ChevronUp,
  StickyNote, Sparkles, Sprout, BookOpenText, LayoutGrid,
  RotateCw, Undo2, Redo2, FileDown, FileUp,
} from 'lucide-react'
import { useAppStore, NODE_TYPES_CONFIG, INTERVENTION_LIBRARY, relationLabel, FREQUENCY_UNITS } from '../store'
import nodeTypes, { NODE_ICONS } from '../components/NodeTypes'

const defaultEdgeOptions = {
  type: 'smoothstep',
  pathOptions: { borderRadius: 16, offset: 12 },
  style: { stroke: '#b3b6a9', strokeWidth: 1.5 },
  markerEnd: { type: MarkerType.ArrowClosed, color: '#b3b6a9' },
  labelStyle: {
    fill: '#3d4540',
    fontFamily: "'Inter', system-ui, sans-serif",
    fontSize: 10.5,
    fontWeight: 500,
    letterSpacing: '0.02em',
  },
  labelBgStyle: {
    fill: '#faf8f2',
    stroke: '#e3ddcc',
    strokeWidth: 1,
  },
  labelBgPadding: [6, 3],
  labelBgBorderRadius: 4,
}

// ── Custom edge for cycle back-edges ────────────────────────────
// Routes via a Y baseline below every node so the curve never crosses
// other nodes. routeY is precomputed per-edge in displayEdges.
function BackEdge(props) {
  const {
    id, sourceX, sourceY, targetX, targetY,
    style, markerEnd, label,
    labelStyle, labelBgStyle, labelBgBorderRadius, labelBgPadding,
    data,
  } = props
  // For bottom→bottom smoothstep, the Y-baseline of the horizontal
  // segment is controlled by `offset` (distance from source/target),
  // not by centerY. Push offset past the farthest node bottom so the
  // curve clears everything in between.
  const baseY = Math.max(sourceY, targetY)
  const desired = data?.routeY != null ? data.routeY : baseY + 50
  const offset = Math.max(24, desired - baseY)
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX, sourceY,
    sourcePosition: Position.Bottom,
    targetX, targetY,
    targetPosition: Position.Bottom,
    borderRadius: 20,
    offset,
  })
  return (
    <>
      <BaseEdge id={id} path={path} style={style} markerEnd={markerEnd} />
      {label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              background: labelBgStyle?.fill || '#faf8f2',
              border: `${labelBgStyle?.strokeWidth ?? 1}px solid ${labelBgStyle?.stroke || '#e3ddcc'}`,
              borderRadius: labelBgBorderRadius || 4,
              padding: `${(labelBgPadding?.[1] ?? 3)}px ${(labelBgPadding?.[0] ?? 6)}px`,
              fontSize: labelStyle?.fontSize || 10.5,
              fontWeight: labelStyle?.fontWeight || 500,
              color: labelStyle?.fill || '#3d4540',
              fontFamily: labelStyle?.fontFamily || "'Inter', system-ui, sans-serif",
              letterSpacing: labelStyle?.letterSpacing || '0.02em',
              pointerEvents: 'all',
              whiteSpace: 'nowrap',
            }}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}
const edgeTypes = { back: BackEdge }

const PALETTE = Object.entries(NODE_TYPES_CONFIG).map(([type, cfg]) => ({ type, ...cfg }))

let nodeIdCounter = Date.now()
const newId = () => `n${nodeIdCounter++}`

// ── Self-directed layout via dagre ──────────────────────────────
// Layered DAG layout (Mermaid-style). Driven by actual edges; falls back
// to type-based virtual edges so loose nodes still rank sensibly.
const NODE_W = 220
const NODE_H = 112

// ── Cycle detection ─────────────────────────────────────────────
// Finds all simple directed cycles in the graph. Used to surface
// CBT-style maintaining loops (e.g., eat → sad → eat).
function findCycles(nodes, edges) {
  const adj = new Map()
  for (const n of nodes) adj.set(n.id, [])
  for (const e of edges) {
    if (adj.has(e.source) && adj.has(e.target)) adj.get(e.source).push(e.target)
  }

  const cycles = []
  const stack = []
  const onStack = new Set()
  const seen = new Set()

  function dfs(start, current) {
    stack.push(current)
    onStack.add(current)
    for (const next of adj.get(current) || []) {
      if (next === start && stack.length > 1) {
        const cycle = [...stack]
        const key = canonicalCycleKey(cycle)
        if (!seen.has(key)) { seen.add(key); cycles.push(cycle) }
      } else if (!onStack.has(next) && stack.indexOf(next) === -1) {
        dfs(start, next)
      }
    }
    stack.pop()
    onStack.delete(current)
  }

  // Start DFS from every node so we discover all simple cycles, not just
  // those reachable from a particular root.
  for (const n of nodes) dfs(n.id, n.id)
  return cycles
}

function canonicalCycleKey(cycle) {
  let minIdx = 0
  for (let i = 1; i < cycle.length; i++) {
    if (cycle[i] < cycle[minIdx]) minIdx = i
  }
  return [...cycle.slice(minIdx), ...cycle.slice(0, minIdx)].join('|')
}

function cycleEdgeIdSet(cycles, edges) {
  const ids = new Set()
  for (const c of cycles) {
    for (let i = 0; i < c.length; i++) {
      const src = c[i]
      const tgt = c[(i + 1) % c.length]
      const edge = edges.find(e => e.source === src && e.target === tgt)
      if (edge) ids.add(edge.id)
    }
  }
  return ids
}

function layoutPositions(nodes, edges, opts = {}) {
  if (!nodes.length) return nodes
  const g = new dagre.graphlib.Graph()
  g.setDefaultEdgeLabel(() => ({}))
  g.setGraph({
    rankdir: opts.rankdir || 'LR',
    nodesep: 36,
    ranksep: 96,
    edgesep: 16,
    marginx: 16,
    marginy: 16,
    ranker: 'network-simplex',
  })
  for (const n of nodes) g.setNode(n.id, { width: NODE_W, height: NODE_H })
  for (const e of edges) {
    if (g.hasNode(e.source) && g.hasNode(e.target)) g.setEdge(e.source, e.target)
  }
  dagre.layout(g)
  return nodes.map(n => {
    const p = g.node(n.id)
    if (!p) return n
    return { ...n, position: { x: p.x - NODE_W / 2, y: p.y - NODE_H / 2 } }
  })
}

function PaletteButton({ item, onAdd }) {
  const Icon = NODE_ICONS[item.iconKey]
  return (
    <button
      id={`add-${item.type}`}
      onClick={() => onAdd(item.type)}
      style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '9px 11px', borderRadius: 7,
        background: 'transparent', border: '1px solid transparent',
        cursor: 'pointer', textAlign: 'left',
        fontFamily: 'var(--font-sans)',
      }}
      onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-tint)' }}
      onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
    >
      <span style={{
        width: 26, height: 26, borderRadius: 6,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: 'var(--bg-surface)', border: '1px solid var(--rule)',
        flexShrink: 0,
      }}>
        {Icon ? <Icon size={13} strokeWidth={1.7} color={item.color} /> : null}
      </span>
      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <span style={{ fontSize: '0.82rem', fontWeight: 500, color: 'var(--ink-900)' }}>
          {item.label}
        </span>
        <span style={{ fontSize: '0.7rem', color: 'var(--ink-500)' }}>{item.short}</span>
      </div>
    </button>
  )
}

function NodeInspector({ node, onUpdate, onDelete, onClose }) {
  const cfg = NODE_TYPES_CONFIG[node.data.type] || {}
  const Icon = NODE_ICONS[cfg.iconKey]
  const [label,     setLabel]     = useState(node.data.label || '')
  const [note,      setNote]      = useState(node.data.note  || '')
  const [intensity, setIntensity] = useState(node.data.intensity || '')
  const [frequency, setFrequency] = useState(node.data.frequency ?? '')
  const [frequencyUnit, setFrequencyUnit] = useState(node.data.frequencyUnit || 'month')
  const [actor, setActor] = useState(node.data.actor || 'Self')

  const save = () => {
    onUpdate(node.id, {
      label, note,
      intensity: intensity === '' ? undefined : Number(intensity),
      frequency: frequency === '' ? undefined : Number(frequency),
      frequencyUnit: frequency === '' ? undefined : frequencyUnit,
      actor: actor.trim() || undefined,
    })
    onClose()
  }

  const showIntensity = node.data.type === 'emotion' || node.data.type === 'sensation'
  const showFrequency = node.data.type === 'trigger'
  const showActor     = node.data.type === 'trigger' || node.data.type === 'behavior'

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }}
      style={{
        width: '100%', maxWidth: 340,
        background: 'var(--bg-surface)',
        border: '1px solid var(--rule)',
        borderRadius: 12,
        boxShadow: 'var(--shadow-lg)',
        overflow: 'hidden',
      }}
    >
      {/* header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '14px 18px',
        borderBottom: '1px solid var(--rule)',
        borderLeft: `3px solid ${cfg.color}`,
      }}>
        {Icon && <Icon size={14} strokeWidth={1.7} color={cfg.color} />}
        <div style={{ flex: 1 }}>
          <div className="eyebrow" style={{ color: cfg.color }}>{cfg.label}</div>
          <div style={{ fontSize: '0.74rem', color: 'var(--ink-500)', marginTop: 2 }}>
            {cfg.description}
          </div>
        </div>
        <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--ink-500)', cursor: 'pointer', padding: 4 }}>
          <X size={16} />
        </button>
      </div>

      {/* body */}
      <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Label</label>
          <input
            className="input"
            value={label}
            onChange={e => setLabel(e.target.value)}
            placeholder="Label"
          />
        </div>

        <div>
          <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Clinical note</label>
          <textarea
            className="input"
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Note"
            style={{ minHeight: 92 }}
          />
        </div>

        {showIntensity && (
          <div>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>
              Subjective intensity (SUDs 0–10)
            </label>
            <input
              className="input"
              type="number" min="0" max="10"
              value={intensity}
              onChange={e => setIntensity(e.target.value)}
              placeholder="Intensity"
            />
          </div>
        )}

        {showActor && (
          <div>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>
              Actor
            </label>
            <input
              className="input"
              value={actor}
              onChange={e => setActor(e.target.value)}
              placeholder="Self"
              list="actor-suggestions"
            />
            <datalist id="actor-suggestions">
              <option value="Self" />
              <option value="Partner" />
              <option value="Mother" />
              <option value="Father" />
              <option value="Sibling" />
              <option value="Friend" />
              <option value="Manager" />
              <option value="Colleague" />
              <option value="Therapist" />
            </datalist>
            <div style={{
              marginTop: 6, fontSize: '0.7rem', color: 'var(--ink-500)', lineHeight: 1.4,
            }}>
              Who performs this {node.data.type === 'trigger' ? 'event' : 'action'}? Use Self for own behaviour, name others for interpersonal patterns.
            </div>
          </div>
        )}

        {showFrequency && (
          <div>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>
              Frequency
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                type="number" min="0" step="0.5"
                value={frequency}
                onChange={e => setFrequency(e.target.value)}
                placeholder="Events"
                style={{ flex: 1 }}
              />
              <select
                className="input"
                value={frequencyUnit}
                onChange={e => setFrequencyUnit(e.target.value)}
                style={{ width: 130, flexShrink: 0 }}
                aria-label="Frequency unit"
              >
                {FREQUENCY_UNITS.map(u => (
                  <option key={u.id} value={u.id}>{u.label}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
          <button className="btn-danger" onClick={() => { onDelete(node.id); onClose() }} style={{ flex: 1, justifyContent: 'center' }}>
            <Trash2 size={13} /> Remove
          </button>
          <button className="btn-primary" onClick={save} style={{ flex: 2, justifyContent: 'center' }}>
            <Save size={13} /> Save
          </button>
        </div>
      </div>
    </motion.div>
  )
}

function EdgeInspector({ edge, source, target, onUpdate, onDelete, onClose }) {
  const [label, setLabel] = useState(edge.label || '')
  const srcCfg = source ? NODE_TYPES_CONFIG[source.data?.type] : null
  const tgtCfg = target ? NODE_TYPES_CONFIG[target.data?.type] : null
  const SrcIcon = srcCfg && NODE_ICONS[srcCfg.iconKey]
  const TgtIcon = tgtCfg && NODE_ICONS[tgtCfg.iconKey]

  const suggestions = useMemo(() => {
    const fallback = relationLabel(source?.data?.type, target?.data?.type)
    const general = ['activates', 'evokes', 'drives', 'leads to', 'reinforces', 'challenges', 'tests']
    return Array.from(new Set([fallback, ...general])).slice(0, 6)
  }, [source, target])

  const save = () => {
    onUpdate(edge.id, label.trim())
    onClose()
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }}
      style={{
        width: '100%', maxWidth: 320,
        background: 'var(--bg-surface)',
        border: '1px solid var(--rule)',
        borderRadius: 12,
        boxShadow: 'var(--shadow-lg)',
        overflow: 'hidden',
      }}
    >
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '14px 18px', borderBottom: '1px solid var(--rule)',
      }}>
        <div style={{ flex: 1 }}>
          <div className="eyebrow" style={{ color: 'var(--ink-600)' }}>Relation</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, fontSize: '0.78rem', color: 'var(--ink-700)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              {SrcIcon && <SrcIcon size={12} strokeWidth={1.7} color={srcCfg.color} />}
              <span style={{ fontWeight: 600 }}>{srcCfg?.short || '—'}</span>
            </span>
            <span style={{ color: 'var(--ink-400)' }}>→</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              {TgtIcon && <TgtIcon size={12} strokeWidth={1.7} color={tgtCfg.color} />}
              <span style={{ fontWeight: 600 }}>{tgtCfg?.short || '—'}</span>
            </span>
          </div>
        </div>
        <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--ink-500)', cursor: 'pointer', padding: 4 }}>
          <X size={16} />
        </button>
      </div>

      <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Label</label>
          <input
            className="input"
            value={label}
            onChange={e => setLabel(e.target.value)}
            placeholder="Label"
            autoFocus
            onKeyDown={e => { if (e.key === 'Enter') save() }}
          />
        </div>

        <div>
          <div className="eyebrow" style={{ marginBottom: 6 }}>Suggestions</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {suggestions.map(s => (
              <button
                key={s}
                onClick={() => setLabel(s)}
                style={{
                  fontFamily: 'var(--font-sans)', fontSize: '0.74rem',
                  padding: '4px 10px', borderRadius: 99,
                  background: label === s ? 'var(--sage-50)' : 'var(--bg-base)',
                  border: '1px solid', borderColor: label === s ? 'var(--sage-200)' : 'var(--rule)',
                  color: label === s ? 'var(--sage-700)' : 'var(--ink-700)',
                  cursor: 'pointer', fontWeight: 500,
                }}
              >{s}</button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
          <button className="btn-danger" onClick={() => { onDelete(edge.id); onClose() }} style={{ flex: 1, justifyContent: 'center' }}>
            <Trash2 size={13} /> Remove
          </button>
          <button className="btn-primary" onClick={save} style={{ flex: 2, justifyContent: 'center' }}>
            <Save size={13} /> Save label
          </button>
        </div>
      </div>
    </motion.div>
  )
}

function CycleTrail({ cycle, nodes }) {
  const labelFor = (id) => {
    const n = nodes.find(x => x.id === id)
    if (!n) return '—'
    const txt = (n.data?.label || NODE_TYPES_CONFIG[n.data?.type]?.short || 'node').trim()
    return txt.length > 18 ? txt.slice(0, 17) + '…' : txt
  }
  const colorFor = (id) => {
    const n = nodes.find(x => x.id === id)
    return NODE_TYPES_CONFIG[n?.data?.type]?.color || 'var(--ink-500)'
  }
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
      {cycle.map((id, i) => (
        <React.Fragment key={i}>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            color: 'var(--ink-800)', fontWeight: 500,
          }}>
            <span style={{
              width: 6, height: 6, borderRadius: '50%',
              background: colorFor(id), flexShrink: 0,
            }} />
            {labelFor(id)}
          </span>
          {i < cycle.length - 1 && (
            <span style={{ color: 'var(--ink-400)' }}>→</span>
          )}
        </React.Fragment>
      ))}
      <span style={{ color: 'var(--ink-400)' }}>↻</span>
    </div>
  )
}

export default function Canvas({ onNavigate, isMobile }) {
  const { activeSessionId, activeClientId, sessions, clients, updateGraph, updateSession } = useAppStore()
  const session = sessions.find(s => s.id === activeSessionId)
  const client  = clients.find(c => c.id === activeClientId)

  const [nodes, setNodes, onNodesChange] = useNodesState(session?.nodes || [])
  const [edges, setEdges, onEdgesChange] = useEdgesState(session?.edges || [])
  const [selectedNode, setSelectedNode] = useState(null)
  const [selectedEdge, setSelectedEdge] = useState(null)
  const [sessionNotes, setSessionNotes] = useState(session?.notes || '')
  const [sessionTitle, setSessionTitle] = useState(session?.title || 'Untitled session')
  const [editingTitle, setEditingTitle] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const [saved, setSaved] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(!isMobile)
  const [summaryOpen, setSummaryOpen] = useState(!isMobile)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [cyclesOpen, setCyclesOpen] = useState(true)
  const [hoveredCycleIdx, setHoveredCycleIdx] = useState(null)
  const reactFlowWrapper = useRef(null)
  const [reactFlowInstance, setReactFlowInstance] = useState(null)
  const settledRef = useRef(false)

  // SOAP notes + clinical measures
  const [sessionSoap, setSessionSoap] = useState({
    S: session?.soap?.S || '',
    O: session?.soap?.O || '',
    A: session?.soap?.A || '',
    P: session?.soap?.P || '',
  })
  const [phq9, setPhq9] = useState(session?.phq9 != null ? String(session.phq9) : '')
  const [gad7, setGad7] = useState(session?.gad7 != null ? String(session.gad7) : '')

  // Undo / redo history — refs only, no state, safe to call inside setState callbacks
  const historyRef    = useRef([{ nodes: session?.nodes || [], edges: session?.edges || [] }])
  const historyIdxRef = useRef(0)

  const pushHistory = useCallback((ns, es) => {
    const slice = historyRef.current.slice(0, historyIdxRef.current + 1)
    slice.push({ nodes: ns, edges: es })
    if (slice.length > 40) slice.shift()
    historyRef.current = slice
    historyIdxRef.current = slice.length - 1
  }, [])

  const undo = useCallback(() => {
    if (historyIdxRef.current <= 0) return
    historyIdxRef.current--
    const snap = historyRef.current[historyIdxRef.current]
    setNodes(snap.nodes)
    setEdges(snap.edges)
    setIsDirty(true)
  }, [setNodes, setEdges])

  const redo = useCallback(() => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return
    historyIdxRef.current++
    const snap = historyRef.current[historyIdxRef.current]
    setNodes(snap.nodes)
    setEdges(snap.edges)
    setIsDirty(true)
  }, [setNodes, setEdges])

  const canUndo = historyIdxRef.current > 0
  const canRedo = historyIdxRef.current < historyRef.current.length - 1

  // Mark settled after React Flow finishes all mount-time internal updates
  useEffect(() => {
    const id = requestAnimationFrame(() => { settledRef.current = true })
    return () => { cancelAnimationFrame(id); settledRef.current = false }
  }, [])

  // Track dirty state — only after component has settled
  useEffect(() => {
    if (!settledRef.current) return
    setIsDirty(true)
  }, [nodes, edges, sessionNotes, sessionSoap, phq9, gad7])

  const handleSaveRef  = useRef(null)
  const deleteNodeRef  = useRef(null)
  const deleteEdgeRef  = useRef(null)

  // Keyboard shortcuts: Escape, Delete/Backspace, Ctrl/Cmd+S
  useEffect(() => {
    const onKey = (e) => {
      const inInput = e.target.matches('input, textarea, select')
      if (e.key === 'Escape') {
        setSelectedNode(null)
        setSelectedEdge(null)
        setEditingTitle(false)
      }
      if (!inInput && (e.key === 'Delete' || e.key === 'Backspace')) {
        if (selectedNode) { deleteNodeRef.current?.(selectedNode.id); setSelectedNode(null) }
        else if (selectedEdge) { deleteEdgeRef.current?.(selectedEdge.id); setSelectedEdge(null) }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        handleSaveRef.current?.()
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo() }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { e.preventDefault(); redo() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedNode, selectedEdge, undo, redo])

  const cycles = useMemo(() => findCycles(nodes, edges), [nodes, edges])
  const cycleEdgeIds = useMemo(() => cycleEdgeIdSet(cycles, edges), [cycles, edges])
  const hoveredEdgeIds = useMemo(() => {
    if (hoveredCycleIdx == null || !cycles[hoveredCycleIdx]) return new Set()
    return cycleEdgeIdSet([cycles[hoveredCycleIdx]], edges)
  }, [hoveredCycleIdx, cycles, edges])
  const hoveredNodeIds = useMemo(() => {
    if (hoveredCycleIdx == null || !cycles[hoveredCycleIdx]) return new Set()
    return new Set(cycles[hoveredCycleIdx])
  }, [hoveredCycleIdx, cycles])

  // Look up node positions for back-edge handle routing.
  const nodeById = useMemo(() => {
    const m = new Map()
    for (const n of nodes) m.set(n.id, n)
    return m
  }, [nodes])

  // For each potential back-edge, find the deepest node bottom in the
  // horizontal span between source and target — that's all the curve
  // actually needs to clear. Avoids over-deep arcs for short cycles.
  const computeBackRouteY = useCallback((sn, tn, slot) => {
    const sx = sn.position?.x ?? 0
    const tx = tn.position?.x ?? 0
    const xMin = Math.min(sx, tx) - 24
    const xMax = Math.max(sx, tx) + NODE_W + 24
    let maxBottom = Math.max((sn.position?.y ?? 0) + NODE_H, (tn.position?.y ?? 0) + NODE_H)
    for (const n of nodes) {
      if (n.id === sn.id || n.id === tn.id) continue
      const nx = n.position?.x ?? 0
      const nxRight = nx + NODE_W
      if (nxRight < xMin || nx > xMax) continue
      const b = (n.position?.y ?? 0) + NODE_H
      if (b > maxBottom) maxBottom = b
    }
    // 50px clearance below the deepest spanned node, plus per-edge
    // stagger so multiple back-edges don't share one path.
    return maxBottom + 50 + slot * 36
  }, [nodes])

  // First pass: classify each edge + assign back-edge depth slot so
  // multiple back-edges don't overlap on the same Y-baseline.
  const edgeRouting = useMemo(() => {
    let backSlot = 0
    return edges.map(e => {
      const sn = nodeById.get(e.source)
      const tn = nodeById.get(e.target)
      let sourceHandle = 'right'
      let targetHandle = 'left'
      let isBack = false
      let slot = 0
      if (sn && tn) {
        const dx = (tn.position?.x ?? 0) - (sn.position?.x ?? 0)
        const dy = (tn.position?.y ?? 0) - (sn.position?.y ?? 0)
        if (dx < -20) {
          sourceHandle = 'bottom'; targetHandle = 'bottom'
          isBack = true
          slot = backSlot++
        } else if (Math.abs(dx) <= 20) {
          if (dy >= 0) { sourceHandle = 'bottom'; targetHandle = 'top' }
          else         { sourceHandle = 'top';    targetHandle = 'bottom' }
        } else {
          sourceHandle = 'right'; targetHandle = 'left'
        }
      }
      return { id: e.id, sourceHandle, targetHandle, isBack, slot }
    })
  }, [edges, nodeById])

  const displayEdges = useMemo(() => edges.map((e, i) => {
    const r = edgeRouting[i]
    const inCycle = cycleEdgeIds.has(e.id)
    const isHovered = hoveredEdgeIds.has(e.id)

    let routeY
    if (r.isBack) {
      const sn = nodeById.get(e.source)
      const tn = nodeById.get(e.target)
      if (sn && tn) routeY = computeBackRouteY(sn, tn, r.slot)
    }

    const baseEdge = {
      ...e,
      sourceHandle: r.sourceHandle,
      targetHandle: r.targetHandle,
      ...(r.isBack ? {
        type: 'back',
        data: { ...e.data, routeY },
      } : {}),
    }
    if (!inCycle) return baseEdge
    return {
      ...baseEdge,
      animated: true,
      style: {
        ...e.style,
        stroke: isHovered ? '#475940' : '#5b6e4f',
        strokeWidth: isHovered ? 3 : 2,
        strokeDasharray: undefined,
      },
      markerEnd: { ...e.markerEnd, color: isHovered ? '#475940' : '#5b6e4f' },
    }
  }), [edges, edgeRouting, cycleEdgeIds, hoveredEdgeIds, nodeById, computeBackRouteY])

  const displayNodes = useMemo(() => nodes.map(n => (
    hoveredNodeIds.has(n.id)
      ? { ...n, style: { ...n.style, outline: '2px solid #5b6e4f', outlineOffset: 2, borderRadius: 8 } }
      : (n.style?.outline ? { ...n, style: { ...n.style, outline: undefined, outlineOffset: undefined } } : n)
  )), [nodes, hoveredNodeIds])

  const onConnect = useCallback(
    (params) => setNodes(currentNodes => {
      const src = currentNodes.find(n => n.id === params.source)
      const tgt = currentNodes.find(n => n.id === params.target)
      const label = relationLabel(src?.data?.type, tgt?.data?.type)
      const isInterventionEdge = src?.data?.type === 'intervention' || tgt?.data?.type === 'intervention'
      const newEdge = {
        ...params,
        ...defaultEdgeOptions,
        id: `e${Date.now()}`,
        label,
        animated: isInterventionEdge,
        style: isInterventionEdge
          ? { ...defaultEdgeOptions.style, stroke: '#c46a4f', strokeDasharray: '5 4' }
          : defaultEdgeOptions.style,
        markerEnd: {
          ...defaultEdgeOptions.markerEnd,
          color: isInterventionEdge ? '#c46a4f' : '#b3b6a9',
        },
      }
      setEdges(eds => {
        const next = addEdge(newEdge, eds)
        queueMicrotask(() => setNodes(ns => {
          const laid = layoutPositions(ns, next)
          pushHistory(laid, next)
          return laid
        }))
        return next
      })
      return currentNodes
    }),
    [setEdges, setNodes, pushHistory]
  )
  const onNodeClick = useCallback((_, node) => { setSelectedNode(node); setSelectedEdge(null) }, [])
  const onEdgeClick = useCallback((_, edge) => { setSelectedEdge(edge); setSelectedNode(null) }, [])
  const onPaneClick = useCallback(() => { setSelectedNode(null); setSelectedEdge(null) }, [])

  const updateEdgeLabel = useCallback((id, label) => {
    setEdges(es => {
      const updated = es.map(e => e.id === id ? { ...e, label } : e)
      pushHistory(nodes, updated)
      return updated
    })
  }, [setEdges, nodes, pushHistory])
  const deleteEdge = useCallback((id) => {
    setEdges(es => {
      const next = es.filter(e => e.id !== id)
      queueMicrotask(() => setNodes(ns => {
        const laid = layoutPositions(ns, next)
        pushHistory(laid, next)
        return laid
      }))
      return next
    })
  }, [setEdges, setNodes, pushHistory])
  deleteEdgeRef.current = deleteEdge

  const addNode = useCallback((type, overrideData = {}) => {
    const cfg = NODE_TYPES_CONFIG[type]
    setNodes(ns => {
      const node = {
        id: newId(),
        type,
        position: { x: 0, y: 0 },
        data: { label: cfg.label, type, note: '', intensity: undefined, ...overrideData },
      }
      const withNew = [...ns, node]
      const laid = layoutPositions(withNew, edges)
      pushHistory(laid, edges)
      return laid
    })
    setTimeout(() => reactFlowInstance?.fitView({ padding: 0.15, duration: 350 }), 50)
  }, [setNodes, edges, reactFlowInstance, pushHistory])

  const handleAutoArrange = useCallback(() => {
    setNodes(ns => layoutPositions(ns, edges))
    setTimeout(() => reactFlowInstance?.fitView({ padding: 0.12, duration: 400 }), 30)
  }, [setNodes, edges, reactFlowInstance])

  const addInterventionFromLibrary = (item) => {
    addNode('intervention', { label: item.title, note: item.description })
    setLibraryOpen(false)
  }

  const updateNodeData = useCallback((id, data) => {
    setNodes(ns => {
      const updated = ns.map(n => n.id === id ? { ...n, data: { ...n.data, ...data } } : n)
      pushHistory(updated, edges)
      return updated
    })
  }, [setNodes, edges, pushHistory])

  const deleteNode = useCallback((id) => {
    const nextEdges = edges.filter(e => e.source !== id && e.target !== id)
    const laid = layoutPositions(nodes.filter(n => n.id !== id), nextEdges)
    pushHistory(laid, nextEdges)
    setEdges(nextEdges)
    setNodes(laid)
  }, [setNodes, setEdges, edges, nodes, pushHistory])
  deleteNodeRef.current = deleteNode

  const onNodeDragStop = useCallback((_evt, _node, allNodes) => {
    pushHistory(allNodes, edges)
  }, [edges, pushHistory])

  const handleSave = useCallback(() => {
    if (!activeSessionId) return
    const emoNodes = nodes.filter(n => n.data?.type === 'emotion' || n.data?.type === 'sensation')
    const intensities = emoNodes.map(n => n.data?.intensity).filter(v => typeof v === 'number')
    const affectMean = intensities.length
      ? Number((intensities.reduce((a, b) => a + b, 0) / intensities.length).toFixed(2))
      : undefined
    updateGraph(activeSessionId, nodes, edges)
    const soapText = [
      sessionSoap.S && `S: ${sessionSoap.S}`,
      sessionSoap.O && `O: ${sessionSoap.O}`,
      sessionSoap.A && `A: ${sessionSoap.A}`,
      sessionSoap.P && `P: ${sessionSoap.P}`,
    ].filter(Boolean).join('\n\n')
    updateSession(activeSessionId, {
      notes: soapText || sessionNotes,
      soap: sessionSoap,
      title: sessionTitle,
      ...(affectMean !== undefined ? { affectMean } : {}),
      ...(phq9 !== '' ? { phq9: Number(phq9) } : {}),
      ...(gad7 !== '' ? { gad7: Number(gad7) } : {}),
    })
    setIsDirty(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2200)
  }, [activeSessionId, nodes, edges, sessionNotes, sessionTitle, sessionSoap, phq9, gad7, updateGraph, updateSession])
  handleSaveRef.current = handleSave

  const handleExportJSON = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      client:     { name: client?.name, code: client?.code, modality: client?.modality },
      session:    { date: session?.date, title: sessionTitle, durationMin: session?.durationMin },
      soap:       sessionSoap,
      measures:   { phq9: phq9 !== '' ? Number(phq9) : null, gad7: gad7 !== '' ? Number(gad7) : null },
      formulation:{ nodes, edges },
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = `${client?.code || 'session'}-${session?.date || 'formulation'}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [client, session, sessionTitle, sessionSoap, phq9, gad7, nodes, edges])

  const importInputRef = useRef(null)
  const handleImportJSON = useCallback((e) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result)
        const importedNodes = data?.formulation?.nodes
        const importedEdges = data?.formulation?.edges
        if (!Array.isArray(importedNodes) || !Array.isArray(importedEdges)) {
          alert('Invalid session file — missing formulation.nodes or formulation.edges.')
          return
        }
        const laid = layoutPositions(importedNodes, importedEdges)
        setNodes(laid)
        setEdges(importedEdges)
        pushHistory(laid, importedEdges)
        if (data.session?.title)   setSessionTitle(data.session.title)
        if (data.soap)             setSessionSoap({ S: data.soap.S || '', O: data.soap.O || '', A: data.soap.A || '', P: data.soap.P || '' })
        if (data.measures?.phq9 != null) setPhq9(String(data.measures.phq9))
        if (data.measures?.gad7 != null) setGad7(String(data.measures.gad7))
        setIsDirty(true)
      } catch {
        alert('Could not parse file. Make sure it is a valid TheraGraph export.')
      }
    }
    reader.readAsText(file)
  }, [setNodes, setEdges, pushHistory])

  const summary = useMemo(() => {
    const counts = {}
    for (const n of nodes) counts[n.data?.type] = (counts[n.data?.type] || 0) + 1
    return counts
  }, [nodes])

  return (
    <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column', background: 'var(--bg-canvas)' }}>

      {/* ── Top bar ── */}
      <div style={{
        height: isMobile ? 54 : 60,
        paddingTop: 'env(safe-area-inset-top)',
        borderBottom: '1px solid var(--rule)',
        background: 'var(--bg-surface)',
        display: 'flex', alignItems: 'center',
        padding: isMobile ? '0 10px' : '0 22px',
        gap: isMobile ? 8 : 16, flexShrink: 0, zIndex: 10,
      }}>
        <button
          id="back-btn"
          onClick={() => {
            if (isDirty && !window.confirm('Leave without saving? Changes will be lost.')) return
            onNavigate('dashboard')
          }}
          className="btn-quiet"
          style={{ padding: '8px 10px' }}
        >
          <ArrowLeft size={16} />
        </button>

        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: isMobile ? 1 : 'initial' }}>
          {!isMobile && (
            <div className="eyebrow" style={{ color: 'var(--sage-600)' }}>
              Case formulation · {client?.name} <span className="mono" style={{ color: 'var(--ink-400)', marginLeft: 4 }}>{client?.code}</span>
            </div>
          )}
          {!isMobile && editingTitle ? (
            <input
              className="input"
              value={sessionTitle}
              onChange={e => setSessionTitle(e.target.value)}
              onBlur={() => setEditingTitle(false)}
              onKeyDown={e => {
                if (e.key === 'Enter') e.currentTarget.blur()
                if (e.key === 'Escape') { setEditingTitle(false); setSessionTitle(session?.title || 'Untitled session') }
              }}
              autoFocus
              style={{
                fontFamily: 'var(--font-serif)', fontWeight: 500,
                fontSize: '0.98rem', marginTop: 1, height: 26, padding: '0 6px',
              }}
            />
          ) : (
            <div
              onClick={() => !isMobile && setEditingTitle(true)}
              title={!isMobile ? 'Click to rename session' : undefined}
              style={{
                fontFamily: 'var(--font-serif)', fontWeight: 500,
                fontSize: isMobile ? '0.92rem' : '0.98rem', color: 'var(--ink-900)', letterSpacing: '-0.01em',
                marginTop: 1,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                cursor: isMobile ? 'default' : 'text',
              }}
            >
              {isMobile ? (client?.name || sessionTitle) : sessionTitle}
            </div>
          )}
        </div>

        {!isMobile && (
          <span className="mono" style={{ marginLeft: 8, fontSize: '0.74rem', color: 'var(--ink-500)' }}>
            {session?.date} · {session?.durationMin || 50}m
          </span>
        )}

        {!isMobile && <div style={{ flex: 1 }} />}

        {!isMobile && (
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            fontSize: '0.72rem', color: '#7a5b27',
            padding: '4px 9px', borderRadius: 99,
            background: '#f8eedb', border: '1px solid #ebd9b3',
          }}>
            Demo mode
          </span>
        )}

        {!isMobile && (
          <>
            <button
              onClick={undo} disabled={!canUndo}
              className="btn-ghost" aria-label="Undo"
              style={{ padding: '8px 10px', opacity: canUndo ? 1 : 0.38 }}
            ><Undo2 size={14} /></button>
            <button
              onClick={redo} disabled={!canRedo}
              className="btn-ghost" aria-label="Redo"
              style={{ padding: '8px 10px', opacity: canRedo ? 1 : 0.38 }}
            ><Redo2 size={14} /></button>
          </>
        )}

        <button
          id="auto-arrange-btn"
          onClick={handleAutoArrange}
          className="btn-ghost"
          aria-label="Auto-arrange formulation"
          style={{ padding: isMobile ? '8px 10px' : undefined }}
        >
          <LayoutGrid size={14} /> {!isMobile && 'Arrange'}
        </button>

        {!isMobile && (
          <>
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleImportJSON}
            />
            <button
              onClick={() => importInputRef.current?.click()}
              className="btn-ghost" aria-label="Import JSON"
            ><FileUp size={14} /> Import</button>
            <button
              onClick={handleExportJSON}
              className="btn-ghost" aria-label="Export JSON"
            ><FileDown size={14} /> Export</button>
          </>
        )}

        <button id="library-toggle" onClick={() => setLibraryOpen(v => !v)} className="btn-ghost"
          aria-label="Intervention library"
          style={{
            background: libraryOpen ? 'var(--sage-50)' : 'transparent',
            borderColor: libraryOpen ? 'var(--sage-200)' : 'var(--rule)',
            color: libraryOpen ? 'var(--sage-700)' : 'var(--ink-700)',
            padding: isMobile ? '8px 10px' : undefined,
          }}>
          <BookOpenText size={14} /> {!isMobile && 'Intervention library'}
        </button>

        <button id="notes-toggle" onClick={() => setNotesOpen(v => !v)} className="btn-ghost"
          aria-label="Session notes"
          style={{ padding: isMobile ? '8px 10px' : undefined }}>
          <StickyNote size={14} /> {!isMobile && <>Notes {notesOpen ? <ChevronUp size={11} /> : <ChevronDown size={11} />}</>}
        </button>

        {isDirty && !isMobile && (
          <span style={{ fontSize: '0.72rem', color: 'var(--clay-600)', fontWeight: 500 }}>
            ● Unsaved
          </span>
        )}
        <button id="save-btn" className="btn-primary" onClick={handleSave}
          aria-label="Save session"
          style={{ minWidth: isMobile ? 0 : 116, justifyContent: 'center', padding: isMobile ? '10px 12px' : undefined }}>
          {saved ? <><Sparkles size={14} /> {!isMobile && 'Saved'}</> : <><Save size={14} /> {!isMobile && 'Save session'}</>}
        </button>
      </div>

      {/* ── Notes / SOAP drawer ── */}
      <AnimatePresence>
        {notesOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }} animate={{ height: 340, opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            style={{
              borderBottom: '1px solid var(--rule)',
              background: 'var(--bg-surface)', overflowY: 'auto', flexShrink: 0,
            }}
          >
            <div style={{
              display: 'grid', gridTemplateColumns: '1fr 1fr',
              gap: '10px 20px', padding: '14px 24px 20px',
            }}>
              {/* SOAP fields */}
              {[
                { key: 'S', label: 'Subjective', hint: "Client's self-report" },
                { key: 'O', label: 'Objective',  hint: 'Clinician observations' },
                { key: 'A', label: 'Assessment', hint: 'Clinical formulation' },
                { key: 'P', label: 'Plan',       hint: 'Goals for next session' },
              ].map(({ key, label, hint }) => (
                <div key={key}>
                  <label className="eyebrow" style={{ display: 'block', marginBottom: 4 }}>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                      width: 16, height: 16, borderRadius: 4,
                      background: 'var(--sage-100)', color: 'var(--sage-700)',
                      fontSize: '0.6rem', fontWeight: 700, marginRight: 5,
                    }}>{key}</span>
                    {label}
                    <span style={{ fontWeight: 400, color: 'var(--ink-400)', marginLeft: 6 }}>— {hint}</span>
                  </label>
                  <textarea
                    className="input"
                    rows={3}
                    value={sessionSoap[key]}
                    onChange={e => setSessionSoap(s => ({ ...s, [key]: e.target.value }))}
                    style={{ resize: 'vertical', fontSize: '0.85rem', lineHeight: 1.5 }}
                  />
                </div>
              ))}

              {/* Measures row */}
              <div style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'flex-end', gap: 18, paddingTop: 4 }}>
                <div className="eyebrow" style={{ color: 'var(--ink-500)', paddingBottom: 2, flexShrink: 0 }}>
                  Clinical measures
                </div>
                {[
                  { label: 'PHQ-9',  value: phq9, set: setPhq9, max: 27, hint: 'Depression (0–27)' },
                  { label: 'GAD-7',  value: gad7, set: setGad7, max: 21, hint: 'Anxiety (0–21)' },
                ].map(m => (
                  <div key={m.label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--ink-700)', whiteSpace: 'nowrap' }}>
                      {m.label}
                    </label>
                    <input
                      className="input"
                      type="number" min="0" max={m.max}
                      value={m.value}
                      onChange={e => m.set(e.target.value)}
                      placeholder="—"
                      title={m.hint}
                      style={{ width: 68, textAlign: 'center' }}
                    />
                    <span style={{ fontSize: '0.7rem', color: 'var(--ink-400)' }}>{m.hint}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Canvas + panels ── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>
        <div ref={reactFlowWrapper} style={{ flex: 1, position: 'relative' }}>

          <ReactFlow
            nodes={displayNodes} edges={displayEdges}
            connectionMode={ConnectionMode.Loose}
            onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
            onNodeClick={onNodeClick} onEdgeClick={onEdgeClick} onPaneClick={onPaneClick}
            onNodeDragStop={onNodeDragStop}
            nodeTypes={nodeTypes} edgeTypes={edgeTypes} defaultEdgeOptions={defaultEdgeOptions}
            fitView fitViewOptions={{ padding: 0.12 }}
            nodesDraggable
            onInit={setReactFlowInstance}
            minZoom={0.2} maxZoom={2}
            proOptions={{ hideAttribution: true }}
            style={{ background: 'var(--bg-canvas)' }}
          >
            <Background variant={BackgroundVariant.Dots} gap={26} size={1} color="var(--rf-dot)" />
            <Controls style={{ bottom: isMobile ? 14 : 24, left: isMobile ? 14 : 24 }} />
            {!isMobile && (
              <MiniMap
                nodeColor={(n) => {
                  const c = NODE_TYPES_CONFIG[n.data?.type]?.color || '#b3b6a9'
                  // mini-map needs concrete colors not CSS vars
                  const map = {
                    'var(--node-trigger)':      '#b8492f',
                    'var(--node-thought)':      '#6b5d8a',
                    'var(--node-emotion)':      '#c08a3e',
                    'var(--node-sensation)':    '#3d7491',
                    'var(--node-behavior)':     '#5b8463',
                    'var(--node-outcome)':      '#475940',
                    'var(--node-intervention)': '#c46a4f',
                  }
                  return map[c] || c
                }}
                style={{ bottom: 24, right: 24, width: 180, height: 120 }}
                maskColor="var(--rf-mask)"
              />
            )}

            {/* Top-left: palette */}
            <Panel position="top-left">
              <motion.div
                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--rule)',
                  borderRadius: 12, overflow: 'hidden',
                  width: 232, boxShadow: 'var(--shadow)',
                }}
              >
                <button
                  onClick={() => setPaletteOpen(v => !v)}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    width: '100%', padding: '11px 14px',
                    background: 'transparent', border: 'none', cursor: 'pointer',
                    borderBottom: paletteOpen ? '1px solid var(--rule)' : 'none',
                  }}
                >
                  <span className="eyebrow">Formulation elements</span>
                  {paletteOpen ? <ChevronUp size={13} color="var(--ink-500)" /> : <ChevronDown size={13} color="var(--ink-500)" />}
                </button>
                <AnimatePresence>
                  {paletteOpen && (
                    <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} style={{ overflow: 'hidden' }}>
                      <div style={{ padding: 6, display: 'flex', flexDirection: 'column', gap: 1 }}>
                        {PALETTE.map(item => (
                          <PaletteButton key={item.type} item={item} onAdd={addNode} />
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </Panel>

            {/* Top-right: formulation summary */}
            {nodes.length > 0 && (
              <Panel position="top-right">
                <motion.div
                  initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }}
                  style={{
                    background: 'var(--bg-surface)', border: '1px solid var(--rule)',
                    borderRadius: 12, overflow: 'hidden', minWidth: 180,
                    boxShadow: 'var(--shadow)',
                    marginRight: selectedNode ? 360 : (libraryOpen ? 360 : 0),
                    transition: 'margin-right 0.2s ease',
                  }}
                >
                  <button
                    onClick={() => setSummaryOpen(v => !v)}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      width: '100%', padding: '11px 14px',
                      background: 'transparent', border: 'none', cursor: 'pointer',
                      borderBottom: summaryOpen ? '1px solid var(--rule)' : 'none',
                    }}
                  >
                    <span className="eyebrow">Formulation</span>
                    {summaryOpen
                      ? <ChevronUp size={13} color="var(--ink-500)" />
                      : <ChevronDown size={13} color="var(--ink-500)" />}
                  </button>
                  <AnimatePresence>
                  {summaryOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    style={{ overflow: 'hidden' }}
                  >
                  <div style={{ padding: '12px 16px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {Object.entries(summary).map(([type, count]) => {
                      const cfg = NODE_TYPES_CONFIG[type]
                      if (!cfg) return null
                      return (
                        <div key={type} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ width: 6, height: 6, borderRadius: '50%', background: cfg.color }} />
                          <span style={{ fontSize: '0.78rem', color: 'var(--ink-700)', flex: 1 }}>{cfg.short}</span>
                          <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-500)' }}>{count}</span>
                        </div>
                      )
                    })}
                    <div className="divider" style={{ margin: '4px 0' }} />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--ink-700)', flex: 1 }}>Relations</span>
                      <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-500)' }}>{edges.length}</span>
                    </div>
                  </div>

                  {/* Maintaining cycles */}
                  {cycles.length > 0 && (
                    <>
                      <div className="divider" style={{ margin: '10px 0 8px' }} />
                      <button
                        onClick={() => setCyclesOpen(v => !v)}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                          width: '100%', padding: 0, background: 'transparent', border: 'none',
                          cursor: 'pointer', color: 'var(--ink-700)', marginBottom: 6,
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <RotateCw size={11} color="var(--sage-600)" strokeWidth={2} />
                          <span className="eyebrow" style={{ color: 'var(--sage-700)' }}>
                            Maintaining cycles
                          </span>
                          <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--ink-500)' }}>
                            {cycles.length}
                          </span>
                        </span>
                        {cyclesOpen
                          ? <ChevronUp size={12} color="var(--ink-500)" />
                          : <ChevronDown size={12} color="var(--ink-500)" />}
                      </button>
                      <AnimatePresence>
                        {cyclesOpen && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            style={{ overflow: 'hidden' }}
                          >
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxWidth: 280 }}>
                              {cycles.map((cycle, idx) => {
                                const isHovered = hoveredCycleIdx === idx
                                return (
                                  <div
                                    key={idx}
                                    onMouseEnter={() => setHoveredCycleIdx(idx)}
                                    onMouseLeave={() => setHoveredCycleIdx(null)}
                                    style={{
                                      padding: '7px 9px', borderRadius: 6,
                                      background: isHovered ? 'var(--sage-50)' : 'transparent',
                                      border: '1px solid',
                                      borderColor: isHovered ? 'var(--sage-200)' : 'var(--rule-soft)',
                                      cursor: 'default',
                                      transition: 'all 0.15s ease',
                                      fontSize: '0.74rem', lineHeight: 1.4,
                                    }}
                                  >
                                    <CycleTrail cycle={cycle} nodes={nodes} />
                                  </div>
                                )
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </>
                  )}
                  </div>
                  </motion.div>
                  )}
                  </AnimatePresence>
                </motion.div>
              </Panel>
            )}

            {/* Empty-state hint */}
            {nodes.length === 0 && (
              <Panel position="top-center">
                <div className="glass-surface" style={{
                  marginTop: 80, textAlign: 'center', maxWidth: 380,
                  padding: '28px 32px',
                  border: '1px dashed var(--rule-strong)', borderRadius: 14,
                }}>
                  <Sprout size={22} color="var(--sage-600)" strokeWidth={1.5} />
                  <h3 className="serif-italic" style={{
                    fontFamily: 'var(--font-serif)', fontSize: '1.05rem',
                    color: 'var(--ink-800)', marginTop: 8,
                  }}>Begin with the activating event.</h3>
                  <p style={{ marginTop: 6, fontSize: '0.85rem', color: 'var(--ink-600)', lineHeight: 1.5 }}>
                    Drop a node from the palette on the left, or pull an evidence-based intervention from the library.
                  </p>
                </div>
              </Panel>
            )}
          </ReactFlow>
        </div>

        {/* Inspector */}
        <AnimatePresence>
          {selectedNode && (
            <div style={{
              position: 'absolute',
              top: isMobile ? 'auto' : 16,
              bottom: isMobile ? 0 : 'auto',
              left: isMobile ? 0 : 'auto',
              right: isMobile ? 0 : (libraryOpen ? 360 : 16),
              zIndex: 30,
              ...(isMobile ? { width: '100%' } : {}),
            }}>
              <NodeInspector
                node={selectedNode}
                onUpdate={(id, data) => { updateNodeData(id, data); setSelectedNode(n => n ? { ...n, data: { ...n.data, ...data } } : null) }}
                onDelete={deleteNode}
                onClose={() => setSelectedNode(null)}
              />
            </div>
          )}
          {selectedEdge && (
            <div style={{
              position: 'absolute',
              top: isMobile ? 'auto' : 16,
              bottom: isMobile ? 0 : 'auto',
              left: isMobile ? 0 : 'auto',
              right: isMobile ? 0 : (libraryOpen ? 360 : 16),
              zIndex: 30,
              ...(isMobile ? { width: '100%' } : {}),
            }}>
              <EdgeInspector
                edge={selectedEdge}
                source={nodes.find(n => n.id === selectedEdge.source)}
                target={nodes.find(n => n.id === selectedEdge.target)}
                onUpdate={(id, label) => { updateEdgeLabel(id, label); setSelectedEdge(e => e ? { ...e, label } : null) }}
                onDelete={deleteEdge}
                onClose={() => setSelectedEdge(null)}
              />
            </div>
          )}
        </AnimatePresence>

        {/* Intervention drawer */}
        <AnimatePresence>
          {libraryOpen && (
            <motion.aside
              initial={{ x: 360 }} animate={{ x: 0 }} exit={{ x: 360 }}
              transition={{ ease: 'easeOut', duration: 0.22 }}
              style={{
                width: isMobile ? '100%' : 360,
                position: isMobile ? 'absolute' : 'relative',
                top: 0, bottom: 0, right: 0,
                background: 'var(--bg-surface)',
                borderLeft: '1px solid var(--rule)',
                display: 'flex', flexDirection: 'column',
                boxShadow: '-6px 0 22px rgba(40,50,37,0.05)',
                zIndex: 20,
              }}
            >
              <div style={{ padding: '20px 22px 16px', borderBottom: '1px solid var(--rule)' }}>
                <div className="eyebrow" style={{ color: 'var(--sage-600)' }}>Evidence-based</div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                  <h3 style={{ fontSize: '1.15rem' }}>Intervention library</h3>
                  <button onClick={() => setLibraryOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ink-500)' }}>
                    <X size={17} />
                  </button>
                </div>
                <p style={{ marginTop: 6, fontSize: '0.82rem', color: 'var(--ink-600)', lineHeight: 1.5 }}>
                  Drop a technique into the formulation — it links by default, then you connect it to the cognition or behaviour it targets.
                </p>
              </div>

              <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {INTERVENTION_LIBRARY.map(item => (
                    <button
                      key={item.id}
                      onClick={() => addInterventionFromLibrary(item)}
                      style={{
                        textAlign: 'left',
                        padding: '14px 16px',
                        borderRadius: 10,
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--rule)',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--clay-300)'; e.currentTarget.style.background = 'var(--clay-50)' }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--rule)';     e.currentTarget.style.background = 'var(--bg-surface)' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span className="eyebrow" style={{ color: 'var(--clay-700)' }}>{item.category}</span>
                        <Plus size={13} color="var(--clay-600)" />
                      </div>
                      <div style={{
                        marginTop: 6, fontFamily: 'var(--font-serif)', fontWeight: 500,
                        fontSize: '0.98rem', color: 'var(--ink-900)', letterSpacing: '-0.01em',
                      }}>
                        {item.title}
                      </div>
                      <div style={{ marginTop: 4, fontSize: '0.81rem', color: 'var(--ink-600)', lineHeight: 1.5 }}>
                        {item.description}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
