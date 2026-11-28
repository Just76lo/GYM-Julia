import { describe, expect, it } from 'vitest'
import { day1, day2, day3, makeDefaultPlan, TWO_DAY_EXTRAS } from '../data/plan'
import { ALTERNATIVES, applyAlternative, alternativesFor, basePid, restoreOriginal } from '../data/alternatives'
import { baseLibrary } from '../data/library'
import { weeklyAverages } from './bodyweight'
import { BLOCKS, blockForWeek, weekOfCycle } from './periodization'
import { bestE1rm, describeSets, epley, suggestNext, weightFromE1rm } from './progression'
import { buildSession, prescribeOne } from './session'
import { analyzeCycle, isStagnant } from './stats'
import { buildSummary } from './summary'
import type { ExerciseLog, PlanExercise, Session, SetLog } from './types'
import { emptyComplaints } from './types'

const sets = (reps: number[], weight: number, rir: number): SetLog[] => reps.map((r) => ({ weight, reps: r, rir, done: true }))
const log = (pid: string, s: SetLog[], block: ExerciseLog['block'] = 'basis', reduced = false): ExerciseLog => ({
  pid, exId: 'x', name: pid, repMin: 6, repMax: 8, targetReps: 6, targetWeight: 0, reduced, block, sets: s,
})
const squat = day1.find((e) => e.pid === 'd1-squat')!

describe('Double Progression mit RIR', () => {
  const rule = { repMin: 6, repMax: 8, inc: 5 }
  it('ohne Daten: Startgewicht selbst wählen', () => {
    expect(suggestNext(rule, undefined, 2).action).toBe('start')
  })
  it('Obergrenze + RIR >= Ziel → +Inkrement, Wdh auf Untergrenze', () => {
    const s = suggestNext(rule, sets([8, 8, 8, 8], 60, 2), 2)
    expect(s).toMatchObject({ weight: 65, reps: 6, action: 'increase' })
  })
  it('Obergrenze + RIR >= Ziel+2 → doppeltes Inkrement', () => {
    expect(suggestNext(rule, sets([8, 8, 8, 8], 60, 4), 2)).toMatchObject({ weight: 70, action: 'double' })
  })
  it('noch nicht überall an der Obergrenze → gleiches Gewicht, +1 Wdh', () => {
    expect(suggestNext(rule, sets([8, 7, 7], 60, 2), 2)).toMatchObject({ weight: 60, reps: 8, action: 'repsUp' })
  })
  it('unter der Untergrenze → −5 %', () => {
    const s = suggestNext(rule, sets([5, 5, 4], 60, 0), 2)
    expect(s.action).toBe('decrease')
    expect(s.weight).toBe(55)
  })
  it('Körpergewichtsübung (Gewicht 0, Inkrement 0) wird nie „abgezogen“', () => {
    const s = suggestNext({ repMin: 10, repMax: 10, inc: 0 }, sets([8, 8, 7], 0, 0), 2)
    expect(s.weight).toBe(0)
    expect(s.action).not.toBe('decrease')
    expect(suggestNext({ repMin: 10, repMax: 10, inc: 0 }, sets([10, 10, 10], 0, 2), 2).action).toBe('hold')
  })
  it('Epley und Gewicht aus 1RM sind konsistent', () => {
    const e = epley(60, 8)
    expect(weightFromE1rm(e, 8, 0, 0.5)).toBeCloseTo(60, 0)
    expect(bestE1rm(sets([8], 60, 2))).toBeCloseTo(e)
  })
  it('describeSets: Körpergewicht statt „0 kg“', () => {
    expect(describeSets(sets([10, 10, 10], 0, 2))).toContain('Körpergewicht')
    expect(describeSets(sets([8, 8], 60, 2))).toBe('2x8 @ 60 kg · RIR 2')
  })
})

describe('12-Wochen-Periodisierung', () => {
  it('Blöcke: Basis 1–4, Kraft 5–8, Kraft II 9–11, Deload 12', () => {
    expect(BLOCKS.map((b) => b.id)).toEqual(['basis', 'kraft', 'kraft2', 'deload'])
    expect([1, 4, 5, 8, 9, 11, 12].map((w) => blockForWeek(w).id)).toEqual(['basis', 'basis', 'kraft', 'kraft', 'kraft2', 'kraft2', 'deload'])
    expect(blockForWeek(99).id).toBe('deload')
    expect(blockForWeek(0).id).toBe('basis')
  })
  it('Ziel-RIR: Basis 2–3, Kraft 1–2, Deload 4', () => {
    expect(BLOCKS.map((b) => b.rirText)).toEqual(['2–3', '1–2', '1–2', '4'])
  })
  it('Zykluswoche aus einstellbarem Startdatum', () => {
    expect(weekOfCycle('2026-01-05', '2026-01-05')).toBe(1)
    expect(weekOfCycle('2026-01-05', '2026-01-11')).toBe(1)
    expect(weekOfCycle('2026-01-05', '2026-01-12')).toBe(2)
    expect(weekOfCycle('2026-01-05', '2026-03-23')).toBe(12)
    expect(weekOfCycle('2026-01-05', '2026-03-30')).toBe(13)
    expect(weekOfCycle('2026-01-05', '2026-01-04')).toBe(0)
  })
  it('Kraft-Blöcke: Hip Thrust, Kniebeuge, Bankdrücken mit 4–6 Wdh', () => {
    for (const pid of ['d1-hipthrust', 'd1-squat', 'd2-bench']) {
      const ex = [...day1, ...day2].find((e) => e.pid === pid)!
      for (const block of ['kraft', 'kraft2'] as const) {
        const p = prescribeOne(ex, { block, history: {} })
        expect([p.repMin, p.repMax]).toEqual([4, 6])
      }
      const basis = prescribeOne(ex, { block: 'basis', history: {} })
      expect(basis.repMax).toBeGreaterThanOrEqual(6)
    }
    // andere Übungen bleiben unverändert
    const rdl = prescribeOne(day1.find((e) => e.pid === 'd1-rdl')!, { block: 'kraft', history: {} })
    expect([rdl.repMin, rdl.repMax]).toEqual([8, 8])
    // Tag-3-Hip-Thrust hat keine Kraft-Überschreibung
    const t3 = prescribeOne(day3.find((e) => e.pid === 'd3-hipthrust')!, { block: 'kraft', history: {} })
    expect([t3.repMin, t3.repMax]).toEqual([10, 12])
  })
  it('Deload: Sätze halbiert, Gewicht −10 %, Ziel-RIR 4', () => {
    const hist = { 'd1-squat': [log('d1-squat', sets([6, 6, 6, 6], 100, 1), 'kraft2')] }
    const p = prescribeOne(squat, { block: 'deload', history: hist })
    expect(p.sets).toBe(2)
    expect(p.weight).toBe(90)
    expect(p.targetRir).toBe(4)
    expect(p.reduced).toBe(true)
    // 3 Sätze → aufgerundet 2
    const rdl = prescribeOne(day1.find((e) => e.pid === 'd1-rdl')!, { block: 'deload', history: {} })
    expect(rdl.sets).toBe(2)
  })
  it('Blockwechsel rechnet das Gewicht aus dem 1RM neu', () => {
    const hist = { 'd1-squat': [log('d1-squat', sets([6, 6, 6, 6], 80, 2), 'basis')] }
    const p = prescribeOne(squat, { block: 'kraft', history: hist })
    expect(p.reason).toContain('Neuer Block')
    expect(p.weight).toBeGreaterThanOrEqual(80)
  })
  it('Die Einheit nach einer Deload-Woche basiert auf der letzten regulären Einheit', () => {
    const hist = {
      'd1-squat': [
        log('d1-squat', sets([6, 6, 6, 6], 100, 1), 'kraft2'),
        log('d1-squat', sets([6, 6], 90, 4), 'deload', true),
      ],
    }
    const p = prescribeOne(squat, { block: 'basis', history: hist })
    expect(p.weight).toBeGreaterThanOrEqual(100 - 5)
  })
})

describe('Trainingsplan', () => {
  it('hat die vorgegebenen Übungen je Tag', () => {
    expect(day1.map((e) => e.name)).toEqual([
      'Hip Thrust (Langhantel)', 'Kniebeuge', 'Rumänisches Kreuzheben', 'Bulgarian Split Squat', 'Abduktorenmaschine', 'Hängendes Knieheben',
    ])
    expect(day2.map((e) => e.name)).toEqual([
      'Bankdrücken', 'Latzug', 'Kabelrudern', 'KH-Schulterdrücken', 'KH-Schrägbankdrücken', 'Face Pulls', 'Kabel-Kickbacks',
    ])
    expect(day3.map((e) => e.name)).toEqual([
      'Hip Thrust', 'Beinpresse (Füße hoch/breit)', 'Beinbeuger', 'Ausfallschritte gehend', 'KH-Rudern einarmig', 'Brustpresse', 'Kabel-Kickbacks', 'Kabel-Crunch',
    ])
  })
  it('Sätze, Wiederholungen, RPE, Pause und Gewichtssprung stimmen', () => {
    const f = (list: PlanExercise[], pid: string) => {
      const e = list.find((x) => x.pid === pid)!
      return [e.sets, e.repMin, e.repMax, e.rpe, e.rest, e.inc]
    }
    expect(f(day1, 'd1-hipthrust')).toEqual([4, 6, 8, 8, 120, 5])
    expect(f(day1, 'd1-squat')).toEqual([4, 5, 6, 8, 150, 2.5])
    expect(f(day1, 'd1-rdl')).toEqual([3, 8, 8, 8, 120, 2.5])
    expect(f(day1, 'd1-bss')).toEqual([3, 8, 8, 8, 90, 1])
    expect(f(day1, 'd1-abductor')).toEqual([3, 12, 15, 9, 60, 2.5])
    expect(f(day1, 'd1-kneeraise')).toEqual([3, 10, 10, undefined, 60, 0])
    expect(f(day2, 'd2-bench')).toEqual([4, 6, 8, 8, 120, 2.5])
    expect(f(day2, 'd2-lat')).toEqual([4, 8, 10, 8, 90, 2.5])
    expect(f(day2, 'd2-row')).toEqual([3, 10, 10, 8, 90, 2.5])
    expect(f(day2, 'd2-ohp')).toEqual([3, 8, 10, 8, 90, 1])
    expect(f(day2, 'd2-incline')).toEqual([3, 10, 10, 8, 90, 1])
    expect(f(day2, 'd2-facepull')[0]).toBe(3)
    expect(f(day2, 'd2-kickback').slice(0, 4)).toEqual([2, 12, 15, 8])
    expect(f(day3, 'd3-hipthrust')).toEqual([3, 10, 12, 8, 90, 5])
    expect(f(day3, 'd3-legpress')).toEqual([3, 10, 12, 8, 120, 5])
    expect(f(day3, 'd3-legcurl')).toEqual([3, 10, 12, 8, 60, 2.5])
    expect(f(day3, 'd3-lunge')).toEqual([3, 10, 10, 8, 90, 1])
    expect(f(day3, 'd3-chestpress')).toEqual([3, 10, 10, 8, 90, 2.5])
    expect(f(day3, 'd3-kickback').slice(0, 4)).toEqual([3, 12, 15, 9])
  })
  it('Pids sind pro Tag eindeutig, alle Übungen haben Bibliothekseintrag', () => {
    const all = [...day1, ...day2, ...day3]
    for (const d of [day1, day2, day3]) expect(new Set(d.map((e) => e.pid)).size).toBe(d.length)
    const ids = new Set(baseLibrary().map((l) => l.id))
    for (const e of all) expect(ids.has(e.exId), e.exId).toBe(true)
  })
  it('enthält nichts Fußball-Spezifisches', () => {
    const text = JSON.stringify(makeDefaultPlan()).toLowerCase()
    for (const w of ['fußball', 'nordic', 'copenhagen', 'spiel', 'trap', 'sprint', 'cmj', 'saison', 'winter']) expect(text).not.toContain(w)
  })
  it('Aufwärm-Checkliste', () => {
    const w = makeDefaultPlan().warmup.map((x) => x.text).join(' | ')
    for (const part of ['5 min Cardio', 'Hüftmobilisation', 'Glute Bridges', 'Monster Walks', '2 Aufwärmsätze']) expect(w).toContain(part)
  })
})

describe('Ausweichübungen', () => {
  const all = [...day1, ...day2, ...day3]
  it('jede Planübung hat mindestens eine Ausweichübung, die in der Bibliothek existiert', () => {
    const ids = new Set(baseLibrary().map((l) => l.id))
    for (const e of all) {
      const alts = alternativesFor(e)
      expect(alts.length, e.name).toBeGreaterThan(0)
      for (const a of alts) {
        expect(ids.has(a.exId), `${e.name} → ${a.exId}`).toBe(true)
        expect(a.exId).not.toBe(e.exId)
      }
    }
    for (const [k, list] of Object.entries(ALTERNATIVES)) { expect(ids.has(k)).toBe(true); expect(list.length).toBeGreaterThan(0) }
  })
  it('hinterlegt die in der Aufgabe genannten Ausweichübungen', () => {
    const first = (pid: string) => alternativesFor(all.find((e) => e.pid === pid)!).map((a) => a.name.toLowerCase()).join(' | ')
    expect(first('d1-hipthrust')).toContain('glute-bridge-maschine')
    expect(first('d1-squat')).toMatch(/multipresse|hackenschmidt/)
    expect(first('d1-rdl')).toContain('kurzhanteln')
    expect(first('d1-bss')).toContain('ausfallschritte')
    expect(first('d1-abductor')).toContain('kabel')
    expect(first('d1-kneeraise')).toContain('crunches')
    expect(first('d2-bench')).toContain('brustpresse')
    expect(first('d2-lat')).toContain('unterstützte klimmzüge')
    expect(first('d2-row')).toContain('rudern')
    expect(first('d2-ohp')).toContain('schulterpresse')
    expect(first('d2-incline')).toContain('butterfly')
    expect(first('d2-facepull')).toContain('reverse butterfly')
    expect(first('d2-kickback')).toContain('kickback-maschine')
    expect(first('d3-legpress')).toContain('hackenschmidt')
    expect(first('d3-legcurl')).toContain('nordics')
    expect(first('d3-lunge')).toContain('step-ups')
    expect(first('d3-dbrow')).toContain('maschinenrudern')
    expect(first('d3-chestpress')).toContain('liegestütz')
    expect(first('d3-cablecrunch')).toContain('ab-wheel')
  })
  it('Tausch übernimmt Sätze und Wiederholungen, trennt den Verlauf und lässt sich zurücknehmen', () => {
    const base = day1.find((e) => e.pid === 'd1-hipthrust')!
    const alt = alternativesFor(base)[0]
    const swapped = applyAlternative(base, alt)
    expect(swapped.sets).toBe(base.sets)
    expect([swapped.repMin, swapped.repMax]).toEqual([base.repMin, base.repMax])
    expect(swapped.rest).toBe(base.rest)
    expect(swapped.pid).toBe(`d1-hipthrust@${alt.exId}`)
    expect(basePid(swapped.pid)).toBe('d1-hipthrust')
    expect(swapped.exId).toBe(alt.exId)
    // erneuter Tausch geht immer vom Original aus
    const again = applyAlternative(swapped, alternativesFor(swapped)[1])
    expect(again.orig?.exId).toBe(base.exId)
    expect(restoreOriginal(again)).toEqual(base)
    // getrennter Verlauf: Original-Verlauf wird nicht für die Alternative genutzt
    const hist = { 'd1-hipthrust': [log('d1-hipthrust', sets([8, 8, 8, 8], 80, 2))] }
    expect(prescribeOne(swapped, { block: 'basis', history: hist }).weight).toBe(0)
    expect(prescribeOne(base, { block: 'basis', history: hist }).weight).toBe(85)
  })
})

describe('2-Tage-Woche', () => {
  it('Tag 1 bekommt Bankdrücken 3x6-8 und Latzug 3x8-10', () => {
    const p = buildSession(makeDefaultPlan(), '1', true, { block: 'basis', history: {} })
    expect(p).toHaveLength(day1.length + 2)
    const b = p.find((x) => x.pid === 'd2-bench')!
    const l = p.find((x) => x.pid === 'd2-lat')!
    expect([b.sets, b.repMin, b.repMax, b.extra]).toEqual([3, 6, 8, true])
    expect([l.sets, l.repMin, l.repMax, l.extra]).toEqual([3, 8, 10, true])
  })
  it('Tag 3 bekommt Kabelrudern 3x10 und KH-Schulterdrücken 3x8-10', () => {
    const p = buildSession(makeDefaultPlan(), '3', true, { block: 'basis', history: {} })
    const r = p.find((x) => x.pid === 'd2-row')!
    const o = p.find((x) => x.pid === 'd2-ohp')!
    expect([r.sets, r.repMin, r.repMax]).toEqual([3, 10, 10])
    expect([o.sets, o.repMin, o.repMax]).toEqual([3, 8, 10])
    expect(p).toHaveLength(day3.length + 2)
  })
  it('ohne 2-Tage-Woche gibt es keine Zusatzübungen; Tag 2 hat keine', () => {
    expect(buildSession(makeDefaultPlan(), '1', false, { block: 'basis', history: {} })).toHaveLength(day1.length)
    expect(buildSession(makeDefaultPlan(), '2', true, { block: 'basis', history: {} })).toHaveLength(day2.length)
    expect(Object.keys(TWO_DAY_EXTRAS).sort()).toEqual(['1', '3'])
  })
  it('Zusatzübungen nutzen den Verlauf der Tag-2-Übungen', () => {
    const hist = { 'd2-bench': [log('d2-bench', sets([8, 8, 8, 8], 50, 2))] }
    const p = buildSession(makeDefaultPlan(), '1', true, { block: 'basis', history: hist })
    expect(p.find((x) => x.pid === 'd2-bench')!.weight).toBe(52.5)
  })
})

describe('Körpergewicht, Auswertung, Zusammenfassung', () => {
  it('Wochenschnitte', () => {
    const w = weeklyAverages([{ date: '2026-01-05', kg: 56 }, { date: '2026-01-07', kg: 57 }, { date: '2026-01-13', kg: 58 }])
    expect(w.map((x) => x.avg)).toEqual([56.5, 58])
  })
  it('Stagnation nach 3 Einheiten ohne neuen Bestwert', () => {
    expect(isStagnant([100, 100, 100, 99])).toBe(true)
    expect(isStagnant([90, 95, 100, 101])).toBe(false)
    expect(isStagnant([100, 100])).toBe(false)
  })
  const session = (id: number, date: string, w: number, extra: Partial<Session> = {}): Session => ({
    id, date, cycleId: 1, planId: 1, day: '1', week: 1, block: 'basis', warmupDone: [], notes: '', complaints: emptyComplaints(),
    entries: [log('d1-squat', sets([6, 6, 6, 6], w, 2))], prescription: [], finished: true, ...extra,
  })
  it('analyzeCycle und buildSummary ohne Fußball-Begriffe', () => {
    const ss = [session(1, '2026-01-05', 60), session(2, '2026-01-12', 62.5, { complaints: { level: 4, text: 'Knie links' }, notes: 'gut' })]
    const r = analyzeCycle(ss, [{ date: '2026-01-05', kg: 56 }], 58)
    expect(r.sessionsDone).toBe(2)
    expect(r.maxComplaint).toBe(4)
    expect(r.stats[0].lastE1rm).toBeGreaterThan(r.stats[0].firstE1rm)
    const text = buildSummary(makeDefaultPlan(), ss, [{ date: '2026-01-05', kg: 56 }], r, '2026-01-05')
    expect(text).toContain('TRAININGSZUSAMMENFASSUNG')
    expect(text).toContain('Knie links')
    expect(text).toContain('Ziel 58 kg')
    for (const w of ['Fußball', 'Spiel', 'Nordic', 'Hamstring', 'Gym A']) expect(text).not.toContain(w)
  })
  it('Körpergewicht-Ziel ist optional (kein festes 80 kg)', () => {
    const r = analyzeCycle([], [], undefined)
    expect(r.goal).toBeUndefined()
    expect(buildSummary(makeDefaultPlan(), [], [], r, '2026-01-05')).not.toContain('80')
  })
})
