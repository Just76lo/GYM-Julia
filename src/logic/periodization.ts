import type { BlockId, PlanExercise } from './types'

export interface BlockInfo {
  id: BlockId
  label: string
  weeks: [number, number]
  /** Untergrenze des Ziel-RIR (steuert die Progression) */
  rirLow: number
  rirText: string
  hint: string
}

export const BLOCKS: BlockInfo[] = [
  { id: 'basis', label: 'Basis', weeks: [1, 4], rirLow: 2, rirText: '2–3', hint: 'Technik und Grundlage aufbauen, Ziel-RIR 2–3.' },
  { id: 'kraft', label: 'Kraft', weeks: [5, 8], rirLow: 1, rirText: '1–2', hint: 'Hip Thrust, Kniebeuge und Bankdrücken mit 4–6 Wdh, Ziel-RIR 1–2.' },
  { id: 'kraft2', label: 'Kraft II', weeks: [9, 11], rirLow: 1, rirText: '1–2', hint: 'Wie Kraft: schwere Grundübungen mit 4–6 Wdh, Ziel-RIR 1–2.' },
  { id: 'deload', label: 'Deload', weeks: [12, 12], rirLow: 4, rirText: '4', hint: 'Leichte Woche: Sätze halbiert, Gewicht −10 %, Ziel-RIR 4.' },
]

export const CYCLE_WEEKS = 12

export const blockInfo = (id: BlockId): BlockInfo => BLOCKS.find((b) => b.id === id)!

/** Blöcke, in denen die Einheit bewusst reduziert ist */
export const isReliefBlock = (b: BlockId): boolean => b === 'deload'

export function blockForWeek(week: number): BlockInfo {
  const w = Math.min(Math.max(week, 1), CYCLE_WEEKS)
  return BLOCKS.find((b) => w >= b.weeks[0] && w <= b.weeks[1])!
}

const DAY_MS = 86_400_000

/** Datum (YYYY-MM-DD) → lokale Mitternacht */
export const parseDate = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const isoDate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Zykluswoche (1-basiert) für ein Datum; < 1 vor Start, > 12 nach Zyklusende. */
export function weekOfCycle(start: string, date: string): number {
  const diff = Math.round((parseDate(date).getTime() - parseDate(start).getTime()) / DAY_MS)
  return Math.floor(diff / 7) + 1
}

/** 0 = Montag … 6 = Sonntag */
export const weekdayIndex = (date: string): number => (parseDate(date).getDay() + 6) % 7

/** Wendet die Überschreibung der Kraft-Blöcke (Sätze, Wiederholungsbereich) an. */
export function applyBlock(ex: PlanExercise, block: BlockId): PlanExercise {
  if ((block === 'kraft' || block === 'kraft2') && ex.kraft) return { ...ex, ...ex.kraft }
  return ex
}
