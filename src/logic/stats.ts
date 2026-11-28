import { weeklyAverages, type BwEntry } from './bodyweight'
import { bestE1rm, doneSets } from './progression'
import type { ExerciseLog, Session } from './types'

export interface ExerciseStat {
  pid: string
  name: string
  sessions: number
  firstE1rm: number
  lastE1rm: number
  bestE1rm: number
  stagnant: boolean
  good: boolean
}

export interface CycleReport {
  stats: ExerciseStat[]
  bodyFirst?: number
  bodyLast?: number
  goal?: number
  maxComplaint: number
  sessionsDone: number
}

/** Fortschrittswert pro Einheit: geschätztes 1RM, bei Körpergewichtsübungen die beste Wiederholungszahl */
export function perfOf(l: ExerciseLog): number {
  const d = doneSets(l.sets)
  if (!d.length) return 0
  const e = bestE1rm(d)
  return e > 0 ? e : Math.max(...d.map((s) => s.reps))
}

/** Stagnation: 3+ reguläre Einheiten, in denen der Bestwert nicht über dem früheren Maximum liegt. */
export function isStagnant(perf: number[], window = 3): boolean {
  if (perf.length < window + 1) return false
  const before = Math.max(...perf.slice(0, perf.length - window))
  return perf.slice(-window).every((p) => p <= before + 1e-9)
}

export function analyzeCycle(sessions: Session[], bodyweights: BwEntry[], goal?: number): CycleReport {
  const done = sessions.filter((s) => s.finished).sort((a, b) => a.date.localeCompare(b.date) || (a.id ?? 0) - (b.id ?? 0))
  const byPid = new Map<string, { name: string; logs: ExerciseLog[] }>()
  for (const s of done) {
    for (const e of s.entries) {
      if (e.reduced || !doneSets(e.sets).length) continue
      const cur = byPid.get(e.pid) ?? { name: e.name, logs: [] }
      cur.logs.push(e)
      byPid.set(e.pid, cur)
    }
  }
  const stats: ExerciseStat[] = [...byPid.entries()].map(([pid, { name, logs }]) => {
    const perf = logs.map(perfOf)
    const stagnant = isStagnant(perf)
    return {
      pid, name, sessions: logs.length, firstE1rm: perf[0], lastE1rm: perf[perf.length - 1], bestE1rm: Math.max(...perf),
      stagnant, good: !stagnant && logs.length >= 2 && perf[perf.length - 1] > perf[0],
    }
  })
  const avgs = weeklyAverages(bodyweights)
  return {
    stats,
    bodyFirst: avgs[0]?.avg,
    bodyLast: avgs[avgs.length - 1]?.avg,
    goal,
    maxComplaint: done.reduce((m, s) => Math.max(m, s.complaints.level), 0),
    sessionsDone: done.length,
  }
}
