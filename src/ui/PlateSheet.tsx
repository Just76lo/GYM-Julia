import { perSideText, platesFor } from '../logic/plates'
import { fmt } from '../logic/progression'
import { Sheet } from './common'

/** Farben nach üblicher Scheibenfarbe, mit dunkler Beschriftung bzw. heller bei dunklen Scheiben */
const COLORS: Record<number, { fill: string; ink: string }> = {
  25: { fill: '#d64545', ink: '#fff' },
  20: { fill: '#2f6fd1', ink: '#fff' },
  15: { fill: '#e8b923', ink: '#2b2200' },
  10: { fill: '#2f9e5b', ink: '#fff' },
  5: { fill: '#f1f1f1', ink: '#222' },
  2.5: { fill: '#555a66', ink: '#fff' },
  1.25: { fill: '#b8bcc6', ink: '#222' },
}
const colorOf = (p: number) => COLORS[p] ?? { fill: '#8a8f9c', ink: '#fff' }
const heightOf = (p: number) => Math.min(112, 34 + p * 3.2)

/** Scheiben pro Seite: Grafik und Text */
export function PlateSheet({ weight, bar, plates, onClose }: { weight: number; bar: number; plates: number[]; onClose: () => void }) {
  const r = platesFor(weight, bar, plates)
  const W = 14
  const gap = 2
  const startX = 74
  const width = Math.max(320, startX + r.perSide.length * (W + gap) + 40)
  return (
    <Sheet title="Scheiben" onClose={onClose}>
      <p className="plate-main">
        <span className="muted small">Pro Seite</span><br />
        <b className="plate-text">{perSideText(r)}{r.perSide.length ? ' kg' : ''}</b>
      </p>
      <svg className="plate-svg" viewBox={`0 0 ${width} 136`} role="img" aria-label={`Pro Seite: ${perSideText(r)}`}>
        <rect x="10" y="64" width={width - 20} height="8" rx="4" fill="var(--line-strong)" />
        <rect x="52" y="56" width="14" height="24" rx="3" fill="var(--muted)" />
        {r.perSide.map((p, i) => {
          const h = heightOf(p)
          const x = startX + i * (W + gap)
          const c = colorOf(p)
          return (
            <g key={i}>
              <rect x={x} y={68 - h / 2} width={W} height={h} rx="3" fill={c.fill} stroke="rgba(0,0,0,.35)" strokeWidth="1" />
              <text x={x + W / 2} y={68 - h / 2 - 5} textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--text)">{String(p).replace('.', ',')}</text>
            </g>
          )
        })}
        {!r.perSide.length && <text x={startX} y="72" fontSize="11" fill="var(--muted)">nur Stange</text>}
      </svg>
      <p>Gesamt <b>{fmt(r.total)} kg</b> <span className="muted">(Stange {fmt(bar)} kg + 2 × Scheiben)</span></p>
      {!r.exact && (
        <div className="banner">
          {weight < bar
            ? `Das Gewicht liegt unter der Stange (${fmt(bar)} kg).`
            : `Mit den eingestellten Scheiben sind ${fmt(weight)} kg nicht exakt möglich. Nächstmöglich: ${fmt(r.total)} kg.`}
        </div>
      )}
      <p className="muted small">Stangengewicht und verfügbare Scheiben änderst du unter Mehr → Training.</p>
    </Sheet>
  )
}
