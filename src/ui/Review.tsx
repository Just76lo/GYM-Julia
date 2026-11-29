import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db, startNewCycle, today } from '../data/db'
import { normalizeSettings } from '../data/settings'
import { isoDate, parseDate } from '../logic/periodization'
import { fmt } from '../logic/progression'
import { analyzeCycle } from '../logic/stats'
import { buildSummary } from '../logic/summary'
import { Icon } from './icons'
import { copyText, go } from './util'

export function Review() {
  const settings = useLiveQuery(() => db.settings.get('main'))
  const cycles = useLiveQuery(() => db.cycles.toArray()) ?? []
  const [cid, setCid] = useState<number | null>(null)
  const cycleId = cid ?? settings?.cycleId ?? 0
  const data = useLiveQuery(async () => {
    if (!cycleId || !settings) return null
    const [sessions, bw, cyc] = await Promise.all([db.sessions.where('cycleId').equals(cycleId).toArray(), db.bodyweights.toArray(), db.cycles.get(cycleId)])
    const plan = (await db.plans.get(sessions[0]?.planId ?? cyc?.planId ?? settings.activePlanId)) ?? (await db.plans.get(settings.activePlanId))
    return { sessions, bw, plan: plan!, cyc: cyc! }
  }, [cycleId, settings?.activePlanId])
  const [msg, setMsg] = useState('')
  const [startDate, setStartDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7))
    return isoDate(d)
  })

  const computed = useMemo(() => {
    if (!data || !settings) return null
    const bw = data.bw.filter((b) => b.date >= data.cyc.startDate)
    return { report: analyzeCycle(data.sessions, bw, settings.goalKg), bw }
  }, [data, settings])

  if (!data || !settings || !computed) return <p className="muted">Lade …</p>
  const { report, bw } = computed
  const isCurrent = cycleId === settings.cycleId

  return (
    <>
      <h1>Auswertung</h1>
      <select value={cycleId} onChange={(e) => setCid(Number(e.target.value))} aria-label="Zyklus">
        {cycles.map((c) => <option key={c.id} value={c.id}>Zyklus ab {c.startDate.split('-').reverse().join('.')}{c.id === settings.cycleId ? ' (aktuell)' : ''}</option>)}
      </select>
      <p className="muted">{report.sessionsDone} abgeschlossene Einheiten in diesem Zyklus</p>

      <h2>Fortschritt pro Übung</h2>
      <div className="card scroll-x">
        {!report.stats.length ? <p className="muted">Noch keine regulären Einheiten. Nach den ersten Trainings erscheint hier dein Fortschritt.</p> : (
          <table>
            <thead><tr><th>Übung</th><th>Start</th><th>Jetzt</th><th></th></tr></thead>
            <tbody>
              {report.stats.map((s) => (
                <tr key={s.pid}>
                  <td>{s.name}</td>
                  <td>{fmt(s.firstE1rm, 0)} kg</td>
                  <td>{fmt(s.lastE1rm, 0)} kg</td>
                  <td>{s.stagnant ? <span className="badge warn">Stagnation</span> : s.good ? <span className="badge ok">↗︎</span> : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="muted small">Geschätztes 1RM nach Epley (Einheiten ohne bewusste Reduktion). Bei Körpergewichtsübungen: beste Wiederholungszahl. Stagnation = 3 Einheiten ohne neuen Bestwert.</p>
      </div>

      <h2>Körpergewicht & Beschwerden</h2>
      <div className="card">
        <p>{report.bodyFirst ? `Wochenschnitt ${fmt(report.bodyFirst)} → ${fmt(report.bodyLast ?? 0)} kg${report.goal ? ` (Ziel ${fmt(report.goal)} kg)` : ''}` : 'Keine Körpergewichtsdaten in diesem Zyklus.'} · {bw.length} {bw.length === 1 ? 'Eintrag' : 'Einträge'}</p>
        <p>Stärkste Beschwerden: {report.maxComplaint}/10</p>
      </div>

      <h2>Zusammenfassung</h2>
      <button className="btn block" onClick={async () => {
        const food = await db.food.toArray()
        const text = buildSummary(data.plan, data.sessions, bw, report, data.cyc.startDate, { food, goal: normalizeSettings(settings).proteinGoal, today: today() })
        setMsg((await copyText(text)) ? 'Zusammenfassung in die Zwischenablage kopiert.' : 'Kopieren nicht möglich.')
      }}><Icon name="copy" /> Zusammenfassung kopieren</button>
      {msg && <div className="banner ok" style={{ marginTop: 8 }}>{msg}</div>}

      {isCurrent && (
        <>
          <h2>Neuer Zyklus</h2>
          <div className="card">
            <p className="muted small">Startet bei Woche 1 mit dem aktiven Plan. Startgewichte werden aus deinem letzten geschätzten 1RM berechnet.</p>
            <label>Startdatum (am besten ein Montag)</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <button className="btn primary block" style={{ marginTop: 10 }} disabled={!startDate || Number.isNaN(parseDate(startDate).getTime())} onClick={async () => {
              if (!confirm('Neuen 12-Wochen-Zyklus starten?')) return
              await startNewCycle(startDate)
              go('/')
            }}>Neuen Zyklus starten</button>
          </div>
        </>
      )}
    </>
  )
}
