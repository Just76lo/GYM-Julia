import type { DayId, Plan, PlanExercise, WarmupItem } from '../logic/types'

const ex = (e: PlanExercise): PlanExercise => e

/** Aufwärmen vor jeder Einheit (Checkliste) */
export const defaultWarmup: WarmupItem[] = [
  { id: 'w1', text: '5 min Cardio (Rad, Crosstrainer oder Rudern)' },
  { id: 'w2', text: 'Hüftmobilisation (z. B. Hüfte 90/90)' },
  { id: 'w3', text: 'Glute Bridges – 2 × 15' },
  { id: 'w4', text: 'Monster Walks mit Band – 2 × 10' },
  { id: 'w5', text: '2 Aufwärmsätze der ersten Übung' },
]

/** Tag 1 – Beine & Po Kraft */
export const day1: PlanExercise[] = [
  ex({ pid: 'd1-hipthrust', exId: 'Barbell_Hip_Thrust', name: 'Hip Thrust (Langhantel)', sets: 4, repMin: 6, repMax: 8, rpe: 8, rest: 120, inc: 5, kraft: { repMin: 4, repMax: 6 } }),
  ex({ pid: 'd1-squat', exId: 'Barbell_Full_Squat', name: 'Kniebeuge', sets: 4, repMin: 5, repMax: 6, rpe: 8, rest: 150, inc: 2.5, kraft: { repMin: 4, repMax: 6 } }),
  ex({ pid: 'd1-rdl', exId: 'Romanian_Deadlift', name: 'Rumänisches Kreuzheben', sets: 3, repMin: 8, repMax: 8, rpe: 8, rest: 120, inc: 2.5 }),
  ex({ pid: 'd1-bss', exId: 'bulgarian-split-squat', name: 'Bulgarian Split Squat', sets: 3, repMin: 8, repMax: 8, rpe: 8, rest: 90, inc: 1, perSide: true, note: 'Kurzhanteln – Gewicht pro Hand' }),
  ex({ pid: 'd1-abductor', exId: 'Thigh_Abductor', name: 'Abduktorenmaschine', sets: 3, repMin: 12, repMax: 15, rpe: 9, rest: 60, inc: 2.5 }),
  ex({ pid: 'd1-kneeraise', exId: 'Hanging_Leg_Raise', name: 'Hängendes Knieheben', sets: 3, repMin: 10, repMax: 10, rest: 60, inc: 0, note: 'Körpergewicht – Gewicht 0 lassen' }),
]

/** Tag 2 – Oberkörper */
export const day2: PlanExercise[] = [
  ex({ pid: 'd2-bench', exId: 'Barbell_Bench_Press_-_Medium_Grip', name: 'Bankdrücken', sets: 4, repMin: 6, repMax: 8, rpe: 8, rest: 120, inc: 2.5, kraft: { repMin: 4, repMax: 6 } }),
  ex({ pid: 'd2-lat', exId: 'Wide-Grip_Lat_Pulldown', name: 'Latzug', sets: 4, repMin: 8, repMax: 10, rpe: 8, rest: 90, inc: 2.5 }),
  ex({ pid: 'd2-row', exId: 'Seated_Cable_Rows', name: 'Kabelrudern', sets: 3, repMin: 10, repMax: 10, rpe: 8, rest: 90, inc: 2.5 }),
  ex({ pid: 'd2-ohp', exId: 'Dumbbell_Shoulder_Press', name: 'KH-Schulterdrücken', sets: 3, repMin: 8, repMax: 10, rpe: 8, rest: 90, inc: 1, note: 'Gewicht pro Hand' }),
  ex({ pid: 'd2-incline', exId: 'Incline_Dumbbell_Press', name: 'KH-Schrägbankdrücken', sets: 3, repMin: 10, repMax: 10, rpe: 8, rest: 90, inc: 1, note: 'Gewicht pro Hand' }),
  ex({ pid: 'd2-facepull', exId: 'Face_Pull', name: 'Face Pulls', sets: 3, repMin: 15, repMax: 15, rest: 60, inc: 2.5 }),
  ex({ pid: 'd2-kickback', exId: 'One-Legged_Cable_Kickback', name: 'Kabel-Kickbacks', sets: 2, repMin: 12, repMax: 15, rpe: 8, rest: 60, inc: 2.5, perSide: true }),
]

/** Tag 3 – Po-Fokus + Oberkörper */
export const day3: PlanExercise[] = [
  ex({ pid: 'd3-hipthrust', exId: 'Barbell_Hip_Thrust', name: 'Hip Thrust', sets: 3, repMin: 10, repMax: 12, rpe: 8, rest: 90, inc: 5 }),
  ex({ pid: 'd3-legpress', exId: 'Leg_Press', name: 'Beinpresse (Füße hoch/breit)', sets: 3, repMin: 10, repMax: 12, rpe: 8, rest: 120, inc: 5, note: 'Füße hoch und breit auf die Platte' }),
  ex({ pid: 'd3-legcurl', exId: 'Lying_Leg_Curls', name: 'Beinbeuger', sets: 3, repMin: 10, repMax: 12, rpe: 8, rest: 60, inc: 2.5 }),
  ex({ pid: 'd3-lunge', exId: 'Dumbbell_Lunges', name: 'Ausfallschritte gehend', sets: 3, repMin: 10, repMax: 10, rpe: 8, rest: 90, inc: 1, perSide: true, note: 'Kurzhanteln – Gewicht pro Hand' }),
  ex({ pid: 'd3-dbrow', exId: 'One-Arm_Dumbbell_Row', name: 'KH-Rudern einarmig', sets: 3, repMin: 10, repMax: 10, rpe: 8, rest: 90, inc: 1, perSide: true }),
  ex({ pid: 'd3-chestpress', exId: 'Leverage_Chest_Press', name: 'Brustpresse', sets: 3, repMin: 10, repMax: 10, rpe: 8, rest: 90, inc: 2.5 }),
  ex({ pid: 'd3-kickback', exId: 'One-Legged_Cable_Kickback', name: 'Kabel-Kickbacks', sets: 3, repMin: 12, repMax: 15, rpe: 9, rest: 60, inc: 2.5, perSide: true }),
  ex({ pid: 'd3-cablecrunch', exId: 'Cable_Crunch', name: 'Kabel-Crunch', sets: 3, repMin: 12, repMax: 12, rpe: 8, rest: 60, inc: 2.5 }),
]

/**
 * Zusatzübungen der „2-Tage-Woche“: Sie nutzen die Übung (pid) und damit den Verlauf
 * der Tag-2-Übungen, haben aber eigene Sätze und Wiederholungen.
 */
export const TWO_DAY_EXTRAS: Partial<Record<DayId, PlanExercise[]>> = {
  '1': [
    ex({ pid: 'd2-bench', exId: 'Barbell_Bench_Press_-_Medium_Grip', name: 'Bankdrücken', sets: 3, repMin: 6, repMax: 8, rpe: 8, rest: 120, inc: 2.5, kraft: { repMin: 4, repMax: 6 } }),
    ex({ pid: 'd2-lat', exId: 'Wide-Grip_Lat_Pulldown', name: 'Latzug', sets: 3, repMin: 8, repMax: 10, rpe: 8, rest: 90, inc: 2.5 }),
  ],
  '3': [
    ex({ pid: 'd2-row', exId: 'Seated_Cable_Rows', name: 'Kabelrudern', sets: 3, repMin: 10, repMax: 10, rpe: 8, rest: 90, inc: 2.5 }),
    ex({ pid: 'd2-ohp', exId: 'Dumbbell_Shoulder_Press', name: 'KH-Schulterdrücken', sets: 3, repMin: 8, repMax: 10, rpe: 8, rest: 90, inc: 1, note: 'Gewicht pro Hand' }),
  ],
}

export const extrasFor = (day: DayId, twoDay: boolean): PlanExercise[] => (twoDay ? TWO_DAY_EXTRAS[day] ?? [] : [])

export const DAY_TITLES: Record<DayId, string> = {
  '1': 'Beine & Po Kraft',
  '2': 'Oberkörper',
  '3': 'Po-Fokus + Oberkörper',
}

export function makeDefaultPlan(): Plan {
  return {
    lineage: 'julia',
    name: 'Beine, Po & Kraft (Standard)',
    version: 1,
    createdAt: new Date().toISOString(),
    days: { '1': structuredClone(day1), '2': structuredClone(day2), '3': structuredClone(day3) },
    warmup: structuredClone(defaultWarmup),
  }
}
