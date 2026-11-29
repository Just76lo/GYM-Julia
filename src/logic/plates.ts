export const ALL_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
export const BAR_OPTIONS = [10, 15, 20]
export const DEFAULT_BAR = 20

export interface PlateResult {
  requested: number
  /** tatsächlich erreichbares Gesamtgewicht */
  total: number
  /** Scheiben pro Seite, schwerste zuerst */
  perSide: number[]
  exact: boolean
  bar: number
}

const UNIT = 0.25

/**
 * Welche Scheiben pro Seite auf die Stange müssen. Ist das Zielgewicht mit den
 * verfügbaren Scheiben nicht exakt möglich, wird das nächstmögliche berechnet
 * (bei Gleichstand das leichtere). Es werden möglichst wenige Scheiben verwendet.
 */
export function platesFor(target: number, bar: number, plates: number[]): PlateResult {
  const avail = [...new Set(plates)].filter((p) => p > 0).sort((a, b) => b - a)
  if (target <= bar || !avail.length) {
    return { requested: target, total: bar, perSide: [], exact: Math.abs(target - bar) < 1e-9, bar }
  }
  const want = Math.round((target - bar) / 2 / UNIT)
  const units = avail.map((p) => Math.round(p / UNIT))
  const max = want + Math.max(...units)
  const INF = 1e9
  const cnt: number[] = Array(max + 1).fill(INF)
  const via: number[] = Array(max + 1).fill(0)
  cnt[0] = 0
  for (let k = 1; k <= max; k++) {
    for (const u of units) {
      if (k >= u && cnt[k - u] + 1 < cnt[k]) {
        cnt[k] = cnt[k - u] + 1
        via[k] = u
      }
    }
  }
  let best = 0
  search: for (let d = 0; d <= max; d++) {
    for (const k of [want - d, want + d]) {
      if (k >= 0 && k <= max && cnt[k] < INF) {
        best = k
        break search
      }
    }
  }
  const perSide: number[] = []
  for (let k = best; k > 0; k -= via[k]) perSide.push(via[k] * UNIT)
  perSide.sort((a, b) => b - a)
  const total = bar + 2 * best * UNIT
  return { requested: target, total, perSide, exact: Math.abs(total - target) < 1e-6, bar }
}

const num = (n: number) => String(n).replace('.', ',')

/** „10 + 2,5“ */
export const perSideText = (r: PlateResult): string => (r.perSide.length ? r.perSide.map(num).join(' + ') : 'keine Scheiben')
