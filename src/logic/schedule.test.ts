import { describe, expect, it } from 'vitest'
import {
  DAY_KINDS, DEFAULT_WEEK, WEEK_PRESETS, addDays, dayOfKind, kindGetter, kindOfDay, mondayOf, nextDueDay, twoDayOn, weekDates,
  type DayOverride, type ScheduleCtx,
} from './schedule'

const ctx = (o: [string, DayOverride][] = []): ScheduleCtx => ({ defaultWeek: DEFAULT_WEEK, overrides: new Map(o) })
// 2026-01-05 ist ein Montag
const MON = '2026-01-05'

describe('Wochenplan', () => {
  it('Standardwoche: Mo Tag 1, Di Tag 2, Mi Pause, Do Tag 3, Fr–So Pause', () => {
    const k = kindGetter(ctx())
    expect(weekDates(MON).map(k)).toEqual(['tag1', 'tag2', 'rest', 'tag3', 'rest', 'rest', 'rest'])
  })
  it('Tage sind frei wählbar: Tag 1/2/3 oder Pause, pro Woche einzeln', () => {
    expect(DAY_KINDS.map((d) => d.id)).toEqual(['tag1', 'tag2', 'tag3', 'rest'])
    const k = kindGetter(ctx([[addDays(MON, 2), { kind: 'tag3' }], [addDays(MON, 7), { kind: 'rest' }]]))
    expect(k(addDays(MON, 2))).toBe('tag3')
    expect(k(addDays(MON, 7))).toBe('rest') // Montag der Folgewoche geändert
    expect(k(addDays(MON, 14))).toBe('tag1') // übernächste Woche: wieder Standard
    expect(k(MON)).toBe('tag1')
  })
  it('Kind ↔ Tag', () => {
    expect(dayOfKind('tag2')).toBe('2')
    expect(dayOfKind('rest')).toBeNull()
    expect(kindOfDay('3')).toBe('tag3')
  })
  it('Montag und Wochentage über Monatsgrenzen', () => {
    expect(mondayOf('2026-01-11')).toBe(MON)
    expect(mondayOf(MON)).toBe(MON)
    expect(weekDates('2026-03-01')[0]).toBe('2026-02-23')
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
  })
})

describe('Vorlage 2-Tage-Woche', () => {
  const p = WEEK_PRESETS.find((x) => x.id === 'twoDay')!
  it('Mo Tag 1, Do Tag 3, sonst Pause', () => {
    expect(p.week).toEqual(['tag1', 'rest', 'rest', 'tag3', 'rest', 'rest', 'rest'])
    expect(p.twoDay).toBe(true)
  })
  it('Zusatzübungen gelten nur an Trainingstagen der Woche', () => {
    const c = ctx([[MON, { kind: 'tag1', twoDay: true }], [addDays(MON, 1), { kind: 'rest', twoDay: true }], [addDays(MON, 3), { kind: 'tag2', twoDay: true }]])
    expect(twoDayOn(c, MON)).toBe(true)
    expect(twoDayOn(c, addDays(MON, 1))).toBe(false)
    expect(twoDayOn(c, addDays(MON, 3))).toBe(false)
    expect(twoDayOn(ctx(), MON)).toBe(false)
  })
})

describe('Heute trainieren', () => {
  const s = (day: '1' | '2' | '3', date: string, id: number) => ({ day, date, id })
  it('startet mit Tag 1', () => expect(nextDueDay([])).toBe('1'))
  it('Reihenfolge 1 → 2 → 3 → 1', () => {
    expect(nextDueDay([s('1', '2026-01-05', 1)])).toBe('2')
    expect(nextDueDay([s('1', '2026-01-05', 1), s('2', '2026-01-06', 2)])).toBe('3')
    expect(nextDueDay([s('3', '2026-01-08', 3)])).toBe('1')
  })
  it('zählt nach Datum und Id, nicht nach Reihenfolge der Liste', () => {
    expect(nextDueDay([s('2', '2026-01-06', 2), s('1', '2026-01-05', 1)])).toBe('3')
    expect(nextDueDay([s('1', '2026-01-05', 5), s('3', '2026-01-05', 6)])).toBe('1')
  })
})
