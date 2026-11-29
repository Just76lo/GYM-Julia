import { describe, expect, it } from 'vitest'
import { ALL_PLATES, platesFor, perSideText } from './plates'
import { WARMUP_EXERCISES, hasWarmup, warmupSets } from './warmup'
import { allRecords, detectRecords } from './records'
import { MUSCLE_GROUPS, countSets, groupWeight, intensity, muscleStatus, muscleTotals, type MuscleInfo } from './muscles'
import { streak, weekGoal } from './goals'
import { DEFAULT_FAVORITES, avgProtein, lastDays, totalFor } from './protein'
import { buildBlocks, groupLetter, isJoined, normalizeSupersets, roundSteps, setJoin } from './superset'
import { monthGrid, shiftMonth } from './calendar'
import { DEFAULT_WEEK, type ScheduleCtx, type DayOverride } from './schedule'
import { doneSets, suggestNext, volume } from './progression'
import { buildSummary } from './summary'
import { makeDefaultPlan } from '../data/plan'
import { baseLibrary } from '../data/library'
import type { ExerciseLog, Session, SetLog } from './types'
import { emptyComplaints } from './types'

const set = (weight: number, reps: number, rir = 2, done = true): SetLog => ({ weight, reps, rir, done })

describe('Scheibenrechner', () => {
  it('Standard: 60 kg bei 20-kg-Stange → 10 + 10 pro Seite', () => {
    const r = platesFor(60, 20, ALL_PLATES)
    expect(r.perSide).toEqual([20])
    expect(r.exact).toBe(true)
    expect(r.total).toBe(60)
  })
  it('zeigt „10 + 2,5“ für 45 kg', () => {
    const r = platesFor(45, 20, ALL_PLATES)
    expect(r.perSide).toEqual([10, 2.5])
    expect(perSideText(r)).toBe('10 + 2,5')
    expect(r.total).toBe(45)
  })
  it('kleinste Scheibe 1,25: 22,5 kg = 1,25 pro Seite', () => {
    expect(platesFor(22.5, 20, ALL_PLATES).perSide).toEqual([1.25])
  })
  it('nur Stange, wenn Ziel ≤ Stange', () => {
    expect(platesFor(20, 20, ALL_PLATES)).toMatchObject({ perSide: [], total: 20, exact: true })
    expect(platesFor(15, 20, ALL_PLATES)).toMatchObject({ perSide: [], total: 20, exact: false })
  })
  it('andere Stangengewichte', () => {
    expect(platesFor(40, 10, ALL_PLATES).perSide).toEqual([15])
    expect(platesFor(40, 15, ALL_PLATES).perSide).toEqual([10, 2.5])
  })
  it('nicht exakt möglich → nächstmögliches Gewicht', () => {
    // 61 kg → 20,5 pro Seite gewünscht, kleinste Stufe 1,25 → 20 (60 kg) liegt näher als 21,25 (62,5 kg)
    expect(platesFor(61, 20, ALL_PLATES)).toMatchObject({ perSide: [20], total: 60, exact: false })
    // 62 kg → 21 pro Seite gewünscht → 21,25 (62,5 kg) liegt näher als 20
    expect(platesFor(62, 20, ALL_PLATES)).toMatchObject({ perSide: [20, 1.25], total: 62.5, exact: false })
    // 21 kg → nur die Stange liegt näher als 22,5 kg
    expect(platesFor(21, 20, ALL_PLATES)).toMatchObject({ perSide: [], total: 20, exact: false })
  })
  it('mit eingeschränkten Scheiben (nur 20 und 5) → nächstmögliches Gewicht', () => {
    const r = platesFor(50, 20, [20, 5]) // 15 pro Seite → 5+5+5 oder 20 → 15 = 3×5
    expect(r.perSide).toEqual([5, 5, 5])
    expect(r.exact).toBe(true)
    const r2 = platesFor(62.5, 20, [20, 5]) // 21,25 pro Seite → nächstmöglich 20 (Gleichstand mit 25 → leichter)
    expect(r2.exact).toBe(false)
    expect(r2.perSide).toEqual([20])
    expect(platesFor(60, 20, [])).toMatchObject({ perSide: [], total: 20, exact: false })
  })
  it('verwendet möglichst wenige Scheiben', () => {
    expect(platesFor(100, 20, ALL_PLATES).perSide).toEqual([25, 15])
    expect(platesFor(140, 20, ALL_PLATES).perSide).toEqual([25, 25, 10])
  })
})

describe('Aufwärmsätze', () => {
  it('40 % x 8, 60 % x 5, 80 % x 2, auf 2,5 kg gerundet', () => {
    expect(warmupSets(100, 20)).toEqual([
      { pct: 0.4, reps: 8, weight: 40 },
      { pct: 0.6, reps: 5, weight: 60 },
      { pct: 0.8, reps: 2, weight: 80 },
    ])
    expect(warmupSets(72.5, 20).map((w) => w.weight)).toEqual([30, 42.5, 57.5])
  })
  it('mindestens Stangengewicht', () => {
    expect(warmupSets(40, 20).map((w) => w.weight)).toEqual([20, 25, 32.5])
    expect(warmupSets(30, 20).map((w) => w.weight)).toEqual([20, 20, 25])
    expect(warmupSets(50, 15).map((w) => w.weight)).toEqual([20, 30, 40])
  })
  it('keine Aufwärmsätze, wenn das Arbeitsgewicht nicht über der Stange liegt', () => {
    expect(warmupSets(0, 20)).toEqual([])
    expect(warmupSets(20, 20)).toEqual([])
  })
  it('gilt für Hip Thrust, Kniebeuge, Rumänisches Kreuzheben, Bankdrücken – pro Übung abschaltbar', () => {
    expect(WARMUP_EXERCISES.map((e) => e.label)).toEqual(['Hip Thrust', 'Kniebeuge', 'Rumänisches Kreuzheben', 'Bankdrücken'])
    const ids = new Set(baseLibrary().map((l) => l.id))
    for (const e of WARMUP_EXERCISES) expect(ids.has(e.exId)).toBe(true)
    expect(hasWarmup('Barbell_Full_Squat', [])).toBe(true)
    expect(hasWarmup('Barbell_Full_Squat', ['Barbell_Full_Squat'])).toBe(false)
    expect(hasWarmup('Leg_Press', [])).toBe(false)
  })
  it('Aufwärmsätze zählen nicht für Progression, Volumen, Rekorde und Muskeln', () => {
    const e: ExerciseLog = {
      pid: 'x', exId: 'Barbell_Full_Squat', name: 'Kniebeuge', repMin: 5, repMax: 6, targetReps: 5, targetWeight: 80, reduced: false, block: 'basis',
      sets: [set(80, 6)], warmupDone: [true, true, true],
    }
    expect(volume(e.sets)).toBe(480)
    expect(doneSets(e.sets)).toHaveLength(1)
    expect(suggestNext({ repMin: 5, repMax: 6, inc: 2.5 }, e.sets, 2).weight).toBe(82.5)
    const s: Session = { id: 1, date: '2026-01-05', cycleId: 1, planId: 1, day: '1', week: 1, block: 'basis', warmupDone: [], notes: '', complaints: emptyComplaints(), entries: [e], prescription: [], finished: true }
    expect(allRecords([s])[0].weight?.kg).toBe(80)
    const info = (id: string): MuscleInfo | undefined => (id === 'Barbell_Full_Squat' ? { primary: ['quadriceps'], secondary: ['glutes'] } : undefined)
    expect(countSets([s], info, '2026-01-05', '2026-01-11').legs).toBe(1)
  })
})

describe('Bestleistungen', () => {
  const prev = [set(60, 8), set(60, 8), set(62.5, 6)]
  it('ohne frühere Daten keine Bestleistung', () => {
    expect(detectRecords([], set(60, 8))).toEqual([])
  })
  it('Gewichtsrekord', () => {
    const h = detectRecords(prev, set(65, 5))
    expect(h.map((x) => x.kind)).toContain('weight')
    expect(h.find((x) => x.kind === 'weight')!.label).toBe('Gewichtsrekord: 65 kg')
  })
  it('Wiederholungsrekord bei gleichem Gewicht', () => {
    const h = detectRecords(prev, set(60, 9))
    expect(h.map((x) => x.kind)).toContain('reps')
    expect(h.map((x) => x.kind)).not.toContain('weight')
  })
  it('neues geschätztes 1RM (Epley) auch ohne Gewichts- oder Wdh-Rekord', () => {
    // 62,5 x 6 → 75,0 · 60 x 10 → 80,0
    const h = detectRecords(prev, set(60, 10))
    expect(h.map((x) => x.kind).sort()).toEqual(['e1rm', 'reps'])
    const only = detectRecords([set(100, 3), set(70, 8)], set(70, 9))
    expect(only.map((x) => x.kind)).toEqual(['reps'])
  })
  it('keine Bestleistung bei gleicher oder schlechterer Leistung, nicht abgehakt oder ohne Wdh', () => {
    expect(detectRecords(prev, set(60, 8))).toEqual([])
    expect(detectRecords(prev, set(55, 8))).toEqual([])
    expect(detectRecords(prev, set(70, 5, 2, false))).toEqual([])
    expect(detectRecords(prev, set(70, 0))).toEqual([])
  })
  it('Körpergewichtsübung: Wiederholungsrekord', () => {
    const h = detectRecords([set(0, 10), set(0, 10)], set(0, 12))
    expect(h).toHaveLength(1)
    expect(h[0].label).toContain('Körpergewicht')
  })
  it('Liste pro Übung mit Datum', () => {
    const mk = (id: number, date: string, sets: SetLog[]): Session => ({
      id, date, cycleId: 1, planId: 1, day: '1', week: 1, block: 'basis', warmupDone: [], notes: '', complaints: emptyComplaints(), prescription: [], finished: true,
      entries: [{ pid: 'p', exId: 'x', name: 'Bankdrücken', repMin: 6, repMax: 8, targetReps: 6, targetWeight: 0, reduced: false, block: 'basis', sets }],
    })
    const r = allRecords([mk(2, '2026-01-12', [set(62.5, 6)]), mk(1, '2026-01-05', [set(60, 8)]), { ...mk(3, '2026-01-19', [set(100, 1)]), finished: false }])
    expect(r).toHaveLength(1)
    expect(r[0].weight).toEqual({ kg: 62.5, reps: 6, date: '2026-01-12' })
    expect(r[0].reps).toMatchObject({ reps: 8, kg: 60, date: '2026-01-05' })
    expect(r[0].e1rm?.date).toBe('2026-01-05') // 60 × 8 ≈ 76 kg schlägt 62,5 × 6 ≈ 75 kg
  })
})

describe('Muskel-Übersicht', () => {
  const squat: MuscleInfo = { primary: ['quadriceps'], secondary: ['glutes', 'hamstrings', 'calves'] }
  const info = (id: string) => (id === 'sq' ? squat : id === 'row' ? { primary: ['lats'], secondary: ['biceps', 'middle back', 'traps'] } : undefined)
  const sess = (id: number, date: string, entries: [string, number][]): Session => ({
    id, date, cycleId: 1, planId: 1, day: '1', week: 1, block: 'basis', warmupDone: [], notes: '', complaints: emptyComplaints(), prescription: [], finished: true,
    entries: entries.map(([exId, n]) => ({ pid: exId, exId, name: exId, repMin: 5, repMax: 8, targetReps: 5, targetWeight: 0, reduced: false, block: 'basis', sets: Array.from({ length: n }, () => set(50, 5)) })),
  })
  const g = (id: string) => MUSCLE_GROUPS.find((x) => x.id === id)!
  it('Hauptmuskel 1 Satz, Hilfsmuskel 0,5 Satz', () => {
    expect(groupWeight(g('legs'), squat)).toBe(1)
    expect(groupWeight(g('glutes'), squat)).toBe(0.5)
    expect(groupWeight(g('chest'), squat)).toBe(0)
  })
  it('mehrere Muskeln einer Gruppe zählen nicht doppelt', () => {
    expect(groupWeight(g('back'), { primary: ['lats'], secondary: ['middle back', 'traps'] })).toBe(1)
    expect(groupWeight(g('back'), { primary: [], secondary: ['middle back', 'traps'] })).toBe(0.5)
  })
  it('zählt nur abgehakte Arbeitssätze der Woche', () => {
    const s = sess(1, '2026-01-06', [['sq', 4], ['row', 3]])
    s.entries[0].sets.push(set(50, 5, 2, false)) // nicht abgehakt
    const c = countSets([s], info, '2026-01-05', '2026-01-11')
    expect(c.legs).toBe(4)
    expect(c.glutes).toBe(2)
    expect(c.calves).toBe(2)
    expect(c.back).toBe(3)
    expect(c.biceps).toBe(1.5)
    expect(countSets([s], info, '2026-01-12', '2026-01-18').legs).toBe(0)
  })
  it('diese Woche / letzte Woche / 4-Wochen-Schnitt', () => {
    const all = [sess(1, '2026-01-06', [['sq', 4]]), sess(2, '2026-01-13', [['sq', 8]]), sess(3, '2026-01-20', [['sq', 6]])]
    const today = '2026-01-21' // Mittwoch der 3. Woche
    expect(muscleTotals(all, info, today, 'this').legs).toBe(6)
    expect(muscleTotals(all, info, today, 'last').legs).toBe(8)
    // abgeschlossene Wochen seit der ersten Einheit: 05.01. und 12.01. → (4 + 8) / 2
    expect(muscleTotals(all, info, today, 'avg').legs).toBe(6)
    expect(muscleTotals([], info, today, 'avg').legs).toBe(0)
  })
  it('„zu wenig“ erst unter dem Richtwert; Richtwerte laut Vorgabe', () => {
    for (const id of ['glutes', 'legs', 'back', 'chest', 'shoulders']) expect(g(id).range).toEqual([10, 20])
    for (const id of ['biceps', 'triceps', 'calves', 'lowback']) expect(g(id).range).toEqual([4, 10])
    expect(muscleStatus(g('glutes'), 9.5)).toBe('low')
    expect(muscleStatus(g('glutes'), 10)).toBe('ok')
    expect(muscleStatus(g('glutes'), 25)).toBe('ok')
    expect(muscleStatus(g('calves'), 3.5)).toBe('low')
    expect(muscleStatus(g('calves'), 4)).toBe('ok')
    expect(muscleStatus(g('abs'), 0)).toBe('none')
  })
  it('Intensität 0–1 für die Einfärbung', () => {
    expect(intensity(g('glutes'), 0)).toBe(0)
    expect(intensity(g('glutes'), 10)).toBe(0.5)
    expect(intensity(g('glutes'), 40)).toBe(1)
  })
  it('Planübungen haben Muskeldaten in der Bibliothek (Standardwoche ergibt sinnvolle Werte)', () => {
    const lib = new Map(baseLibrary().map((l) => [l.id, l]))
    const plan = makeDefaultPlan()
    for (const d of ['1', '2', '3'] as const) {
      for (const e of plan.days[d]) expect(lib.get(e.exId)?.primary.length, e.name).toBeGreaterThan(0)
    }
    const mk = (id: number, day: '1' | '2' | '3', date: string): Session => ({
      id, date, cycleId: 1, planId: 1, day, week: 1, block: 'basis', warmupDone: [], notes: '', complaints: emptyComplaints(), prescription: [], finished: true,
      entries: plan.days[day].map((e) => ({ pid: e.pid, exId: e.exId, name: e.name, repMin: e.repMin, repMax: e.repMax, targetReps: e.repMin, targetWeight: 0, reduced: false, block: 'basis' as const, sets: Array.from({ length: e.sets }, () => set(40, e.repMin)) })),
    })
    const week = [mk(1, '1', '2026-01-05'), mk(2, '2', '2026-01-06'), mk(3, '3', '2026-01-08')]
    const t = muscleTotals(week, (id) => lib.get(id), '2026-01-09', 'this')
    expect(t.glutes).toBeGreaterThanOrEqual(10)
    expect(t.legs).toBeGreaterThanOrEqual(10)
    expect(t.back).toBeGreaterThanOrEqual(10)
    expect(t.chest).toBeGreaterThanOrEqual(10)
  })
})

describe('Wochenziel und Streak', () => {
  const ctx = (o: [string, DayOverride][] = []): ScheduleCtx => ({ defaultWeek: DEFAULT_WEEK, overrides: new Map(o) })
  const fin = (date: string, finished = true) => ({ date, finished })
  const MON = '2026-01-05'
  it('Wochenziel = geplante Einheiten, z. B. 2 von 3', () => {
    const g = weekGoal(ctx(), [fin('2026-01-05'), fin('2026-01-06')], MON)
    expect(g).toEqual({ target: 3, done: 2, met: false })
    expect(weekGoal(ctx(), [fin('2026-01-05'), fin('2026-01-06'), fin('2026-01-08')], MON).met).toBe(true)
  })
  it('nur abgeschlossene Einheiten der Woche zählen', () => {
    expect(weekGoal(ctx(), [fin('2026-01-05', false), fin('2026-01-12')], MON).done).toBe(0)
  })
  it('2-Tage-Woche hat Ziel 2', () => {
    const c = ctx([['2026-01-05', { kind: 'tag1', twoDay: true }], ['2026-01-06', { kind: 'rest' }], ['2026-01-08', { kind: 'tag3', twoDay: true }]])
    expect(weekGoal(c, [fin('2026-01-05'), fin('2026-01-08')], MON)).toEqual({ target: 2, done: 2, met: true })
  })
  const W1 = ['2026-01-05', '2026-01-06', '2026-01-08'].map((d) => fin(d)) // Mo Di Do
  const W2 = ['2026-01-12', '2026-01-13', '2026-01-15'].map((d) => fin(d))
  const W3 = ['2026-01-19', '2026-01-20', '2026-01-22'].map((d) => fin(d))
  it('Streak: erfüllte Wochen in Folge, die laufende Woche bricht die Serie nicht', () => {
    // heute Mittwoch, 21.01.: in der laufenden Woche erst 2 von 3 → Serie aus den 2 Vorwochen
    expect(streak(ctx(), [...W1, ...W2, ...W3.slice(0, 2)], '2026-01-21')).toBe(2)
    // laufende Woche erfüllt → zählt mit
    expect(streak(ctx(), [...W1, ...W2, ...W3], '2026-01-23')).toBe(3)
  })
  it('Streak bricht bei einer verpassten Woche', () => {
    expect(streak(ctx(), [...W1, ...W3], '2026-01-26')).toBe(1)
    expect(streak(ctx(), W1, '2026-01-12')).toBe(1)
    expect(streak(ctx(), [], '2026-01-12')).toBe(0)
  })
  it('Streak: nicht erfüllte Vorwoche (nur 2 von 3) → 0', () => {
    expect(streak(ctx(), W1.slice(0, 2), '2026-01-14')).toBe(0)
  })
  it('Wochen ohne geplante Einheit werden übersprungen', () => {
    const pause: [string, DayOverride][] = ['2026-01-12', '2026-01-13', '2026-01-14', '2026-01-15', '2026-01-16', '2026-01-17', '2026-01-18'].map((d) => [d, { kind: 'rest' }])
    expect(weekGoal(ctx(pause), [], '2026-01-12')).toEqual({ target: 0, done: 0, met: false })
    expect(streak(ctx(pause), [...W1, ...W3], '2026-01-26')).toBe(2)
  })
  it('2-Tage-Woche zählt mit Ziel 2 für die Serie', () => {
    const two: [string, DayOverride][] = [['2026-01-12', { kind: 'tag1', twoDay: true }], ['2026-01-13', { kind: 'rest' }], ['2026-01-15', { kind: 'tag3', twoDay: true }]]
    expect(streak(ctx(two), [...W1, fin('2026-01-12'), fin('2026-01-15')], '2026-01-19')).toBe(2)
  })
})

describe('Protein', () => {
  const rows = [
    { date: '2026-01-05', name: 'Skyr', protein: 28 }, { date: '2026-01-05', name: 'Eier', protein: 13, kcal: 150 },
    { date: '2026-01-04', name: 'Whey', protein: 24 }, { date: '2025-12-20', name: 'alt', protein: 99 },
  ]
  it('Tagessumme', () => {
    expect(totalFor(rows, '2026-01-05')).toMatchObject({ protein: 41, kcal: 150, entries: 2 })
    expect(totalFor(rows, '2026-01-06').protein).toBe(0)
  })
  it('7-Tage-Verlauf (älteste zuerst)', () => {
    const d = lastDays(rows, '2026-01-05')
    expect(d).toHaveLength(7)
    expect(d[0].date).toBe('2025-12-30')
    expect(d[6]).toMatchObject({ date: '2026-01-05', protein: 41 })
    expect(d[5].protein).toBe(24)
  })
  it('Durchschnitt über Tage mit Einträgen', () => {
    expect(avgProtein(rows, '2026-01-05')).toEqual({ avg: 32.5, days: 2 })
    expect(avgProtein([], '2026-01-05')).toEqual({ avg: 0, days: 0 })
  })
  it('Favoriten laut Vorgabe', () => {
    const f = Object.fromEntries(DEFAULT_FAVORITES.map((x) => [x.name, x.protein]))
    expect(f).toEqual({
      'Skyr 250 g': 28, 'Magerquark 250 g': 30, '2 Eier': 13, 'Hähnchenbrust 150 g': 35, 'Whey 30 g': 24,
      'Milch 300 ml': 10, 'Haferflocken 60 g': 8, 'Hüttenkäse 200 g': 24,
    })
  })
  it('Protein-Durchschnitt in der Zusammenfassung', () => {
    const t = buildSummary(makeDefaultPlan(), [], [], null, '2026-01-05', { food: rows, goal: 105, today: '2026-01-05' })
    expect(t).toContain('PROTEIN (letzte 7 Tage)')
    expect(t).toContain('Ø 33 g pro Tag (Ziel 105 g, 2 von 7 Tagen erfasst)')
    expect(buildSummary(makeDefaultPlan(), [], [], null, '2026-01-05')).not.toContain('PROTEIN')
  })
})

describe('Supersätze', () => {
  const L = (...ids: (string | undefined)[]) => ids.map((superset, i) => ({ name: `E${i}`, superset }))
  it('Reihenfolge A1, A2, A1, A2 …', () => {
    expect(roundSteps([3, 3]).map((x) => [x.ex, x.set])).toEqual([[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]])
    expect(roundSteps([2, 2, 2]).map((x) => [x.ex, x.set])).toEqual([[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]])
  })
  it('Pausentimer erst nach der letzten Übung der Runde', () => {
    const steps = roundSteps([2, 2, 2])
    expect(steps.map((s) => s.endsRound)).toEqual([false, false, true, false, false, true])
  })
  it('unterschiedliche Satzzahlen: die Runde endet bei der letzten vorhandenen Übung', () => {
    const steps = roundSteps([3, 2])
    expect(steps.map((s) => `${s.ex}${s.set}${s.endsRound ? '!' : ''}`)).toEqual(['00', '10!', '01', '11!', '02!'])
    expect(roundSteps([])).toEqual([])
  })
  it('Blöcke aus aufeinanderfolgenden Übungen mit gleicher ID', () => {
    expect(buildBlocks(['a', 'a', undefined, 'b', 'b', 'b', 'c', undefined])).toEqual([
      { idxs: [0, 1], group: 'a' }, { idxs: [2] }, { idxs: [3, 4, 5], group: 'b' }, { idxs: [6] }, { idxs: [7] },
    ])
    expect(buildBlocks([undefined, undefined])).toEqual([{ idxs: [0] }, { idxs: [1] }])
    expect(buildBlocks([])).toEqual([])
  })
  it('Gruppieren und Lösen im Plan', () => {
    let l = setJoin(L(undefined, undefined, undefined), 0, true)
    expect(isJoined(l, 0)).toBe(true)
    expect(l[2].superset).toBeUndefined()
    l = setJoin(l, 1, true) // dritte Übung dazu → eine Gruppe aus 3
    expect(new Set(l.map((x) => x.superset)).size).toBe(1)
    expect(l.every((x) => x.superset)).toBe(true)
    l = setJoin(l, 0, false) // Verbindung zwischen 0 und 1 lösen → 0 ohne Gruppe, 1+2 bleiben Gruppe
    expect(l[0].superset).toBeUndefined()
    expect(isJoined(l, 1)).toBe(true)
    l = setJoin(l, 1, false)
    expect(l.every((x) => !x.superset)).toBe(true)
  })
  it('einzelne Übung bleibt nie in einer Gruppe; nicht zusammenhängende Gruppen werden getrennt', () => {
    const n = normalizeSupersets(L('a', undefined, 'a', 'a'))
    expect(n[0].superset).toBeUndefined()
    expect(n[2].superset).toBeTruthy()
    expect(n[2].superset).toBe(n[3].superset)
    expect(normalizeSupersets(L('a', 'a'))[0].superset).toBe('a')
  })
  it('Bestehende Pläne enthalten keine Supersätze', () => {
    const p = makeDefaultPlan()
    for (const d of ['1', '2', '3'] as const) for (const e of p.days[d]) expect(e.superset).toBeUndefined()
  })
  it('Buchstaben A, B, C', () => {
    expect([0, 1, 2].map(groupLetter)).toEqual(['A', 'B', 'C'])
  })
})

describe('Kalender', () => {
  it('Monatsraster Mo–So inklusive Nachbartagen', () => {
    const g = monthGrid(2026, 0) // Januar 2026 beginnt an einem Donnerstag
    expect(g.every((w) => w.length === 7)).toBe(true)
    expect(g[0][0].date).toBe('2025-12-29')
    expect(g[0][0].inMonth).toBe(false)
    expect(g[0][3]).toEqual({ date: '2026-01-01', inMonth: true })
    const last = g[g.length - 1]
    expect(last[6].date).toBe('2026-02-01')
    expect(g.flat().filter((d) => d.inMonth)).toHaveLength(31)
  })
  it('Monat wechseln über Jahresgrenzen', () => {
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month0: 11 })
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month0: 0 })
    expect(shiftMonth(2026, 5, 0)).toEqual({ year: 2026, month0: 5 })
  })
})
