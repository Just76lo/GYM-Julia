import type { PlanExercise } from '../logic/types'
import type { LibExercise } from './library'

export interface Alternative {
  exId: string
  name: string
  /** Wann diese Variante passt */
  why: string
  /** Abweichende Plan-Parameter (Sätze und Wiederholungen werden sonst übernommen) */
  adjust?: Partial<PlanExercise>
}

const bw: Partial<PlanExercise> = { inc: 0 }

/**
 * Hinterlegte Ausweichübungen pro Planübung (Schlüssel = Bibliotheks-ID der Planübung) –
 * für den Fall, dass ein Gerät fehlt oder belegt ist. Sätze und Wiederholungen bleiben gleich.
 */
export const ALTERNATIVES: Record<string, Alternative[]> = {
  Barbell_Hip_Thrust: [
    { exId: 'glute-bridge-machine', name: 'Glute-Bridge-Maschine', why: 'Langhantel oder Bank belegt: geführte Maschine.' },
    { exId: 'Barbell_Glute_Bridge', name: 'Glute Bridge (Langhantel)', why: 'Keine Bank frei: vom Boden aus.' },
    { exId: 'Single_Leg_Glute_Bridge', name: 'Einbeinige Glute Bridge', why: 'Kein Gewicht frei, einbeinig ist schwerer.', adjust: { inc: 2.5, perSide: true } },
  ],
  Barbell_Full_Squat: [
    { exId: 'Smith_Machine_Squat', name: 'Kniebeuge an der Multipresse', why: 'Kein freies Rack: geführte Stange.' },
    { exId: 'Hack_Squat', name: 'Hackenschmidt-Kniebeuge', why: 'Maschine, wenn die Langhantel belegt ist.' },
    { exId: 'Leg_Press', name: 'Beinpresse', why: 'Wenig Technikanspruch, gut bei müdem Rücken.', adjust: { inc: 5 } },
  ],
  Romanian_Deadlift: [
    { exId: 'Stiff-Legged_Dumbbell_Deadlift', name: 'Rumänisches Kreuzheben (Kurzhanteln)', why: 'Keine Langhantel frei.', adjust: { inc: 1 } },
    { exId: 'Smith_Machine_Stiff-Legged_Deadlift', name: 'Rumänisches Kreuzheben an der Multipresse', why: 'Geführte Stange.' },
  ],
  'bulgarian-split-squat': [
    { exId: 'Dumbbell_Lunges', name: 'Ausfallschritte (Kurzhanteln)', why: 'Keine Bank frei.' },
    { exId: 'Dumbbell_Rear_Lunge', name: 'Ausfallschritt rückwärts (KH)', why: 'Kniefreundlicher als nach vorn.' },
    { exId: 'Dumbbell_Step_Ups', name: 'Step-ups mit Kurzhanteln', why: 'Einbeinig, wenig Gleichgewichtsanspruch.' },
  ],
  Thigh_Abductor: [
    { exId: 'cable-hip-abduction', name: 'Seitliches Beinheben am Kabel', why: 'Maschine belegt: Fußschlaufe am Kabelzug.', adjust: { perSide: true } },
    { exId: 'Side_Leg_Raises', name: 'Seitliches Beinheben (Körpergewicht)', why: 'Gar kein Gerät frei.', adjust: { ...bw, perSide: true } },
  ],
  Hanging_Leg_Raise: [
    { exId: 'Crunches', name: 'Crunches', why: 'Keine Klimmzugstange frei.', adjust: bw },
    { exId: 'Flat_Bench_Lying_Leg_Raise', name: 'Beinheben liegend', why: 'Schulter- und Griffschonend.', adjust: bw },
  ],
  'Barbell_Bench_Press_-_Medium_Grip': [
    { exId: 'Leverage_Chest_Press', name: 'Brustpresse (Maschine)', why: 'Keine Bank oder Stange frei.' },
    { exId: 'Dumbbell_Bench_Press', name: 'Kurzhantel-Bankdrücken', why: 'Stange belegt: Gewicht pro Hand.', adjust: { inc: 1 } },
    { exId: 'Smith_Machine_Bench_Press', name: 'Bankdrücken an der Multipresse', why: 'Geführte Stange, ohne Spotter sicher.' },
  ],
  'Wide-Grip_Lat_Pulldown': [
    { exId: 'Band_Assisted_Pull-Up', name: 'Unterstützte Klimmzüge', why: 'Kein Kabelturm frei: Band oder Maschine hilft beim Hochziehen.', adjust: bw },
    { exId: 'Close-Grip_Front_Lat_Pulldown', name: 'Latzug eng', why: 'Breite Stange belegt.' },
    { exId: 'Straight-Arm_Pulldown', name: 'Straight-Arm-Pulldown', why: 'Isolierter Latissimus, schonend für die Arme.', adjust: { inc: 1 } },
  ],
  Seated_Cable_Rows: [
    { exId: 'One-Arm_Dumbbell_Row', name: 'Kurzhantelrudern einarmig', why: 'Ruderstation belegt.', adjust: { inc: 1, perSide: true } },
    { exId: 'Leverage_Iso_Row', name: 'Maschinenrudern', why: 'Brustgestützt, entlastet den unteren Rücken.' },
    { exId: 'Bent_Over_Two-Dumbbell_Row', name: 'Vorgebeugtes KH-Rudern', why: 'Kein Kabelzug frei.', adjust: { inc: 1 } },
  ],
  Dumbbell_Shoulder_Press: [
    { exId: 'Machine_Shoulder_Military_Press', name: 'Schulterpresse (Maschine)', why: 'Keine passenden Kurzhanteln frei.', adjust: { inc: 2.5 } },
    { exId: 'Arnold_Dumbbell_Press', name: 'Arnold Press', why: 'Schulterfreundlicher mit Rotation.' },
    { exId: 'Seated_Barbell_Military_Press', name: 'Schulterdrücken sitzend (Langhantel)', why: 'Weniger Rumpfanspruch.', adjust: { inc: 2.5 } },
  ],
  Incline_Dumbbell_Press: [
    { exId: 'Butterfly', name: 'Butterfly (Maschine)', why: 'Keine Schrägbank frei.', adjust: { inc: 2.5 } },
    { exId: 'Leverage_Incline_Chest_Press', name: 'Schräge Brustpresse (Maschine)', why: 'Geführt, ohne Hanteln.', adjust: { inc: 2.5 } },
    { exId: 'Dumbbell_Bench_Press', name: 'Kurzhantel-Bankdrücken flach', why: 'Bank lässt sich nicht verstellen.' },
  ],
  Face_Pull: [
    { exId: 'Reverse_Machine_Flyes', name: 'Reverse Butterfly (Maschine)', why: 'Kein Kabelzug frei.' },
    { exId: 'Band_Pull_Apart', name: 'Band Pull-Aparts', why: 'Nur ein Band verfügbar.', adjust: bw },
    { exId: 'Cable_Rear_Delt_Fly', name: 'Reverse Flys am Kabel', why: 'Kein Seil-Griff vorhanden.' },
  ],
  'One-Legged_Cable_Kickback': [
    { exId: 'glute-kickback-machine', name: 'Glute-Kickback-Maschine', why: 'Kabelzug belegt: geführte Maschine.' },
    { exId: 'Glute_Kickback', name: 'Kickbacks im Vierfüßlerstand', why: 'Gar kein Gerät: mit Band oder Knöchelgewicht.', adjust: bw },
  ],
  Leg_Press: [
    { exId: 'Hack_Squat', name: 'Hackenschmidt-Kniebeuge', why: 'Beinpresse belegt.' },
    { exId: 'Smith_Machine_Squat', name: 'Kniebeuge an der Multipresse', why: 'Keine Maschine frei.', adjust: { inc: 2.5 } },
  ],
  Lying_Leg_Curls: [
    { exId: 'nordic-hamstring-curl', name: 'Nordics mit Band', why: 'Keine Beinbeuger-Maschine: Band zur Unterstützung.', adjust: { inc: 0 } },
    { exId: 'Seated_Leg_Curl', name: 'Beinbeuger sitzend', why: 'Liegende Maschine belegt.' },
    { exId: 'Standing_Leg_Curl', name: 'Beinbeuger stehend', why: 'Einbeinig an der Maschine.', adjust: { perSide: true } },
  ],
  Dumbbell_Lunges: [
    { exId: 'Dumbbell_Step_Ups', name: 'Step-ups mit Kurzhanteln', why: 'Wenig Platz zum Gehen.' },
    { exId: 'Dumbbell_Rear_Lunge', name: 'Ausfallschritt rückwärts (KH)', why: 'Kniefreundlicher.' },
    { exId: 'Bodyweight_Walking_Lunge', name: 'Gehende Ausfallschritte (Körpergewicht)', why: 'Keine Kurzhanteln frei.', adjust: bw },
  ],
  'One-Arm_Dumbbell_Row': [
    { exId: 'Leverage_Iso_Row', name: 'Maschinenrudern', why: 'Keine Kurzhanteln oder Bank frei.', adjust: { inc: 2.5, perSide: false } },
    { exId: 'Seated_One-arm_Cable_Pulley_Rows', name: 'Einarmiges Kabelrudern', why: 'Kabelzug statt Hantel.', adjust: { inc: 2.5 } },
    { exId: 'Bent_Over_Two-Dumbbell_Row', name: 'Vorgebeugtes KH-Rudern beidarmig', why: 'Keine Bank frei.', adjust: { perSide: false } },
  ],
  Leverage_Chest_Press: [
    { exId: 'Pushups', name: 'Liegestütze', why: 'Gar kein Gerät: Körpergewicht, bei Bedarf erhöhte Hände.', adjust: bw },
    { exId: 'Dumbbell_Bench_Press', name: 'Kurzhantel-Bankdrücken', why: 'Maschine belegt.', adjust: { inc: 1 } },
    { exId: 'Cable_Chest_Press', name: 'Brustpresse am Kabel', why: 'Kabelzug statt Maschine.' },
  ],
  Cable_Crunch: [
    { exId: 'Ab_Roller', name: 'Ab-Wheel', why: 'Kein Kabelzug frei.', adjust: bw },
    { exId: 'Ab_Crunch_Machine', name: 'Bauchmaschine', why: 'Geführt, gut dosierbar.' },
    { exId: 'Crunches', name: 'Crunches', why: 'Gar kein Gerät.', adjust: bw },
  ],
}

/** Deutsche Namen aller Alternativen für die Bibliothek */
export function alternativeNames(): Record<string, Partial<LibExercise>> {
  const out: Record<string, Partial<LibExercise>> = {}
  for (const list of Object.values(ALTERNATIVES)) for (const a of list) out[a.exId] ??= { nameDe: a.name }
  return out
}

/** Original-Übung einer (evtl. schon getauschten) Planübung */
export const baseExId = (ex: Pick<PlanExercise, 'exId' | 'orig'>): string => ex.orig?.exId ?? ex.exId
export const basePid = (pid: string): string => pid.split('@')[0]

export function alternativesFor(ex: Pick<PlanExercise, 'exId' | 'orig'>): Alternative[] {
  return ALTERNATIVES[baseExId(ex)] ?? []
}

/**
 * Tauscht eine Planübung gegen eine Alternative. Sätze, Pausen und Wiederholungen bleiben,
 * nur `adjust` ändert etwas. Jede Alternative bekommt eine eigene pid (`<basis>@<exId>`),
 * damit ihr Verlauf getrennt läuft.
 */
export function applyAlternative(ex: PlanExercise, alt: Alternative): PlanExercise {
  const orig = restoreOriginal(ex)
  if (alt.exId === orig.exId) return orig
  return {
    ...orig,
    ...alt.adjust,
    exId: alt.exId,
    name: alt.name,
    orig,
    pid: `${orig.pid}@${alt.exId}`,
  }
}

/** Macht einen Tausch rückgängig */
export function restoreOriginal(ex: PlanExercise): PlanExercise {
  if (!ex.orig) return ex
  return { ...ex.orig }
}
