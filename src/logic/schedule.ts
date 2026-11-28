import { isoDate, parseDate, weekdayIndex } from './periodization'
import type { DayId } from './types'

/** Was an einem Tag geplant ist */
export type DayKind = 'tag1' | 'tag2' | 'tag3' | 'rest'

export const DAY_KINDS: { id: DayKind; label: string; short: string }[] = [
  { id: 'tag1', label: 'Tag 1 · Beine & Po Kraft', short: 'Tag 1' },
  { id: 'tag2', label: 'Tag 2 · Oberkörper', short: 'Tag 2' },
  { id: 'tag3', label: 'Tag 3 · Po-Fokus + Oberkörper', short: 'Tag 3' },
  { id: 'rest', label: 'Pause', short: 'Pause' },
]

export const kindLabel = (k: DayKind): string => DAY_KINDS.find((d) => d.id === k)!.label
export const kindShort = (k: DayKind): string => DAY_KINDS.find((d) => d.id === k)!.short
export const isTrainKind = (k: DayKind): boolean => k !== 'rest'
export const dayOfKind = (k: DayKind): DayId | null => (k === 'rest' ? null : (k.slice(3) as DayId))
export const kindOfDay = (d: DayId): DayKind => `tag${d}` as DayKind

export type WeekTemplate = DayKind[]

/** Standardwoche (Mo–So): Mo Tag 1, Di Tag 2, Mi Pause, Do Tag 3, Fr–So Pause */
export const DEFAULT_WEEK: WeekTemplate = ['tag1', 'tag2', 'rest', 'tag3', 'rest', 'rest', 'rest']

export interface WeekPreset {
  id: string
  label: string
  description: string
  week: WeekTemplate
  /** Zusatzübungen der 2-Tage-Woche an Tag 1 und Tag 3 */
  twoDay?: boolean
}

/** Vorlagen für einzelne Wochen */
export const WEEK_PRESETS: WeekPreset[] = [
  {
    id: 'twoDay',
    label: '2-Tage-Woche',
    description: 'Mo Tag 1 + Bankdrücken und Latzug, Do Tag 3 + Kabelrudern und KH-Schulterdrücken',
    week: ['tag1', 'rest', 'rest', 'tag3', 'rest', 'rest', 'rest'],
    twoDay: true,
  },
  {
    id: 'threeDay',
    label: '3 Tage: Mo · Mi · Fr',
    description: 'Mo Tag 1, Mi Tag 2, Fr Tag 3',
    week: ['tag1', 'rest', 'tag2', 'rest', 'tag3', 'rest', 'rest'],
  },
]

/* ---------------- Datum ---------------- */

export const addDays = (date: string, n: number): string => {
  const d = parseDate(date)
  d.setDate(d.getDate() + n)
  return isoDate(d)
}
export const mondayOf = (date: string): string => addDays(date, -weekdayIndex(date))
export const weekDates = (date: string): string[] => {
  const m = mondayOf(date)
  return Array.from({ length: 7 }, (_, i) => addDays(m, i))
}

/* ---------------- Tagesplan ---------------- */

/** Einzeln eingetragener Tag (überschreibt die Standardwoche) */
export interface DayOverride {
  kind: DayKind
  twoDay?: boolean
}

export interface ScheduleCtx {
  defaultWeek: WeekTemplate
  overrides: ReadonlyMap<string, DayOverride>
}

export function kindOn(ctx: ScheduleCtx, date: string): DayKind {
  return ctx.overrides.get(date)?.kind ?? ctx.defaultWeek[weekdayIndex(date)] ?? 'rest'
}

/** Ob für diesen Tag die Zusatzübungen der 2-Tage-Woche gelten */
export function twoDayOn(ctx: ScheduleCtx, date: string): boolean {
  const o = ctx.overrides.get(date)
  return !!o?.twoDay && (o.kind === 'tag1' || o.kind === 'tag3')
}

/* ---------------- Heute trainieren ---------------- */

export const ROTATION: DayId[] = ['1', '2', '3']

/** Nächste fällige Einheit in der Reihenfolge Tag 1 → 2 → 3 → 1 … */
export function nextDueDay(finished: { day: DayId; date: string; id?: number }[]): DayId {
  const last = [...finished].sort((a, b) => a.date.localeCompare(b.date) || (a.id ?? 0) - (b.id ?? 0)).pop()
  if (!last) return ROTATION[0]
  return ROTATION[(ROTATION.indexOf(last.day) + 1) % ROTATION.length]
}

export const kindGetter = (ctx: ScheduleCtx) => (date: string): DayKind => kindOn(ctx, date)
