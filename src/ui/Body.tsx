import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db, today } from '../data/db'
import { weeklyAverages } from '../logic/bodyweight'
import { fmt } from '../logic/progression'
import { Stepper } from './common'
import { Icon } from './icons'
import { chartColors, useTheme } from './theme'

export function Body() {
  const entries = (useLiveQuery(() => db.bodyweights.toArray()) ?? []).sort((a, b) => a.date.localeCompare(b.date))
  const settings = useLiveQuery(() => db.settings.get('main'))
  const c = chartColors(useTheme())
  const goal = settings?.goalKg
  const [date, setDate] = useState(today())
  const last = entries[entries.length - 1]
  const [kg, setKg] = useState<number | null>(null)
  const [goalDraft, setGoalDraft] = useState<number | null>(null)
  const val = kg ?? last?.kg ?? settings?.profileKg ?? 56
  const avgs = weeklyAverages(entries)
  const cur = avgs[avgs.length - 1]
  const data = avgs.map((a) => ({ x: a.weekStart.slice(5).split('-').reverse().join('.'), y: Math.round(a.avg * 10) / 10 }))
  const g = goalDraft ?? goal ?? Math.round((cur?.avg ?? val) * 2) / 2
  const diff = goal && cur ? cur.avg - goal : null

  return (
    <>
      <h1>Körpergewicht</h1>
      <p className="muted">
        {goal ? `Ziel: ${fmt(goal)} kg` : 'Noch kein Ziel festgelegt'}
        {cur ? ` · aktueller Wochenschnitt ${fmt(cur.avg)} kg` : ''}
        {diff !== null && Math.abs(diff) >= 0.05 ? ` (${diff > 0 ? 'noch ' + fmt(diff) + ' kg runter' : 'noch ' + fmt(-diff) + ' kg rauf'})` : diff !== null ? ' – Ziel erreicht' : ''}
      </p>

      <div className="card">
        <label>Datum</label>
        <input type="date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <div style={{ marginTop: 12 }}>
          <Stepper label="Gewicht (kg)" value={val} step={0.1} min={30} max={200} onChange={setKg} />
        </div>
        <button className="btn primary block" style={{ marginTop: 12 }} onClick={async () => {
          await db.bodyweights.put({ date, kg: Math.round(val * 10) / 10 })
          setKg(null)
        }}>Speichern</button>
      </div>

      <h2>Mein Ziel</h2>
      <div className="card">
        <Stepper label="Ziel-Körpergewicht (kg)" value={g} step={0.5} min={30} max={200} onChange={setGoalDraft} />
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn grow primary" onClick={async () => { await db.settings.update('main', { goalKg: Math.round(g * 10) / 10 }); setGoalDraft(null) }}>Ziel speichern</button>
          {goal !== undefined && <button className="btn" onClick={async () => { await db.settings.update('main', { goalKg: undefined }); setGoalDraft(null) }}>Kein Ziel</button>}
        </div>
      </div>

      <h2>Wochendurchschnitt</h2>
      <div className="card">
        {data.length < 2 ? <p className="muted">Ab 2 Wochen mit Einträgen erscheint der Verlauf.</p> : (
          <div className="chartbox">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ left: -10, right: 10, top: 8 }}>
                <CartesianGrid stroke={c.grid} strokeDasharray="3 3" />
                <XAxis dataKey="x" stroke={c.axis} fontSize={11} />
                <YAxis stroke={c.axis} fontSize={11} domain={goal ? [(m: number) => Math.floor(Math.min(m, goal) - 1), (m: number) => Math.ceil(Math.max(m, goal) + 1)] : ['auto', 'auto']} />
                <Tooltip contentStyle={{ background: c.tipBg, border: `1px solid ${c.tipBorder}`, color: c.tipText }} formatter={(v) => [`${v} kg`, 'Ø Woche']} />
                {goal && <ReferenceLine y={goal} stroke={c.warn} strokeDasharray="5 4" label={{ value: `Ziel ${fmt(goal)}`, fill: c.warn, fontSize: 11 }} />}
                <Line type="monotone" dataKey="y" stroke={c.blue} strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <h2>Einträge</h2>
      <div className="card">
        {!entries.length && <p className="muted">Noch keine Einträge.</p>}
        {[...entries].reverse().slice(0, 30).map((e) => (
          <div key={e.date} className="list-item row spread">
            <span>{e.date.split('-').reverse().join('.')}</span>
            <b>{fmt(e.kg)} kg</b>
            <button className="iconbtn danger" aria-label={`Eintrag vom ${e.date.split('-').reverse().join('.')} löschen`} onClick={() => db.bodyweights.delete(e.date)}><Icon name="trash" size={18} /></button>
          </div>
        ))}
      </div>
    </>
  )
}
