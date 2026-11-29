import { roundTo } from './progression'

export interface WarmupSet {
  pct: number
  reps: number
  weight: number
}

export const WARMUP_STEPS: { pct: number; reps: number }[] = [
  { pct: 0.4, reps: 8 },
  { pct: 0.6, reps: 5 },
  { pct: 0.8, reps: 2 },
]

/** Übungen (Bibliotheks-ID), für die Aufwärmsätze vorgeschlagen werden */
export const WARMUP_EXERCISES: { exId: string; label: string }[] = [
  { exId: 'Barbell_Hip_Thrust', label: 'Hip Thrust' },
  { exId: 'Barbell_Full_Squat', label: 'Kniebeuge' },
  { exId: 'Romanian_Deadlift', label: 'Rumänisches Kreuzheben' },
  { exId: 'Barbell_Bench_Press_-_Medium_Grip', label: 'Bankdrücken' },
]

export const hasWarmup = (exId: string, off: string[]): boolean =>
  WARMUP_EXERCISES.some((e) => e.exId === exId) && !off.includes(exId)

/**
 * 40 % x 8, 60 % x 5, 80 % x 2 des ersten Arbeitsgewichts, auf 2,5 kg gerundet, mindestens Stangengewicht.
 * Ist das Arbeitsgewicht nicht schwerer als die Stange, gibt es keine Aufwärmsätze.
 */
export function warmupSets(work: number, bar: number): WarmupSet[] {
  if (!(work > bar)) return []
  return WARMUP_STEPS.map((s) => ({ ...s, weight: Math.max(bar, roundTo(work * s.pct, 2.5)) }))
}
