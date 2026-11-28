import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db, type Settings } from '../data/db'
import { DEFAULT_WEEK, kindGetter, type DayKind, type ScheduleCtx } from '../logic/schedule'
import type { Session } from '../logic/types'

export interface ScheduleState {
  settings: Settings
  sctx: ScheduleCtx
  getKind: (date: string) => DayKind
  sessions: Session[]
}

/** Einstellungen, Wochenplan und Einheiten – live aus der Datenbank */
export function useSchedule(): ScheduleState | undefined {
  const settings = useLiveQuery(() => db.settings.get('main'))
  const rows = useLiveQuery(() => db.schedule.toArray())
  const sessions = useLiveQuery(() => db.sessions.toArray())
  return useMemo(() => {
    if (!settings || !rows || !sessions) return undefined
    const sctx: ScheduleCtx = {
      defaultWeek: settings.defaultWeek ?? DEFAULT_WEEK,
      overrides: new Map(rows.map((r) => [r.date, { kind: r.kind, twoDay: r.twoDay }])),
    }
    return { settings, sctx, getKind: kindGetter(sctx), sessions }
  }, [settings, rows, sessions])
}
