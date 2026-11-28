import type { ExerciseLog, SetLog } from './types'

export const fmt = (n: number, digits = 1): string =>
  (Math.round(n * 10 ** digits) / 10 ** digits).toString().replace('.', ',')

export const roundTo = (x: number, step: number): number =>
  step > 0 ? Math.round(x / step) * step : x

/** Epley: 1RM = w * (1 + r/30) */
export const epley = (weight: number, reps: number): number => weight * (1 + reps / 30)

export const weightFromE1rm = (e1rm: number, reps: number, rir: number, inc: number): number =>
  Math.max(0, roundTo(e1rm / (1 + (reps + rir) / 30), inc))

export const bestE1rm = (sets: SetLog[]): number =>
  sets.reduce((m, s) => (s.done && s.weight > 0 ? Math.max(m, epley(s.weight, s.reps)) : m), 0)

export const doneSets = (sets: SetLog[]): SetLog[] => sets.filter((s) => s.done)

export const volume = (sets: SetLog[]): number =>
  doneSets(sets).reduce((v, s) => v + s.weight * s.reps, 0)

export function describeSets(sets: SetLog[], unit = 'kg'): string {
  const d = doneSets(sets)
  if (!d.length) return '–'
  const reps = d.map((s) => s.reps)
  const same = reps.every((r) => r === reps[0])
  const rirMin = Math.min(...d.map((s) => s.rir))
  const w = d[d.length - 1].weight
  return `${same ? `${d.length}x${reps[0]}` : reps.join('/')} @ ${w > 0 ? `${fmt(w)} ${unit}` : 'Körpergewicht'} · RIR ${rirMin}`
}

export interface ExRule {
  repMin: number
  repMax: number
  inc: number
}

export type Action = 'start' | 'increase' | 'double' | 'hold' | 'repsUp' | 'decrease' | 'reduced'

export interface Suggestion {
  weight: number
  reps: number
  action: Action
  reason: string
}

/**
 * Double Progression mit RIR-Steuerung.
 * `rirLow` ist das untere Ende des Ziel-RIR des aktuellen Blocks.
 * Reihenfolge der Regeln: doppeltes Inkrement > Inkrement > Abzug > Wiederholung +1.
 */
export function suggestNext(rule: ExRule, last: SetLog[] | undefined, rirLow: number): Suggestion {
  const sets = last ? doneSets(last) : []
  if (!sets.length) {
    return { weight: 0, reps: rule.repMin, action: 'start', reason: 'Noch keine Daten – Startgewicht selbst wählen' }
  }
  const weight = sets[sets.length - 1].weight
  const reps = sets.map((s) => s.reps)
  const rirs = sets.map((s) => s.rir)
  const minRir = Math.min(...rirs)
  const avgRir = rirs.reduce((a, b) => a + b, 0) / rirs.length
  const minReps = Math.min(...reps)
  const top = sets.every((s) => s.reps >= rule.repMax)
  const label = `Letztes Mal ${describeSets(sets).split(' @ ')[0]} @ RIR ${minRir}`

  if (top && rule.inc <= 0) {
    return { weight, reps: rule.repMax, action: 'hold', reason: `${label} → Obergrenze erreicht: mehr Wiederholungen oder schwerere Variante` }
  }
  if (top && minRir >= rirLow + 2) {
    const w = weight + 2 * rule.inc
    return { weight: w, reps: rule.repMin, action: 'double', reason: `${label} → +${fmt(2 * rule.inc)} kg (doppelter Sprung)` }
  }
  if (top && minRir >= rirLow) {
    return { weight: weight + rule.inc, reps: rule.repMin, action: 'increase', reason: `${label} → +${fmt(rule.inc)} kg` }
  }
  if (weight > 0 && (minReps < rule.repMin || avgRir < rirLow - 1)) {
    let w = roundTo(weight * 0.95, rule.inc)
    if (w >= weight && weight > 0) w = Math.max(0, weight - rule.inc)
    return { weight: w, reps: rule.repMin, action: 'decrease', reason: `${label} → −5 % (${fmt(w)} kg)` }
  }
  const target = Math.min(rule.repMax, Math.max(rule.repMin, minReps + 1))
  return {
    weight,
    reps: target,
    action: target > minReps ? 'repsUp' : 'hold',
    reason: `${label} → gleiches Gewicht, Ziel ${target} Wdh.`,
  }
}

/** Höchstes Gewicht der abgeschlossenen Sätze */
export const topWeight = (log: ExerciseLog): number =>
  doneSets(log.sets).reduce((m, s) => Math.max(m, s.weight), 0)
