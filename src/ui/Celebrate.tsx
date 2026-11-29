import { useEffect } from 'react'
import { Icon } from './icons'

/** Dezente Einblendung „Neue Bestleistung!“ mit kurzer Animation (verschwindet von selbst) */
export function RecordToast({ name, lines, onDone }: { name: string; lines: string[]; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3600)
    return () => clearTimeout(t)
  }, [onDone, name, lines])
  return (
    <div className="record-toast" role="status" aria-live="polite" onClick={onDone}>
      <span className="star"><Icon name="star" size={22} /></span>
      <div>
        <b>Neue Bestleistung!</b>
        <div className="small">{name}</div>
        {lines.map((l) => <div className="small muted-ink" key={l}>{l}</div>)}
      </div>
    </div>
  )
}

const PIECES = Array.from({ length: 18 }, (_, i) => i)

/** Kleine Feier-Animation (Konfetti) beim Erreichen des Wochenziels */
export function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {PIECES.map((i) => (
        <i key={i} style={{ left: `${(i * 53) % 100}%`, animationDelay: `${(i % 6) * 90}ms`, background: ['var(--accent)', 'var(--blue)', 'var(--warn)', 'var(--ok)'][i % 4], ['--dx' as string]: `${((i * 37) % 60) - 30}px` }} />
      ))}
    </div>
  )
}
