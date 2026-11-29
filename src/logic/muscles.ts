import { addDays, mondayOf } from './schedule'
import { doneSets } from './progression'
import type { Session } from './types'

export interface MuscleGroup {
  id: string
  label: string
  muscles: string[]
  /** Richtwert Sätze pro Woche (von, bis); ohne Wert gibt es keine Empfehlung */
  range?: [number, number]
}

const BIG: [number, number] = [10, 20]
const SMALL: [number, number] = [4, 10]

export const MUSCLE_GROUPS: MuscleGroup[] = [
  { id: 'glutes', label: 'Po', muscles: ['glutes'], range: BIG },
  { id: 'legs', label: 'Beine', muscles: ['quadriceps', 'hamstrings'], range: BIG },
  { id: 'back', label: 'Rücken', muscles: ['lats', 'middle back', 'traps'], range: BIG },
  { id: 'chest', label: 'Brust', muscles: ['chest'], range: BIG },
  { id: 'shoulders', label: 'Schultern', muscles: ['shoulders'], range: BIG },
  { id: 'biceps', label: 'Bizeps', muscles: ['biceps'], range: SMALL },
  { id: 'triceps', label: 'Trizeps', muscles: ['triceps'], range: SMALL },
  { id: 'calves', label: 'Waden', muscles: ['calves'], range: SMALL },
  { id: 'lowback', label: 'Unterer Rücken', muscles: ['lower back'], range: SMALL },
  { id: 'abs', label: 'Bauch', muscles: ['abdominals'] },
  { id: 'hips', label: 'Hüfte seitlich/innen', muscles: ['abductors', 'adductors'] },
  { id: 'forearms', label: 'Unterarme', muscles: ['forearms'] },
]

export interface MuscleInfo {
  primary: string[]
  secondary: string[]
}

/**
 * Wie viele Sätze eine Übung für eine Muskelgruppe zählt: Hauptmuskel 1 Satz, Hilfsmuskel 0,5 Satz.
 * Trifft eine Übung mehrere Muskeln derselben Gruppe, zählt der höhere Wert (kein Doppelzählen).
 */
export function groupWeight(g: MuscleGroup, m: MuscleInfo): number {
  if (m.primary.some((x) => g.muscles.includes(x))) return 1
  if (m.secondary.some((x) => g.muscles.includes(x))) return 0.5
  return 0
}

/** Sätze pro Muskelgruppe in einem Datumsbereich (inklusive). Nur abgehakte Arbeitssätze, Aufwärmsätze zählen nicht. */
export function countSets(sessions: Session[], info: (exId: string) => MuscleInfo | undefined, from: string, to: string): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g.id, 0]))
  for (const s of sessions) {
    if (s.date < from || s.date > to) continue
    for (const e of s.entries) {
      const m = info(e.exId)
      if (!m) continue
      const n = doneSets(e.sets).length
      if (!n) continue
      for (const g of MUSCLE_GROUPS) out[g.id] += n * groupWeight(g, m)
    }
  }
  return out
}

export type MuscleRange = 'this' | 'last' | 'avg'

/**
 * Werte für „diese Woche“, „letzte Woche“ oder den Schnitt der letzten 4 abgeschlossenen Wochen
 * (bei kürzerem Verlauf nur die Wochen seit der ersten Einheit).
 */
export function muscleTotals(
  sessions: Session[], info: (exId: string) => MuscleInfo | undefined, today: string, range: MuscleRange,
): Record<string, number> {
  const mon = mondayOf(today)
  if (range === 'this') return countSets(sessions, info, mon, addDays(mon, 6))
  if (range === 'last') return countSets(sessions, info, addDays(mon, -7), addDays(mon, -1))
  const first = sessions.filter((s) => s.entries.some((e) => doneSets(e.sets).length)).map((s) => s.date).sort()[0]
  const firstMon = first ? mondayOf(first) : mon
  const weeks = [1, 2, 3, 4].map((i) => addDays(mon, -7 * i)).filter((m) => m >= firstMon)
  const out: Record<string, number> = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g.id, 0]))
  if (!weeks.length) return out
  for (const w of weeks) {
    const c = countSets(sessions, info, w, addDays(w, 6))
    for (const g of MUSCLE_GROUPS) out[g.id] += c[g.id] / weeks.length
  }
  return out
}

export type MuscleStatus = 'low' | 'ok' | 'none'

/** „zu wenig“ erst unter dem Richtwert; ohne Richtwert gibt es keine Bewertung */
export function muscleStatus(g: MuscleGroup, value: number): MuscleStatus {
  if (!g.range) return 'none'
  return value < g.range[0] ? 'low' : 'ok'
}

/** Intensität 0–1 für die Einfärbung der Körpergrafik */
export function intensity(g: MuscleGroup, value: number): number {
  const hi = g.range ? g.range[1] : 10
  return Math.max(0, Math.min(1, value / hi))
}
