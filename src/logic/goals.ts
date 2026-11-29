import { addDays, isTrainKind, kindOn, mondayOf, weekDates, type ScheduleCtx } from './schedule'

export interface WeekGoal {
  /** geplante Einheiten laut Wochenplan */
  target: number
  /** abgeschlossene Einheiten */
  done: number
  met: boolean
}

type Fin = { date: string; finished: boolean }

/** Wochenziel einer Woche (ab Montag `monday`): Anzahl geplanter Gym-Tage im Wochenplan */
export function weekGoal(ctx: ScheduleCtx, sessions: Fin[], monday: string): WeekGoal {
  const dates = weekDates(monday)
  const target = dates.filter((d) => isTrainKind(kindOn(ctx, d))).length
  const done = sessions.filter((s) => s.finished && dates.includes(s.date)).length
  return { target, done, met: target > 0 && done >= target }
}

/**
 * Streak = Wochen in Folge mit erfülltem Wochenziel. Die laufende Woche zählt mit, sobald sie erfüllt ist,
 * bricht die Serie aber nicht, solange sie noch läuft. Wochen ohne geplante Einheit werden übersprungen.
 * Gezählt wird höchstens bis zur Woche der ersten Einheit.
 */
export function streak(ctx: ScheduleCtx, sessions: Fin[], today: string): number {
  const fin = sessions.filter((s) => s.finished)
  if (!fin.length) return 0
  const firstMon = mondayOf(fin.map((s) => s.date).sort()[0])
  const curMon = mondayOf(today)
  let n = weekGoal(ctx, fin, curMon).met ? 1 : 0
  for (let m = addDays(curMon, -7); m >= firstMon; m = addDays(m, -7)) {
    const g = weekGoal(ctx, fin, m)
    if (g.target === 0) continue
    if (!g.met) break
    n++
  }
  return n
}
