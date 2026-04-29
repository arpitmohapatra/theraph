import React, { memo } from 'react'
import { Handle, Position } from '@xyflow/react'
import {
  Zap, BrainCircuit, Waves, Activity, Footprints,
  CornerDownRight, Sprout,
} from 'lucide-react'
import { NODE_TYPES_CONFIG, FREQUENCY_UNIT_MAP } from '../store'
import { User } from 'lucide-react'

const ICONS = {
  Zap, BrainCircuit, Waves, Activity, Footprints,
  CornerDownRight, Sprout,
}

function NodeIcon({ iconKey, color }) {
  const Cmp = ICONS[iconKey] || Activity
  return <Cmp size={14} strokeWidth={1.7} color={color} />
}

const BaseNode = memo(({ data, selected }) => {
  const cfg = NODE_TYPES_CONFIG[data.type] || {
    label: data.type, color: 'var(--ink-500)', iconKey: 'Activity', short: data.type,
  }

  return (
    <div
      style={{
        '--nc': cfg.color,
        minWidth: 192,
        maxWidth: 248,
        background: 'var(--bg-surface)',
        border: `1px solid ${selected ? 'var(--ink-700)' : 'var(--rule)'}`,
        borderLeft: `3px solid ${cfg.color}`,
        borderRadius: 8,
        boxShadow: selected
          ? '0 0 0 2px rgba(40,50,37,0.08), 0 12px 28px rgba(40,50,37,0.10)'
          : '0 1px 2px rgba(40,50,37,0.05), 0 1px 1px rgba(40,50,37,0.03)',
        transition: 'box-shadow 0.18s ease, border-color 0.18s ease',
        cursor: 'grab',
        position: 'relative',
        fontFamily: 'var(--font-sans)',
      }}
    >
      {/* Eyebrow header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '9px 14px 4px',
      }}>
        <NodeIcon iconKey={cfg.iconKey} color={cfg.color} />
        <span style={{
          fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.14em',
          textTransform: 'uppercase', color: cfg.color,
        }}>{cfg.short || cfg.label}</span>
        {data.intensity != null && (
          <span style={{
            marginLeft: 'auto',
            fontFamily: 'var(--font-mono)', fontSize: '0.6875rem',
            color: 'var(--ink-500)', fontWeight: 500,
          }}>{data.intensity}/10</span>
        )}
        {data.intensity == null && data.frequency != null && (
          <span style={{
            marginLeft: 'auto',
            fontFamily: 'var(--font-mono)', fontSize: '0.6875rem',
            color: 'var(--ink-500)', fontWeight: 500,
          }}>{data.frequency}{(FREQUENCY_UNIT_MAP[data.frequencyUnit] || FREQUENCY_UNIT_MAP.month).short}</span>
        )}
      </div>

      {/* Actor chip — interpersonal context for triggers/behaviors */}
      {data.actor && data.actor !== 'Self' && (
        <div style={{ padding: '0 14px 0' }}>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            padding: '2px 7px', borderRadius: 99,
            background: 'var(--bg-tint)',
            border: '1px solid var(--rule)',
            fontSize: '0.66rem', fontWeight: 600,
            color: 'var(--ink-700)', letterSpacing: '0.02em',
          }}>
            <User size={9} strokeWidth={2} />
            {data.actor}
          </span>
        </div>
      )}

      {/* Body */}
      <div style={{ padding: '0 14px 14px' }}>
        <div style={{
          fontFamily: 'var(--font-serif)',
          fontSize: '0.95rem',
          fontWeight: 500,
          color: 'var(--ink-900)',
          lineHeight: 1.3,
          letterSpacing: '-0.005em',
        }}>
          {data.label}
        </div>

        {data.note && (
          <div style={{
            fontSize: '0.78rem', color: 'var(--ink-600)',
            lineHeight: 1.5, marginTop: 6,
            display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>
            {data.note}
          </div>
        )}

        {data.intensity != null && (
          <div style={{ marginTop: 10 }}>
            <div style={{
              height: 3, borderRadius: 99, background: 'var(--ink-100)', overflow: 'hidden',
            }}>
              <div style={{
                height: '100%', width: `${Math.min(10, data.intensity) * 10}%`,
                background: cfg.color, transition: 'width 0.25s ease',
              }} />
            </div>
          </div>
        )}
      </div>

      {/* 4-direction handles. ConnectionMode.Loose lets each act as
          source or target; back-edges in cycles route via top/bottom. */}
      <Handle id="left"   type="source" position={Position.Left}   style={handleStyle(cfg.color)} />
      <Handle id="right"  type="source" position={Position.Right}  style={handleStyle(cfg.color)} />
      <Handle id="top"    type="source" position={Position.Top}    style={handleStyle(cfg.color)} />
      <Handle id="bottom" type="source" position={Position.Bottom} style={handleStyle(cfg.color)} />
    </div>
  )
})

function handleStyle(color) {
  return {
    background: color,
    border: '2px solid var(--bg-base)',
    width: 9, height: 9,
    opacity: 0.65,
  }
}

export const nodeTypes = {
  trigger:      (props) => <BaseNode {...props} />,
  thought:      (props) => <BaseNode {...props} />,
  emotion:      (props) => <BaseNode {...props} />,
  sensation:    (props) => <BaseNode {...props} />,
  behavior:     (props) => <BaseNode {...props} />,
  outcome:      (props) => <BaseNode {...props} />,
  intervention: (props) => <BaseNode {...props} />,
}

export { ICONS as NODE_ICONS }
export default nodeTypes
