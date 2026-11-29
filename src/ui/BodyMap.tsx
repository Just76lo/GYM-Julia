import { MUSCLE_GROUPS, intensity } from '../logic/muscles'

type Shape =
  | { t: 'e'; cx: number; cy: number; rx: number; ry: number }
  | { t: 'r'; x: number; y: number; w: number; h: number; rx?: number }
  | { t: 'p'; pts: string }

interface Region { g: string; s: Shape }

const e = (cx: number, cy: number, rx: number, ry: number): Shape => ({ t: 'e', cx, cy, rx, ry })
const r = (x: number, y: number, w: number, h: number, rx = 8): Shape => ({ t: 'r', x, y, w, h, rx })
const p = (pts: string): Shape => ({ t: 'p', pts })

/** Eigenes schlichtes Körper-Schema, Mitte bei x = 100 */
const FRONT: Region[] = [
  { g: 'shoulders', s: e(64, 76, 14, 12) }, { g: 'shoulders', s: e(136, 76, 14, 12) },
  { g: 'chest', s: r(72, 66, 26, 28, 11) }, { g: 'chest', s: r(102, 66, 26, 28, 11) },
  { g: 'biceps', s: e(53, 112, 9, 22) }, { g: 'biceps', s: e(147, 112, 9, 22) },
  { g: 'forearms', s: e(45, 166, 8, 26) }, { g: 'forearms', s: e(155, 166, 8, 26) },
  { g: 'abs', s: r(82, 98, 36, 58, 12) },
  { g: 'hips', s: e(70, 178, 9, 14) }, { g: 'hips', s: e(130, 178, 9, 14) },
  { g: 'legs', s: r(76, 190, 23, 98, 11) }, { g: 'legs', s: r(101, 190, 23, 98, 11) },
  { g: 'calves', s: r(79, 298, 18, 70, 9) }, { g: 'calves', s: r(103, 298, 18, 70, 9) },
]

const BACK: Region[] = [
  { g: 'back', s: p('92,46 108,46 132,64 68,64') },
  { g: 'shoulders', s: e(64, 76, 14, 12) }, { g: 'shoulders', s: e(136, 76, 14, 12) },
  { g: 'back', s: p('72,68 128,68 123,128 77,128') },
  { g: 'triceps', s: e(53, 112, 9, 22) }, { g: 'triceps', s: e(147, 112, 9, 22) },
  { g: 'forearms', s: e(45, 166, 8, 26) }, { g: 'forearms', s: e(155, 166, 8, 26) },
  { g: 'lowback', s: r(80, 130, 40, 28, 9) },
  { g: 'glutes', s: e(86, 180, 16, 19) }, { g: 'glutes', s: e(114, 180, 16, 19) },
  { g: 'legs', s: r(76, 204, 23, 86, 11) }, { g: 'legs', s: r(101, 204, 23, 86, 11) },
  { g: 'calves', s: r(79, 298, 18, 70, 9) }, { g: 'calves', s: r(103, 298, 18, 70, 9) },
]

const drawShape = (s: Shape, props: Record<string, unknown>) =>
  s.t === 'e' ? <ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} {...props} />
    : s.t === 'r' ? <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx} {...props} />
      : <polygon points={s.pts} {...props} />

function Figure({ regions, values, label }: { regions: Region[]; values: Record<string, number>; label: string }) {
  const byId = new Map(MUSCLE_GROUPS.map((g) => [g.id, g]))
  return (
    <svg viewBox="20 0 160 380" className="bodymap-fig" role="img" aria-label={label}>
      {/* Silhouette */}
      <circle cx="100" cy="28" r="18" className="bm-base" />
      <rect x="93" y="44" width="14" height="14" className="bm-base" />
      <rect x="68" y="60" width="64" height="106" rx="18" className="bm-base" />
      <ellipse cx="53" cy="112" rx="12" ry="26" className="bm-base" />
      <ellipse cx="147" cy="112" rx="12" ry="26" className="bm-base" />
      <ellipse cx="45" cy="166" rx="10" ry="30" className="bm-base" />
      <ellipse cx="155" cy="166" rx="10" ry="30" className="bm-base" />
      <rect x="72" y="166" width="56" height="30" rx="14" className="bm-base" />
      <rect x="73" y="186" width="27" height="108" rx="13" className="bm-base" />
      <rect x="100" y="186" width="27" height="108" rx="13" className="bm-base" />
      <rect x="77" y="294" width="21" height="80" rx="10" className="bm-base" />
      <rect x="102" y="294" width="21" height="80" rx="10" className="bm-base" />
      {regions.map((rg, i) => {
        const g = byId.get(rg.g)!
        const o = intensity(g, values[rg.g] ?? 0)
        return (
          <g key={i}>
            {drawShape(rg.s, { className: 'bm-region' })}
            {o > 0 && drawShape(rg.s, { className: 'bm-fill', fillOpacity: 0.18 + 0.82 * o })}
          </g>
        )
      })}
    </svg>
  )
}

/** Körpergrafik vorne und hinten, Muskelgruppen nach Sätzen eingefärbt */
export function BodyMap({ values }: { values: Record<string, number> }) {
  return (
    <div className="bodymap">
      <figure><Figure regions={FRONT} values={values} label="Körper von vorne" /><figcaption>Vorne</figcaption></figure>
      <figure><Figure regions={BACK} values={values} label="Körper von hinten" /><figcaption>Hinten</figcaption></figure>
    </div>
  )
}
