import { useEffect, useRef, useState } from 'react'
import { motion, useMotionValue, useSpring, useTransform, useInView } from 'framer-motion'

const EASE_OUT = [0.22, 1, 0.36, 1]

export const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  show:   { opacity: 1, y: 0,  transition: { duration: 0.55, ease: EASE_OUT } },
}

export const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
}

export function StaggerContainer({ children, delay = 0, className, style }) {
  return (
    <motion.div
      className={className}
      style={style}
      initial="hidden"
      animate="show"
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: 0.07, delayChildren: delay } },
      }}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({ children, className, style, ...rest }) {
  return (
    <motion.div className={className} style={style} variants={fadeUp} {...rest}>
      {children}
    </motion.div>
  )
}

export function FadeIn({ children, delay = 0, y = 8, className, style }) {
  return (
    <motion.div
      className={className}
      style={style}
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE_OUT, delay }}
    >
      {children}
    </motion.div>
  )
}

export function HoverLift({ children, className, style, lift = 3, ...rest }) {
  return (
    <motion.div
      className={className}
      style={style}
      whileHover={{ y: -lift, transition: { duration: 0.2, ease: EASE_OUT } }}
      whileTap={{ y: -1, transition: { duration: 0.1 } }}
      {...rest}
    >
      {children}
    </motion.div>
  )
}

// Animated count-up. Triggers when scrolled into view.
export function CountUp({ value, duration = 1.1, decimals = 0, prefix = '', suffix = '', style, className }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' })
  const mv = useMotionValue(0)
  const spring = useSpring(mv, { duration: duration * 1000, bounce: 0 })
  const [shown, setShown] = useState(prefix + (0).toFixed(decimals) + suffix)

  useEffect(() => {
    if (!inView) return
    if (typeof value !== 'number' || isNaN(value)) {
      setShown(String(value))
      return
    }
    mv.set(value)
  }, [inView, value, mv])

  useEffect(() => {
    const unsub = spring.on('change', (latest) => {
      setShown(prefix + Number(latest).toFixed(decimals) + suffix)
    })
    return unsub
  }, [spring, decimals, prefix, suffix])

  return (
    <span ref={ref} className={className} style={style}>{shown}</span>
  )
}

// Animated dash for trend arrows / icons
export function TrendBadge({ delta, decimals = 1, label, accent = 'sage' }) {
  if (typeof delta !== 'number') return null
  const down = delta < 0
  const color = accent === 'sage' && down ? 'var(--sage-700)' : (accent === 'sage' ? 'var(--clay-700)' : accent)
  return (
    <motion.span
      initial={{ opacity: 0, x: -4 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.4, duration: 0.4 }}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 5,
        fontSize: '0.74rem', fontWeight: 600, color,
      }}
    >
      <motion.span
        animate={{ y: down ? [0, 2, 0] : [0, -2, 0] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: EASE_OUT }}
      >{down ? '↓' : '↑'}</motion.span>
      {label || `${delta > 0 ? '+' : ''}${delta.toFixed(decimals)}`}
    </motion.span>
  )
}

// Animated section reveal on scroll
export function Reveal({ children, delay = 0, y = 16, className, style, once = true }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once, margin: '0px 0px -8% 0px' })
  return (
    <motion.div
      ref={ref}
      className={className}
      style={style}
      initial={{ opacity: 0, y }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.55, ease: EASE_OUT, delay }}
    >
      {children}
    </motion.div>
  )
}

// Magnetic-style cursor follow on cards (subtle 3D tilt)
export function TiltCard({ children, className, style, max = 6, ...rest }) {
  const ref = useRef(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rx = useTransform(y, [-50, 50], [max, -max])
  const ry = useTransform(x, [-50, 50], [-max, max])
  const onMove = (e) => {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    x.set(((e.clientX - r.left) / r.width  - 0.5) * 100)
    y.set(((e.clientY - r.top)  / r.height - 0.5) * 100)
  }
  const onLeave = () => { x.set(0); y.set(0) }
  return (
    <motion.div
      ref={ref}
      className={className}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      style={{
        ...style,
        rotateX: rx, rotateY: ry, transformPerspective: 800, transformStyle: 'preserve-3d',
      }}
      transition={{ type: 'spring', stiffness: 200, damping: 18 }}
      {...rest}
    >
      {children}
    </motion.div>
  )
}
