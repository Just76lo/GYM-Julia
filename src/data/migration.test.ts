import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'

/** Simuliert eine App-Installation mit Datenbank-Version 1 (vor dem Update) und öffnet sie dann mit dem neuen Schema. */
describe('Update: Datenbank-Migration von Version 1 auf 2', () => {
  it('alle alten Trainings, Körpergewichte, Pläne und Einstellungen bleiben erhalten', async () => {
    const old = new Dexie('gym-julia')
    old.version(1).stores({
      settings: 'key', plans: '++id, lineage', cycles: '++id', sessions: '++id, date, cycleId',
      bodyweights: 'date', custom: 'id', videos: '++id, exId', schedule: 'date',
    })
    await old.table('settings').add({
      key: 'main', startDate: '2026-11-23', activePlanId: 1, cycleId: 1, goalKg: 58,
      defaultWeek: ['tag1', 'tag2', 'rest', 'tag3', 'rest', 'rest', 'rest'],
      heightCm: 165, profileKg: 57, kcalMin: 2000, kcalMax: 2200, proteinMin: 100, proteinMax: 110,
    })
    await old.table('plans').add({ lineage: 'julia', name: 'Mein Plan', version: 3, createdAt: '2026-11-23', days: { '1': [], '2': [], '3': [] }, warmup: [] })
    await old.table('cycles').add({ startDate: '2026-11-23', planId: 1, createdAt: '2026-11-23' })
    const entry = { pid: 'd1-squat', exId: 'Barbell_Full_Squat', name: 'Kniebeuge', repMin: 5, repMax: 6, targetReps: 5, targetWeight: 60, reduced: false, block: 'basis', sets: [{ weight: 60, reps: 6, rir: 2, done: true }] }
    for (const [i, date] of ['2026-11-23', '2026-11-25', '2026-11-27'].entries()) {
      await old.table('sessions').add({ date, cycleId: 1, planId: 1, day: '1', week: 1, block: 'basis', warmupDone: [], notes: `Einheit ${i + 1}`, complaints: { level: 0, text: '' }, entries: [entry], prescription: [], finished: true })
    }
    await old.table('bodyweights').bulkAdd([{ date: '2026-11-23', kg: 56 }, { date: '2026-11-30', kg: 56.4 }])
    await old.table('schedule').add({ date: '2026-11-24', kind: 'tag3' })
    old.close()

    // jetzt mit dem neuen Code öffnen (Version 2 inkl. Migration)
    const { db, ensureInit } = await import('./db')
    await ensureInit()
    expect(db.verno).toBe(2)
    expect(await db.sessions.count()).toBe(3)
    expect((await db.sessions.toArray()).map((s) => s.notes)).toEqual(['Einheit 1', 'Einheit 2', 'Einheit 3'])
    expect((await db.sessions.toArray())[0].entries[0].sets[0]).toEqual({ weight: 60, reps: 6, rir: 2, done: true })
    expect(await db.bodyweights.count()).toBe(2)
    expect((await db.plans.get(1))!.name).toBe('Mein Plan')
    expect(await db.cycles.count()).toBe(1)
    expect((await db.schedule.get('2026-11-24'))!.kind).toBe('tag3')

    // bestehende Einstellungen unverändert, neue Felder mit Standardwerten ergänzt
    const s = (await db.settings.get('main'))!
    expect(s).toMatchObject({ goalKg: 58, heightCm: 165, profileKg: 57, startDate: '2026-11-23' })
    expect(s).toMatchObject({ barKg: 20, proteinGoal: 105, kcalGoal: 2100, warmupOff: [] })
    expect(s.plates).toEqual([25, 20, 15, 10, 5, 2.5, 1.25])
    expect(s.favorites).toHaveLength(8)
    expect(s.favorites[0]).toMatchObject({ name: 'Skyr 250 g', protein: 28 })

    // neue Tabelle ist nutzbar
    expect(await db.food.count()).toBe(0)
    await db.food.add({ date: '2026-11-30', name: 'Skyr 250 g', protein: 28 })
    expect(await db.food.count()).toBe(1)
  })
})
