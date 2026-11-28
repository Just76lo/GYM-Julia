import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db } from '../data/db'
import { bestE1rm, describeSets, doneSets, fmt, volume } from '../logic/progression'
import type { ExerciseLog, Session } from '../logic/types'
import { chartColors, useTheme } from './theme'

type Metric = 'weight' | 'e1rm' | 'volume'

export function Chart({ data, unit, color }: { data: { x: string; y: number }[]; unit: string; color?: string }) {
  const c = chartColors(useTheme())
  if (data.length < 2) return <p className="muted">Mindestens 2 Datenpunkte nötig für ein Diagramm.</p>
  return (
    <div className="chartbox">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ left: -10, right: 10, top: 8 }}>
          <CartesianGrid stroke={c.grid} strokeDasharray="3 3" />
          <XAxis dataKey="x" stroke={c.axis} fontSize={11} />
          <YAxis stroke={c.axis} fontSize={11} domain={['auto', 'auto']} />
          <Tooltip contentStyle={{ background: c.tipBg, border: `1px solid ${c.tipBorder}`, color: c.tipText }} formatter={(v) => [`${fmt(Number(v))} ${unit}`, '']} />
          <Line type="monotone" dataKey="y" stroke={color ?? c.line} strokeWidth={2.5} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

const short = (d: string) => d.slice(5).split('-').reverse().join('.')

export function History() {
  const sessions = (useLiveQuery(() => db.sessions.toArray()) ?? []).filter((s) => s.finished).sort((a, b) => a.date.localeCompare(b.date))
  const [pid, setPid] = useState<string>('')
  const [metric, setMetric] = useState<Metric>('e1rm')
  const [openSession, setOpenSession] = useState<Session | null>(null)

  const exercises = useMemo(() => {
    const m = new Map<string, string>()
    for (const s of sessions) for (const e of s.entries) if (doneSets(e.sets).length) m.set(e.pid, e.name)
    return [...m.entries()]
  }, [sessions])
  const cur = pid || exercises[0]?.[0] || ''
  const logs: (ExerciseLog & { date: string })[] = sessions.flatMap((s) =>
    s.entries.filter((e) => e.pid === cur && doneSets(e.sets).length).map((e) => ({ ...e, date: s.date })),
  )
  const hasWeight = logs.some((l) => doneSets(l.sets).some((s) => s.weight > 0))
  const m: Metric = hasWeight ? metric : 'weight'
  const data = logs.map((l) => ({
    x: short(l.date),
    y: !hasWeight ? Math.max(...doneSets(l.sets).map((s) => s.reps)) : m === 'e1rm' ? bestE1rm(l.sets) : m === 'volume' ? volume(l.sets) : Math.max(...doneSets(l.sets).map((s) => s.weight)),
  }))
  const metricLabel = !hasWeight ? 'Wiederholungen (beste)' : { weight: 'Gewicht (kg)', e1rm: 'Geschätztes 1RM (kg)', volume: 'Volumen (kg)' }[m]

  return (
    <>
      <h1>Verlauf</h1>
      {!exercises.length ? (
        <p className="muted">Noch keine abgeschlossenen Einheiten. Nach der ersten Einheit erscheinen hier Diagramme.</p>
      ) : (
        <>
          <select value={cur} onChange={(e) => setPid(e.target.value)} aria-label="Übung">
            {exercises.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
          {hasWeight && (
            <div className="chips" style={{ marginTop: 10 }}>
              {(['e1rm', 'weight', 'volume'] as Metric[]).map((x) => (
                <button key={x} className={`chip ${metric === x ? 'on' : ''}`} onClick={() => setMetric(x)}>{{ e1rm: '1RM (Epley)', weight: 'Gewicht', volume: 'Volumen' }[x]}</button>
              ))}
            </div>
          )}
          <div className="card">
            <b>{metricLabel}</b>
            <Chart data={data} unit={hasWeight ? 'kg' : 'Wdh.'} />
          </div>
          <h2>Letzte Leistungen</h2>
          <div className="card">
            {[...logs].reverse().slice(0, 12).map((l, i) => (
              <div key={i} className="list-item">
                <div className="row spread"><b>{l.date.split('-').reverse().join('.')}</b>{l.reduced && <span className="badge warn">reduziert</span>}</div>
                <div className="muted small">{describeSets(l.sets)}</div>
              </div>
            ))}
          </div>
        </>
      )}

      <h2>Einheiten</h2>
      <div className="card">
        {!sessions.length && <p className="muted">Noch nichts.</p>}
        {[...sessions].reverse().map((s) => (
          <div key={s.id} className="list-item" onClick={() => setOpenSession(openSession?.id === s.id ? null : s)}>
            <div className="row spread">
              <b>{s.date.split('-').reverse().join('.')} · Tag {s.day}</b>
              <span className="muted small">Woche {s.week}{s.twoDay ? ' · 2-Tage-Woche' : ''}</span>
            </div>
            {openSession?.id === s.id && (
              <div className="small" style={{ marginTop: 6 }}>
                {s.entries.filter((e) => doneSets(e.sets).length).map((e) => <div key={e.pid}>{e.name}: <span className="muted">{describeSets(e.sets)}</span></div>)}
                {(s.complaints.level > 0 || s.complaints.text) && (
                  <div className="hint">Beschwerden {s.complaints.level}/10{s.complaints.text ? `: ${s.complaints.text}` : ''}</div>
                )}
                {s.notes && <div className="muted">„{s.notes}“</div>}
                <button className="btn sm" style={{ marginTop: 8 }} onClick={(e) => { e.stopPropagation(); location.hash = `/workout/${s.id}` }}>Bearbeiten</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  )
}
