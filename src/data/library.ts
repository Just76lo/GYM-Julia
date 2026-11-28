import { alternativeNames } from './alternatives'
import raw from './exdb.json'

export type LibCategory = 'Kraft' | 'Rumpf' | 'Plyometrie' | 'Mobility'

export const LIB_CATEGORIES: LibCategory[] = ['Kraft', 'Rumpf', 'Plyometrie', 'Mobility']

export interface LibExercise {
  id: string
  nameEn: string
  nameDe?: string
  level: string
  equipment: string
  primary: string[]
  secondary: string[]
  category: LibCategory
  images: string[]
  instrDe?: string[]
  instrEn?: string[]
  mistakesDe?: string[]
  source: 'free-exercise-db' | 'ergänzt' | 'eigene'
  ytQuery?: string
}

interface RawEx {
  id: string
  name: string
  level: string
  equipment: string | null
  primaryMuscles: string[]
  secondaryMuscles: string[]
  category: string
  images: string[]
  instructions: string[]
}

export const MUSCLE_DE: Record<string, string> = {
  abdominals: 'Bauch', abductors: 'Abduktoren', adductors: 'Adduktoren', biceps: 'Bizeps', calves: 'Waden',
  chest: 'Brust', forearms: 'Unterarme', glutes: 'Gesäß', hamstrings: 'Oberschenkelrückseite', lats: 'Latissimus',
  'lower back': 'Unterer Rücken', 'middle back': 'Mittlerer Rücken', neck: 'Nacken', quadriceps: 'Quadrizeps',
  shoulders: 'Schultern', traps: 'Trapez', triceps: 'Trizeps',
}
export const EQUIP_DE: Record<string, string> = {
  barbell: 'Langhantel', dumbbell: 'Kurzhantel', 'body only': 'Körpergewicht', cable: 'Kabelzug', machine: 'Maschine',
  kettlebells: 'Kettlebell', bands: 'Band', 'medicine ball': 'Medizinball', 'exercise ball': 'Gymnastikball',
  'foam roll': 'Faszienrolle', 'e-z curl bar': 'SZ-Stange', other: 'Sonstiges', none: 'Keins',
}
export const LEVEL_DE: Record<string, string> = { beginner: 'Anfänger', intermediate: 'Fortgeschritten', expert: 'Experte' }
export const muscleDe = (m: string) => MUSCLE_DE[m] ?? m
export const equipDe = (e: string) => EQUIP_DE[e] ?? e

function categoryOf(r: RawEx): LibCategory {
  if (r.category === 'stretching') return 'Mobility'
  if (r.category === 'plyometrics') return 'Plyometrie'
  if (r.primaryMuscles.includes('abdominals') && r.category === 'strength') return 'Rumpf'
  return 'Kraft'
}

function fromRaw(r: RawEx): LibExercise {
  return {
    id: r.id,
    nameEn: r.name,
    level: r.level,
    equipment: r.equipment ?? 'none',
    primary: r.primaryMuscles,
    secondary: r.secondaryMuscles,
    category: categoryOf(r),
    images: r.images,
    instrEn: r.instructions,
    source: 'free-exercise-db',
  }
}

type Over = Partial<Omit<LibExercise, 'id'>>

/** Deutsche Namen, Anleitungen und typische Fehler für die Übungen aus dem Plan */
const OVERRIDES: Record<string, Over> = {
  Barbell_Hip_Thrust: {
    nameDe: 'Hip Thrust (Langhantel)',
    instrDe: [
      'Oberer Rücken (unter den Schulterblättern) an der Bank, Langhantel mit Polster auf der Hüftbeuge, Füße hüftbreit.',
      'Kinn leicht zur Brust, Rippen unten lassen, Hüfte mit Kraft aus dem Gesäß nach oben drücken.',
      'Oben bilden Schulter, Hüfte und Knie eine Linie. 1 s fest anspannen, dann kontrolliert absenken.',
    ],
    mistakesDe: ['Hohlkreuz statt Gesäß-Anspannung', 'Füße zu nah oder zu weit weg (Knie ca. 90° oben)', 'Hüfte nicht ganz gestreckt'],
  },
  Barbell_Full_Squat: {
    nameDe: 'Kniebeuge',
    instrDe: [
      'Stange auf dem oberen Rücken, Füße etwa schulterbreit, Zehen leicht nach außen.',
      'Tief einatmen, Rumpf anspannen, Hüfte und Knie gleichzeitig beugen, Knie folgen den Zehen.',
      'Mindestens bis die Oberschenkel waagerecht sind, dann kraftvoll aufstehen.',
    ],
    mistakesDe: ['Knie fallen nach innen', 'Fersen heben ab', 'Rücken rundet sich unten', 'Zu wenig Tiefe'],
  },
  Romanian_Deadlift: {
    nameDe: 'Rumänisches Kreuzheben',
    instrDe: [
      'Stange hüftnah, Knie leicht gebeugt, Rücken lang, Schulterblätter nach hinten-unten.',
      'Hüfte nach hinten schieben, Stange gleitet an den Oberschenkeln entlang nach unten, bis die Rückseite der Beine spannt.',
      'Mit dem Gesäß nach vorn aufrichten, oben nicht ins Hohlkreuz überstrecken.',
    ],
    mistakesDe: ['Rundrücken', 'Stange weit vom Körper', 'Knie beugen zu stark (wird zur Kniebeuge)'],
  },
  Thigh_Abductor: {
    nameDe: 'Abduktorenmaschine',
    instrDe: ['Aufrecht sitzen, Rücken angelehnt, Polster außen an den Knien.', 'Beine kontrolliert nach außen drücken, kurz halten.', 'Langsam zurückführen, ohne das Gewicht abzulegen.'],
    mistakesDe: ['Mit Schwung gearbeitet', 'Becken kippt nach vorn', 'Zu schwer, nur halbe Bewegung'],
  },
  Hanging_Leg_Raise: {
    nameDe: 'Hängendes Knieheben',
    instrDe: ['Mit gestreckten Armen an der Stange hängen, Schultern aktiv nach unten ziehen.', 'Knie gebeugt zur Brust heben, das Becken leicht aufkippen.', 'Kontrolliert absenken, nicht schaukeln.'],
    mistakesDe: ['Schwung aus dem Körper', 'Nur die Hüftbeuger arbeiten, Becken kippt nicht', 'Schultern zu den Ohren'],
  },
  'Barbell_Bench_Press_-_Medium_Grip': {
    nameDe: 'Bankdrücken (Langhantel)',
    instrDe: [
      'Schulterblätter zusammenziehen und nach unten, Füße fest am Boden, leichte Brückenspannung.',
      'Stange kontrolliert zur unteren Brust senken, Unterarme bleiben senkrecht.',
      'Kraftvoll nach oben drücken, Handgelenke gerade.',
    ],
    mistakesDe: ['Schultern rollen nach vorn', 'Stange federt auf der Brust', 'Ellbogen zu weit nach außen (90°)', 'Gesäß hebt ab'],
  },
  'Wide-Grip_Lat_Pulldown': {
    nameDe: 'Latzug (breit)',
    instrDe: ['Breit im Obergriff greifen, Oberschenkel unter dem Polster fixieren, leicht zurücklehnen.', 'Stange zur oberen Brust ziehen, Ellbogen nach unten, Schulterblätter zusammen.', 'Langsam bis zu fast gestreckten Armen zurückführen.'],
    mistakesDe: ['Mit Schwung aus dem Rücken gezogen', 'Stange hinter den Nacken', 'Schultern zu den Ohren hochgezogen'],
  },
  Seated_Cable_Rows: {
    nameDe: 'Kabelrudern sitzend',
    instrDe: ['Aufrecht sitzen, Brust raus.', 'Griff zum Bauchnabel ziehen, Schulterblätter zusammen.', 'Kontrolliert zurückführen, Rücken bleibt gerade.'],
    mistakesDe: ['Oberkörper schwingt', 'Schultern hochgezogen'],
  },
  Dumbbell_Shoulder_Press: {
    nameDe: 'Kurzhantel-Schulterdrücken',
    instrDe: ['Sitzend oder stehend, Hanteln auf Schulterhöhe, Rumpf fest.', 'Hanteln senkrecht nach oben drücken, bis die Arme fast gestreckt sind.', 'Kontrolliert auf Schulterhöhe absenken.'],
    mistakesDe: ['Hohlkreuz', 'Hanteln fallen nach vorn', 'Ellbogen zu weit nach hinten'],
  },
  Incline_Dumbbell_Press: {
    nameDe: 'Kurzhantel-Schrägbankdrücken',
    instrDe: ['Bank auf ca. 30°, Schulterblätter fixieren.', 'Hanteln kontrolliert zur oberen Brust senken.', 'Nach oben drücken, Hanteln leicht zusammenführen.'],
    mistakesDe: ['Bank zu steil (wird zum Schulterdrücken)', 'Ellbogen zu weit außen', 'Hanteln fallen unkontrolliert nach unten'],
  },
  Face_Pull: {
    nameDe: 'Face Pulls',
    instrDe: ['Seil auf Gesichtshöhe.', 'Zum Gesicht ziehen, Ellbogen hoch, Hände auseinander.', 'Hinten kurz halten, Schulterblätter zusammen.'],
    mistakesDe: ['Zu schwer, Oberkörper lehnt zurück', 'Ellbogen hängen unten'],
  },
  'One-Legged_Cable_Kickback': {
    nameDe: 'Kabel-Kickback (Gesäß)',
    instrDe: ['Fußschlaufe am Knöchel, leicht vorgebeugt, an der Maschine festhalten.', 'Bein gestreckt nach hinten drücken, das Gesäß fest anspannen.', 'Kurz halten, kontrolliert zurück – Becken bleibt gerade.'],
    mistakesDe: ['Hohlkreuz statt Gesäß-Arbeit', 'Mit Schwung gearbeitet', 'Becken dreht auf'],
  },
  Leg_Press: {
    nameDe: 'Beinpresse',
    instrDe: ['Rücken und Gesäß fest am Polster. Für den Po: Füße hoch und breit auf die Platte.', 'Kontrolliert absenken, bis die Knie ca. 90° erreichen, ohne dass sich das Becken abrollt.', 'Kraftvoll wegdrücken, Knie nicht ganz durchstrecken.'],
    mistakesDe: ['Becken rollt unten ein', 'Knie fallen nach innen', 'Knie werden hart durchgedrückt'],
  },
  Lying_Leg_Curls: {
    nameDe: 'Beinbeuger liegend',
    instrDe: ['Liegend, Polster knapp über den Fersen, Hüfte bleibt am Polster.', 'Fersen zum Gesäß ziehen, oben kurz halten.', 'Langsam (3 s) wieder strecken.'],
    mistakesDe: ['Hüfte hebt ab', 'Zu schnell abgelassen'],
  },
  Dumbbell_Lunges: {
    nameDe: 'Ausfallschritte (Kurzhanteln)',
    instrDe: ['Aufrecht stehen, Kurzhanteln seitlich halten.', 'Großer Schritt nach vorn, hinteres Knie sinkt Richtung Boden, vorderes Knie bleibt über dem Fuß.', 'Mit dem vorderen Bein abdrücken. Für „gehend“ direkt in den nächsten Schritt.'],
    mistakesDe: ['Schritt zu klein', 'Knie fällt nach innen', 'Oberkörper kippt nach vorn'],
  },
  'One-Arm_Dumbbell_Row': {
    nameDe: 'Einarmiges Kurzhantelrudern',
    instrDe: ['Eine Hand und ein Knie auf der Bank, Rücken gerade.', 'Hantel zur Hüfte ziehen, Ellbogen nah am Körper.', 'Unten die Schulter leicht dehnen, ohne den Oberkörper zu drehen.'],
    mistakesDe: ['Oberkörper dreht auf', 'Hantel wird nur mit dem Bizeps gehoben', 'Zu viel Schwung'],
  },
  Leverage_Chest_Press: {
    nameDe: 'Brustpresse (Maschine)',
    instrDe: ['Sitzhöhe so einstellen, dass die Griffe auf Brusthöhe sind, Schulterblätter an die Lehne.', 'Gleichmäßig nach vorn drücken, Arme fast strecken.', 'Kontrolliert zurückführen, bis die Brust leicht gedehnt wird.'],
    mistakesDe: ['Schultern rollen nach vorn', 'Gewicht abgelegt statt Spannung gehalten'],
  },
  Cable_Crunch: {
    nameDe: 'Kabel-Crunch',
    instrDe: ['Kniend vor dem Kabelzug, Seil neben dem Kopf halten.', 'Wirbel für Wirbel nach unten einrollen, die Bauchmuskeln ziehen die Ellbogen zu den Knien.', 'Kontrolliert wieder aufrichten.'],
    mistakesDe: ['Mit den Armen gezogen', 'Aus der Hüfte statt dem Bauch bewegt'],
  },
  Pallof_Press: { nameDe: 'Pallof Press', category: 'Rumpf' },
  Monster_Walk: {
    nameDe: 'Monster Walks mit Band',
    instrDe: ['Band über den Knien oder Knöcheln.', 'Halb in der Hocke, Schritte seitlich/diagonal, Spannung im Band halten.'],
    mistakesDe: ['Knie knicken nach innen', 'Schritte zu klein, Band entspannt'],
  },
  Worlds_Greatest_Stretch: { nameDe: "World's Greatest Stretch", category: 'Mobility' },
  Single_Leg_Glute_Bridge: { nameDe: 'Einbeinige Glute Bridge' },
  Barbell_Glute_Bridge: { nameDe: 'Glute Bridge (Langhantel)' },
}

const mk = (e: Partial<LibExercise> & Pick<LibExercise, 'id' | 'nameEn' | 'nameDe' | 'category' | 'primary' | 'equipment'>): LibExercise => ({
  level: 'intermediate', secondary: [], images: [], source: 'ergänzt', ...e,
})

/** Übungen aus dem Plan, die in der Datenbank fehlen (ohne Demo-Bilder) */
const ADDED: LibExercise[] = [
  mk({
    id: 'bulgarian-split-squat', nameEn: 'Bulgarian Split Squat', nameDe: 'Bulgarian Split Squat', category: 'Kraft',
    primary: ['quadriceps', 'glutes'], secondary: ['hamstrings', 'adductors'], equipment: 'dumbbell',
    instrDe: ['Hinterer Fuß auf der Bank, vorderer Fuß ca. 1 m davor.', 'Gerade nach unten absenken, bis der Oberschenkel waagerecht ist. Für mehr Po: Oberkörper leicht nach vorn neigen.', 'Über die ganze Fußsohle nach oben drücken.'],
    mistakesDe: ['Knie fällt nach innen', 'Zu nah an der Bank', 'Gewicht auf den Zehen statt der Ferse'],
  }),
  mk({
    id: 'glute-bridge-machine', nameEn: 'Glute Bridge Machine', nameDe: 'Glute-Bridge-Maschine', category: 'Kraft',
    primary: ['glutes'], secondary: ['hamstrings'], equipment: 'machine',
    instrDe: ['Gurt oder Polster auf der Hüfte, Füße fest auf der Plattform.', 'Hüfte nach oben drücken, bis der Körper eine Linie bildet, Gesäß fest anspannen.', 'Kontrolliert absenken, ohne das Gewicht abzulegen.'],
    mistakesDe: ['Hohlkreuz', 'Hüfte oben nicht ganz gestreckt'],
  }),
  mk({
    id: 'cable-hip-abduction', nameEn: 'Cable Hip Abduction', nameDe: 'Seitliches Beinheben am Kabel', category: 'Kraft',
    primary: ['abductors', 'glutes'], equipment: 'cable',
    instrDe: ['Fußschlaufe am äußeren Fuß, seitlich zum Kabelzug stehen, festhalten.', 'Bein gestreckt seitlich nach außen heben, Becken bleibt gerade.', 'Langsam zurückführen.'],
    mistakesDe: ['Oberkörper kippt zur Seite', 'Mit Schwung gearbeitet'],
  }),
  mk({
    id: 'glute-kickback-machine', nameEn: 'Glute Kickback Machine', nameDe: 'Glute-Kickback-Maschine', category: 'Kraft',
    primary: ['glutes'], secondary: ['hamstrings'], equipment: 'machine',
    instrDe: ['Brust am Polster, Fuß auf dem Pedal.', 'Bein nach hinten-oben drücken, das Gesäß fest anspannen.', 'Kontrolliert zurückführen, nicht ins Hohlkreuz gehen.'],
    mistakesDe: ['Hohlkreuz', 'Zu viel Schwung'],
  }),
  mk({
    id: 'nordic-hamstring-curl', nameEn: 'Nordic Hamstring Curl', nameDe: 'Nordic Hamstring Curl (mit Band)', category: 'Kraft',
    primary: ['hamstrings'], secondary: ['glutes', 'calves'], equipment: 'bands',
    instrDe: ['Knie auf ein Polster, Fersen fixieren (Partner, Gerät oder Sprossenwand). Ein Band hilft beim Hochkommen.', 'Körper gestreckt von Knien bis Kopf, Hüfte bleibt offen.', 'So langsam wie möglich nach vorn absenken, unten mit den Händen abfangen.'],
    mistakesDe: ['Hüfte knickt ein', 'Zu schnelles Fallen'],
  }),
  mk({
    id: 'hip-9090', nameEn: 'Hip 90/90 Mobility', nameDe: 'Hüfte 90/90', category: 'Mobility', primary: ['glutes', 'adductors'], equipment: 'body only',
    instrDe: ['Beide Knie im 90°-Winkel zur Seite ablegen.', 'Oberkörper aufrecht, zwischen den Seiten rotieren.'],
    mistakesDe: ['Rundrücken', 'Gesäß hebt ab'],
  }),
]

let cache: LibExercise[] | null = null

export function baseLibrary(): LibExercise[] {
  if (cache) return cache
  const added = new Map(ADDED.map((a) => [a.id, a]))
  const names = alternativeNames()
  const list: LibExercise[] = []
  for (const r of raw as unknown as RawEx[]) {
    list.push({ ...fromRaw(r), ...names[r.id], ...OVERRIDES[r.id], source: 'free-exercise-db' })
    added.delete(r.id)
  }
  for (const a of added.values()) list.push({ ...a, ...names[a.id], nameDe: a.nameDe })
  cache = list
  return list
}

export const nameOf = (e: LibExercise): string => e.nameDe ?? e.nameEn

export const ytSearchUrl = (e: Pick<LibExercise, 'nameEn' | 'nameDe' | 'ytQuery'>): string =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(e.ytQuery ?? `${e.nameDe ?? e.nameEn} Übung Technik`)}`

/** Ähnliche Übungen mit gleichen Zielmuskeln und gleicher Kategorie */
export function findAlternatives(ex: LibExercise, lib: LibExercise[], opts: { limit?: number } = {}): LibExercise[] {
  const score = (l: LibExercise) => l.primary.filter((m) => ex.primary.includes(m)).length + (l.equipment === ex.equipment ? 0.5 : 0)
  return lib
    .filter((l) => l.id !== ex.id && l.category === ex.category)
    .filter((l) => l.primary.some((m) => ex.primary.includes(m)))
    .filter((l) => l.images.length > 0 || l.source !== 'free-exercise-db')
    .sort((a, b) => score(b) - score(a))
    .slice(0, opts.limit ?? 8)
}
