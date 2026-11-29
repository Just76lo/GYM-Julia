export type DayId = '1' | '2' | '3'
export const DAY_IDS: DayId[] = ['1', '2', '3']
export type BlockId = 'basis' | 'kraft' | 'kraft2' | 'deload'

export interface RepOverride {
  sets?: number
  repMin?: number
  repMax?: number
}

export interface PlanExercise {
  pid: string
  exId: string
  name: string
  sets: number
  repMin: number
  repMax: number
  rpe?: number
  /** Pause in Sekunden */
  rest: number
  /** Gewichtssprung in kg (0 = nur Wiederholungen steigern, z. B. Körpergewicht) */
  inc: number
  perSide?: boolean
  note?: string
  startWeight?: number
  /** Überschreibung in den Kraft-Blöcken (Woche 5–11) */
  kraft?: RepOverride
  /** Supersatz-Gruppe: Übungen mit gleicher ID direkt hintereinander werden abwechselnd trainiert */
  superset?: string
  /** Ursprüngliche Planübung, falls gegen eine Alternative getauscht */
  orig?: Omit<PlanExercise, 'orig'>
}

export interface WarmupItem {
  id: string
  text: string
}

export interface Plan {
  id?: number
  lineage: string
  name: string
  version: number
  template?: boolean
  createdAt: string
  days: Record<DayId, PlanExercise[]>
  warmup: WarmupItem[]
}

export interface SetLog {
  weight: number
  reps: number
  rir: number
  done: boolean
}

export interface ExerciseLog {
  pid: string
  exId: string
  name: string
  repMin: number
  repMax: number
  targetReps: number
  targetWeight: number
  reduced: boolean
  block: BlockId
  perSide?: boolean
  /** Arbeitssätze. Aufwärmsätze stehen bewusst NICHT hier, damit sie nie in Progression, Volumen, Rekorde oder Muskel-Übersicht einfließen. */
  sets: SetLog[]
  /** Abgehakte Aufwärmsätze (Reihenfolge 40 %, 60 %, 80 %) */
  warmupDone?: boolean[]
  /** Datum der Einheit (nur beim Lesen aus dem Verlauf ergänzt) */
  date?: string
}

export interface Complaints {
  /** 0 = keine, 10 = sehr stark */
  level: number
  text: string
}

export interface Session {
  id?: number
  date: string
  cycleId: number
  planId: number
  day: DayId
  week: number
  block: BlockId
  warmupDone: string[]
  notes: string
  complaints: Complaints
  entries: ExerciseLog[]
  /** Vorschläge/Begründungen zum Start der Einheit */
  prescription: Prescribed[]
  finished: boolean
  /** Einheit aus der „2-Tage-Woche“ (mit Zusatzübungen) */
  twoDay?: boolean
}

export interface Prescribed {
  pid: string
  exId: string
  name: string
  sets: number
  repMin: number
  repMax: number
  rest: number
  inc: number
  rpe?: number
  targetRir: number
  weight: number
  reps: number
  reduced: boolean
  reason: string
  hints: string[]
  perSide?: boolean
  extra?: boolean
  superset?: string
}

export const emptyComplaints = (): Complaints => ({ level: 0, text: '' })
