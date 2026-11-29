import Dexie, { type Table } from 'dexie'
import type { BwEntry } from '../logic/bodyweight'
import { blockForWeek, CYCLE_WEEKS, isoDate, weekOfCycle } from '../logic/periodization'
import { addDays, DEFAULT_WEEK, kindGetter, twoDayOn, weekDates, type DayKind, type DayOverride, type ScheduleCtx } from '../logic/schedule'
import { buildSession } from '../logic/session'
import { emptyComplaints } from '../logic/types'
import type { DayId, ExerciseLog, Plan, Session } from '../logic/types'
import { type LibExercise, baseLibrary } from './library'
import { makeDefaultPlan } from './plan'
import { DEFAULT_PROFILE, needsUpgrade, normalizeSettings, type Settings } from './settings'
import type { FoodRow } from '../logic/protein'

export type { Settings }
export { DEFAULT_PROFILE }

export interface Cycle {
  id?: number
  startDate: string
  planId: number
  createdAt: string
}

export interface VideoRow {
  id?: number
  exId: string
  kind: 'file' | 'youtube'
  name: string
  blob?: Blob
  url?: string
  createdAt: string
}

/** Einzeln eingetragener Tag im Wochenplan */
export interface ScheduleRow extends DayOverride {
  date: string
}

class GymDb extends Dexie {
  settings!: Table<Settings, string>
  plans!: Table<Plan, number>
  cycles!: Table<Cycle, number>
  sessions!: Table<Session, number>
  bodyweights!: Table<BwEntry, string>
  custom!: Table<LibExercise, string>
  videos!: Table<VideoRow, number>
  schedule!: Table<ScheduleRow, string>
  food!: Table<FoodRow, number>

  constructor() {
    super('gym-julia')
    this.version(1).stores({
      settings: 'key',
      plans: '++id, lineage',
      cycles: '++id',
      sessions: '++id, date, cycleId',
      bodyweights: 'date',
      custom: 'id',
      videos: '++id, exId',
      schedule: 'date',
    })
    // Version 2 (Update): Protein-Einträge. Alle bestehenden Tabellen und Zeilen bleiben unverändert,
    // die Einstellungen werden nur um neue Felder ergänzt.
    this.version(2)
      .stores({ food: '++id, date' })
      .upgrade(async (tx) => {
        await tx.table('settings').toCollection().modify((s) => { Object.assign(s, normalizeSettings(s)) })
      })
  }
}

export const db = new GymDb()

export const today = (): string => isoDate(new Date())

/** Legt Standardplan, Zyklus und Einstellungen beim ersten Start an. */
export async function ensureInit(): Promise<void> {
  const existing = await db.settings.get('main')
  if (existing) {
    // Sicherheitsnetz, falls Einstellungen (z. B. aus einem älteren Backup) neue Felder noch nicht haben
    if (needsUpgrade(existing)) await db.settings.put(normalizeSettings(existing))
    return
  }
  await db.transaction('rw', db.settings, db.plans, db.cycles, async () => {
    if (await db.settings.get('main')) return
    const planId = (await db.plans.add(makeDefaultPlan())) as number
    const monday = new Date()
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
    const startDate = isoDate(monday)
    const cycleId = (await db.cycles.add({ startDate, planId, createdAt: today() })) as number
    await db.settings.add(normalizeSettings({ key: 'main', startDate, activePlanId: planId, cycleId, defaultWeek: [...DEFAULT_WEEK] }))
  })
}

export async function startNewCycle(startDate: string, planId?: number): Promise<number> {
  const s = (await db.settings.get('main'))!
  const pid = planId ?? s.activePlanId
  const cycleId = (await db.cycles.add({ startDate, planId: pid, createdAt: today() })) as number
  await db.settings.update('main', { startDate, cycleId, activePlanId: pid })
  return cycleId
}

/** Alle abgeschlossenen Einheiten (alle Zyklen) nach Übung gruppiert, älteste zuerst. */
export async function historyByPid(excludeSessionId?: number): Promise<Record<string, ExerciseLog[]>> {
  const all = (await db.sessions.toArray()).filter((s) => s.finished && s.id !== excludeSessionId).sort((a, b) => a.date.localeCompare(b.date) || (a.id ?? 0) - (b.id ?? 0))
  const out: Record<string, ExerciseLog[]> = {}
  for (const s of all) {
    for (const e of s.entries) if (e.sets.some((x) => x.done)) (out[e.pid] ??= []).push({ ...e, date: e.date ?? s.date })
  }
  return out
}

export async function activeSessionFor(cycleId: number, date: string, day: DayId): Promise<Session | undefined> {
  const list = await db.sessions.where('cycleId').equals(cycleId).toArray()
  return list.find((s) => s.date === date && s.day === day)
}

/* ---------------- Wochenplan ---------------- */

export async function loadScheduleCtx(): Promise<ScheduleCtx> {
  const [s, rows] = await Promise.all([db.settings.get('main'), db.schedule.toArray()])
  return { defaultWeek: s?.defaultWeek ?? DEFAULT_WEEK, overrides: new Map(rows.map((r) => [r.date, { kind: r.kind, twoDay: r.twoDay }])) }
}

export const setDayKind = (date: string, kind: DayKind, twoDay = false) =>
  db.schedule.put({ date, kind, ...(twoDay ? { twoDay: true } : {}) })
export const resetDay = (date: string) => db.schedule.delete(date)

/** Trägt eine ganze Woche (Mo–So ab `monday`) ein, z. B. aus einer Vorlage */
export async function applyWeek(monday: string, kinds: DayKind[], twoDay = false): Promise<void> {
  await db.schedule.bulkPut(kinds.map((kind, i) => ({ date: addDays(monday, i), kind, ...(twoDay && (kind === 'tag1' || kind === 'tag3') ? { twoDay: true } : {}) })))
}

/** Verwirft alle Einzeländerungen der Woche, es gilt wieder die Standardwoche */
export async function resetWeek(date: string): Promise<void> {
  await db.schedule.bulkDelete(weekDates(date))
}

/** Speichert die Wochenansicht als Standardwoche */
export async function saveDefaultWeek(kinds: DayKind[]): Promise<void> {
  await db.settings.update('main', { defaultWeek: kinds })
}

export async function createSession(opts: { date: string; day: DayId }): Promise<Session> {
  const s = (await db.settings.get('main'))!
  const plan = (await db.plans.get(s.activePlanId))!
  const [history, sctx] = await Promise.all([historyByPid(), loadScheduleCtx()])
  const kind = kindGetter(sctx)(opts.date)
  const twoDay = twoDayOn(sctx, opts.date) && kind === `tag${opts.day}`
  const week = Math.min(CYCLE_WEEKS, Math.max(1, weekOfCycle(s.startDate, opts.date)))
  const block = blockForWeek(week).id
  const prescription = buildSession(plan, opts.day, twoDay, { block, history })
  const entries: ExerciseLog[] = prescription.map((p) => ({
    pid: p.pid, exId: p.exId, name: p.name, repMin: p.repMin, repMax: p.repMax, targetReps: p.reps, targetWeight: p.weight,
    reduced: p.reduced, block, perSide: p.perSide, sets: [], date: opts.date,
  }))
  const session: Session = {
    date: opts.date, cycleId: s.cycleId, planId: s.activePlanId, day: opts.day, week, block, warmupDone: [], notes: '',
    complaints: emptyComplaints(), entries, prescription, finished: false, ...(twoDay ? { twoDay: true } : {}),
  }
  session.id = (await db.sessions.add(session)) as number
  return session
}

/** Schließt die Einheit ab. */
export async function finishSession(session: Session): Promise<void> {
  await db.sessions.put({ ...session, finished: true })
}

export async function savePlanVersion(plan: Plan, name?: string): Promise<number> {
  const { id: _id, ...rest } = plan
  void _id
  const id = (await db.plans.add({
    ...rest, name: name ?? plan.name, version: plan.version + 1, createdAt: new Date().toISOString(), template: false,
  })) as number
  await db.settings.update('main', { activePlanId: id })
  return id
}

export async function saveTemplate(plan: Plan, name: string): Promise<number> {
  const { id: _id, ...rest } = plan
  void _id
  return (await db.plans.add({ ...rest, name, template: true, createdAt: new Date().toISOString() })) as number
}

/** Bibliothek = Datenbank + eigene Übungen */
export async function loadLibrary(): Promise<LibExercise[]> {
  return [...baseLibrary(), ...(await db.custom.toArray())]
}

/* ---------------- Backup ---------------- */

const APP_ID = 'gym-julia'

const blobToB64 = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result))
    r.onerror = () => rej(r.error)
    r.readAsDataURL(b)
  })

export async function exportAll(includeVideos: boolean): Promise<string> {
  const videos = await db.videos.toArray()
  const vids = await Promise.all(
    videos.map(async (v) => {
      const { blob, ...rest } = v
      return includeVideos && blob ? { ...rest, data: await blobToB64(blob) } : { ...rest, skipped: v.kind === 'file' }
    }),
  )
  const dump = {
    app: APP_ID,
    version: 2,
    exportedAt: new Date().toISOString(),
    settings: await db.settings.toArray(),
    plans: await db.plans.toArray(),
    cycles: await db.cycles.toArray(),
    sessions: await db.sessions.toArray(),
    bodyweights: await db.bodyweights.toArray(),
    custom: await db.custom.toArray(),
    schedule: await db.schedule.toArray(),
    food: await db.food.toArray(),
    videos: vids,
  }
  return JSON.stringify(dump)
}

export async function importAll(text: string): Promise<void> {
  const d = JSON.parse(text)
  if (d?.app !== APP_ID || !Array.isArray(d.sessions) || !Array.isArray(d.settings) || !Array.isArray(d.plans)) {
    throw new Error('Keine gültige Backup-Datei für „Julias Gym“.')
  }
  const vids: VideoRow[] = await Promise.all(
    (d.videos ?? [])
      .filter((v: { skipped?: boolean }) => !v.skipped)
      .map(async (v: VideoRow & { data?: string }) => {
        const { data, ...rest } = v
        return data ? { ...rest, blob: await (await fetch(data)).blob() } : rest
      }),
  )
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()))
    await db.settings.bulkAdd(d.settings.map(normalizeSettings))
    await db.plans.bulkAdd(d.plans)
    await db.cycles.bulkAdd(d.cycles ?? [])
    await db.sessions.bulkAdd(d.sessions)
    await db.bodyweights.bulkAdd(d.bodyweights ?? [])
    await db.custom.bulkAdd(d.custom ?? [])
    await db.schedule.bulkAdd(d.schedule ?? [])
    await db.food.bulkAdd(d.food ?? [])
    await db.videos.bulkAdd(vids)
  })
}

export async function wipeAll(): Promise<void> {
  await Promise.all(db.tables.map((t) => t.clear()))
}
