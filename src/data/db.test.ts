import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { activeSessionFor, applyWeek, createSession, db, ensureInit, exportAll, finishSession, importAll, loadScheduleCtx, resetWeek, saveDefaultWeek, setDayKind, startNewCycle, wipeAll } from './db'
import { kindGetter, twoDayOn, WEEK_PRESETS } from '../logic/schedule'

// Montag
const MON = '2026-01-05'

beforeEach(async () => {
  await wipeAll()
})

describe('Start: komplett leer', () => {
  it('legt Plan, Zyklus und Einstellungen an – ohne Trainingsdaten', async () => {
    await ensureInit()
    expect(await db.sessions.count()).toBe(0)
    expect(await db.bodyweights.count()).toBe(0)
    expect(await db.schedule.count()).toBe(0)
    expect(await db.plans.count()).toBe(1)
    const s = (await db.settings.get('main'))!
    expect(s.goalKg).toBeUndefined()
    expect(s.defaultWeek).toEqual(['tag1', 'tag2', 'rest', 'tag3', 'rest', 'rest', 'rest'])
    expect([s.heightCm, s.profileKg, s.kcalMin, s.kcalMax, s.proteinMin, s.proteinMax]).toEqual([160, 56, 2000, 2200, 100, 110])
    expect([s.barKg, s.proteinGoal, s.kcalGoal, s.warmupOff]).toEqual([20, 105, 2100, []])
    expect(s.plates).toEqual([25, 20, 15, 10, 5, 2.5, 1.25])
    expect(await db.food.count()).toBe(0)
  })
  it('ensureInit ist idempotent', async () => {
    await ensureInit(); await ensureInit()
    expect(await db.plans.count()).toBe(1)
    expect(await db.cycles.count()).toBe(1)
  })
  it('nutzt eine eigene Datenbank (kein Zugriff auf die Original-App)', () => {
    expect(db.name).toBe('gym-julia')
  })
})

describe('Einheit anlegen und abschließen', () => {
  it('createSession verwendet Block, Plan und Wochenplan', async () => {
    await ensureInit()
    await db.settings.update('main', { startDate: MON })
    const s = await createSession({ date: '2026-02-09', day: '1' }) // Woche 6 → Kraft
    expect(s.week).toBe(6)
    expect(s.block).toBe('kraft')
    expect(s.entries).toHaveLength(6)
    const hip = s.prescription.find((p) => p.pid === 'd1-hipthrust')!
    expect([hip.repMin, hip.repMax]).toEqual([4, 6])
    expect(await activeSessionFor(s.cycleId, '2026-02-09', '1')).toBeTruthy()
  })
  it('Fortschritt wird in der nächsten Einheit vorgeschlagen', async () => {
    await ensureInit()
    await db.settings.update('main', { startDate: MON })
    const s1 = await createSession({ date: MON, day: '2' })
    s1.entries[0].sets = [8, 8, 8, 8].map((reps) => ({ weight: 40, reps, rir: 2, done: true }))
    await finishSession(s1)
    const s2 = await createSession({ date: addIso(MON, 7), day: '2' })
    const bench = s2.prescription.find((p) => p.pid === 'd2-bench')!
    expect(bench.weight).toBe(42.5)
    expect(bench.reps).toBe(6)
  })
  it('2-Tage-Woche: Zusatzübungen nur mit Eintrag im Wochenplan', async () => {
    await ensureInit()
    await db.settings.update('main', { startDate: MON })
    const p = WEEK_PRESETS.find((x) => x.id === 'twoDay')!
    await applyWeek(MON, p.week, true)
    const c = await loadScheduleCtx()
    expect(kindGetter(c)(MON)).toBe('tag1')
    expect(kindGetter(c)(addIso(MON, 1))).toBe('rest')
    expect(twoDayOn(c, addIso(MON, 3))).toBe(true)
    const mon = await createSession({ date: MON, day: '1' })
    expect(mon.twoDay).toBe(true)
    expect(mon.entries.map((e) => e.pid)).toEqual(expect.arrayContaining(['d2-bench', 'd2-lat']))
    const thu = await createSession({ date: addIso(MON, 3), day: '3' })
    expect(thu.entries.map((e) => e.pid)).toEqual(expect.arrayContaining(['d2-row', 'd2-ohp']))
    // Eine andere Woche bleibt unberührt
    const next = await createSession({ date: addIso(MON, 7), day: '1' })
    expect(next.twoDay).toBeUndefined()
    expect(next.entries).toHaveLength(6)
    // Tag überschreiben entfernt die Zusatzübungen
    await setDayKind(MON, 'tag2')
    expect(twoDayOn(await loadScheduleCtx(), MON)).toBe(false)
    await resetWeek(MON)
    expect(await db.schedule.count()).toBe(0)
  })
  it('Standardwoche speichern', async () => {
    await ensureInit()
    await saveDefaultWeek(['tag1', 'rest', 'tag2', 'rest', 'tag3', 'rest', 'rest'])
    const k = kindGetter(await loadScheduleCtx())
    expect(k(addIso(MON, 2))).toBe('tag2')
    expect(k(addIso(MON, 4))).toBe('tag3')
  })
  it('neuer Zyklus', async () => {
    await ensureInit()
    const id = await startNewCycle('2026-06-01')
    expect((await db.settings.get('main'))!.cycleId).toBe(id)
    expect(await db.cycles.count()).toBe(2)
  })
})

describe('Backup', () => {
  it('Export und Import: alles bleibt erhalten', async () => {
    await ensureInit()
    await db.bodyweights.put({ date: MON, kg: 56 })
    await db.settings.update('main', { goalKg: 58 })
    const s = await createSession({ date: MON, day: '1' })
    s.notes = 'Test'
    await finishSession(s)
    const dump = await exportAll(false)
    await wipeAll()
    expect(await db.sessions.count()).toBe(0)
    await importAll(dump)
    expect(await db.sessions.count()).toBe(1)
    expect((await db.sessions.toArray())[0].notes).toBe('Test')
    expect((await db.settings.get('main'))!.goalKg).toBe(58)
    expect(await db.bodyweights.count()).toBe(1)
  })
  it('Backup enthält Protein-Einträge und die neuen Einstellungen', async () => {
    await ensureInit()
    await db.food.add({ date: MON, name: 'Skyr 250 g', protein: 28 })
    await db.settings.update('main', { barKg: 15, plates: [20, 10], warmupOff: ['Barbell_Full_Squat'], proteinGoal: 110 })
    const dump = await exportAll(false)
    await wipeAll()
    await importAll(dump)
    expect(await db.food.count()).toBe(1)
    expect(await db.settings.get('main')).toMatchObject({ barKg: 15, plates: [20, 10], warmupOff: ['Barbell_Full_Squat'], proteinGoal: 110 })
  })
  it('Backup aus der Zeit vor dem Update lässt sich importieren (neue Felder werden ergänzt)', async () => {
    await ensureInit()
    const dump = JSON.parse(await exportAll(false))
    dump.version = 1
    delete dump.food
    for (const s of dump.settings) for (const k of ['barKg', 'plates', 'warmupOff', 'proteinGoal', 'kcalGoal', 'favorites']) delete s[k]
    await wipeAll()
    await importAll(JSON.stringify(dump))
    const s = (await db.settings.get('main'))!
    expect([s.barKg, s.proteinGoal, s.kcalGoal]).toEqual([20, 105, 2100])
    expect(s.favorites).toHaveLength(8)
  })
  it('lehnt fremde Backups ab (z. B. aus der Original-App)', async () => {
    await expect(importAll(JSON.stringify({ app: 'kraft-app', sessions: [], settings: [], plans: [] }))).rejects.toThrow()
    await expect(importAll('kaputt')).rejects.toThrow()
  })
})

function addIso(d: string, n: number): string {
  const [y, m, day] = d.split('-').map(Number)
  const x = new Date(y, m - 1, day + n)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
