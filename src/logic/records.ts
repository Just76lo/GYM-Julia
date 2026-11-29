import { doneSets, epley, fmt } from './progression'
import type { SetLog, Session } from './types'

export type RecordKind = 'weight' | 'reps' | 'e1rm'

export interface RecordHit {
  kind: RecordKind
  label: string
}

/** Mindestverbesserung beim geschätzten 1RM, damit es als neue Bestleistung zählt */
const E1RM_MIN = 0.1

/**
 * Bestleistungen eines gerade abgehakten Satzes im Vergleich zu allen früheren Arbeitssätzen
 * derselben Übung (`prev`). Ohne frühere Daten gibt es keine Bestleistung.
 * Aufwärmsätze gehören nicht in `prev` (sie werden gar nicht als Sätze gespeichert).
 */
export function detectRecords(prev: SetLog[], set: SetLog): RecordHit[] {
  const before = prev.filter((s) => s.done)
  if (!before.length || !set.done || set.reps <= 0) return []
  const hits: RecordHit[] = []
  const maxW = Math.max(...before.map((s) => s.weight))
  if (set.weight > 0 && set.weight > maxW) hits.push({ kind: 'weight', label: `Gewichtsrekord: ${fmt(set.weight)} kg` })
  const sameW = before.filter((s) => Math.abs(s.weight - set.weight) < 1e-9)
  if (sameW.length && set.reps > Math.max(...sameW.map((s) => s.reps))) {
    hits.push({ kind: 'reps', label: `Wiederholungsrekord: ${set.reps} × ${set.weight > 0 ? `${fmt(set.weight)} kg` : 'Körpergewicht'}` })
  }
  if (set.weight > 0) {
    const e = epley(set.weight, set.reps)
    const maxE = Math.max(...before.filter((s) => s.weight > 0).map((s) => epley(s.weight, s.reps)), 0)
    if (e > maxE + E1RM_MIN) hits.push({ kind: 'e1rm', label: `Neues geschätztes 1RM: ${fmt(e)} kg` })
  }
  return hits
}

export interface ExerciseRecords {
  pid: string
  name: string
  weight?: { kg: number; reps: number; date: string }
  e1rm?: { kg: number; date: string }
  reps?: { reps: number; kg: number; date: string }
  /** Datum der jüngsten Bestleistung (für die Sortierung) */
  latest: string
}

/** Bestleistungen pro Übung aus allen abgeschlossenen Einheiten (nur Arbeitssätze) */
export function allRecords(sessions: Session[]): ExerciseRecords[] {
  const done = sessions.filter((s) => s.finished).sort((a, b) => a.date.localeCompare(b.date) || (a.id ?? 0) - (b.id ?? 0))
  const map = new Map<string, ExerciseRecords>()
  for (const s of done) {
    for (const e of s.entries) {
      for (const set of doneSets(e.sets)) {
        if (set.reps <= 0) continue
        const r = map.get(e.pid) ?? { pid: e.pid, name: e.name, latest: s.date }
        r.name = e.name
        if (set.weight > 0 && (!r.weight || set.weight > r.weight.kg)) { r.weight = { kg: set.weight, reps: set.reps, date: s.date }; r.latest = s.date }
        if (set.weight > 0) {
          const ev = epley(set.weight, set.reps)
          if (!r.e1rm || ev > r.e1rm.kg + E1RM_MIN) { r.e1rm = { kg: ev, date: s.date }; r.latest = s.date }
        }
        if (!r.reps || set.reps > r.reps.reps || (set.reps === r.reps.reps && set.weight > r.reps.kg)) {
          if (!r.reps || set.reps > r.reps.reps) r.latest = s.date
          r.reps = { reps: set.reps, kg: set.weight, date: s.date }
        }
        map.set(e.pid, r)
      }
    }
  }
  return [...map.values()].sort((a, b) => b.latest.localeCompare(a.latest) || a.name.localeCompare(b.name))
}
