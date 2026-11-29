import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { db, today } from '../data/db'
import { monthGrid, shiftMonth } from '../logic/calendar'
import { parseDate } from '../logic/periodization'
import { describeSets, doneSets } from '../logic/progression'
import { dayOfKind } from '../logic/schedule'
import type { DayId, Session } from '../logic/types'
import { Sheet } from './common'
import { Icon } from './icons'
import { useSchedule } from './useSchedule'
import { go } from './util'

const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
const dmy = (d: string) => d.split('-').reverse().join('.')
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']

interface Dot { day: DayId; state: 'done' | 'planned' | 'missed' }

export function Calendar() {
  const state = useSchedule()
  const plan = useLiveQuery(async () => {
    const s = await db.settings.get('main')
    return s ? db.plans.get(s.activePlanId) : undefined
  })
  const t = today()
  const d0 = parseDate(t)
  const [ym, setYm] = useState({ year: d0.getFullYear(), month0: d0.getMonth() })
  const [sel, setSel] = useState<string | null>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  if (!state) return <p className="muted">Lade …</p>
  const { getKind, sessions } = state

  const byDate = new Map<string, Session[]>()
  for (const s of sessions) byDate.set(s.date, [...(byDate.get(s.date) ?? []), s])

  /** Punkte eines Tages: erledigte Einheiten (gefüllt), geplante oder begonnene ohne Abschluss (hohl) */
  const dots = (date: string): Dot[] => {
    const ss = byDate.get(date) ?? []
    const out: Dot[] = ss.map((s) => ({ day: s.day, state: s.finished ? 'done' : date < t ? 'missed' : 'planned' }))
    const planned = dayOfKind(getKind(date))
    if (planned && !ss.some((s) => s.day === planned)) out.push({ day: planned, state: date < t ? 'missed' : 'planned' })
    return out
  }

  const go1 = (delta: number) => setYm((c) => shiftMonth(c.year, c.month0, delta))
  const weeks = monthGrid(ym.year, ym.month0)
  const selSessions = sel ? (byDate.get(sel) ?? []).sort((a, b) => (a.id ?? 0) - (b.id ?? 0)) : []
  const selPlanned = sel ? dayOfKind(getKind(sel)) : null

  return (
    <>
      <div className="pagehead">
        <button className="iconbtn" aria-label="Zurück" onClick={() => go('/')}><Icon name="back" /></button>
        <div className="grow"><h1>Kalender</h1><div className="muted small">Erledigte und geplante Einheiten</div></div>
      </div>
      <div className="row spread" style={{ margin: '4px 0 8px' }}>
        <button className="iconbtn" aria-label="Vorheriger Monat" onClick={() => go1(-1)}><Icon name="back" /></button>
        <button className="btn ghost" onClick={() => setYm({ year: d0.getFullYear(), month0: d0.getMonth() })} aria-label="Zum aktuellen Monat"><b>{MONTHS[ym.month0]} {ym.year}</b></button>
        <button className="iconbtn" aria-label="Nächster Monat" onClick={() => go1(1)}><Icon name="back" style={{ transform: 'rotate(180deg)' }} /></button>
      </div>
      <div
        className="cal"
        onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }}
        onTouchEnd={(e) => {
          const s = touch.current
          touch.current = null
          if (!s) return
          const dx = e.changedTouches[0].clientX - s.x
          const dy = e.changedTouches[0].clientY - s.y
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go1(dx < 0 ? 1 : -1)
        }}
      >
        <div className="cal-head">{WD.map((w) => <span key={w}>{w}</span>)}</div>
        {weeks.map((w, i) => (
          <div className="cal-week" key={i}>
            {w.map(({ date, inMonth }) => {
              const ds = dots(date)
              return (
                <button
                  key={date} className={`cal-day ${inMonth ? '' : 'out'} ${date === t ? 'today' : ''} ${sel === date ? 'sel' : ''}`}
                  onClick={() => setSel(date)}
                  aria-label={`${dmy(date)}${ds.length ? ': ' + ds.map((x) => `Tag ${x.day} ${x.state === 'done' ? 'erledigt' : x.state === 'missed' ? 'nicht trainiert' : 'geplant'}`).join(', ') : ''}`}
                >
                  <span>{parseDate(date).getDate()}</span>
                  <span className="dots">{ds.map((x, k) => <i key={k} className={`dot d${x.day} ${x.state}`} />)}</span>
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <p className="muted small" style={{ textAlign: 'center' }}>Nach links oder rechts wischen wechselt den Monat.</p>
      <div className="legend">
        {(['1', '2', '3'] as DayId[]).map((d) => <span key={d}><i className={`dot d${d} done`} /> Tag {d}</span>)}
        <span><i className="dot d1 done" /> erledigt</span>
        <span><i className="dot d1 planned" /> geplant</span>
        <span><i className="dot d1 missed" /> nicht trainiert</span>
      </div>

      {sel && (
        <Sheet title={parseDate(sel).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })} onClose={() => setSel(null)}>
          {!selSessions.length && !selPlanned && <p className="muted">Pause – keine Einheit geplant.</p>}
          {selSessions.map((s) => (
            <div className="card" key={s.id} style={{ margin: '8px 0' }}>
              <div className="row spread">
                <b>Tag {s.day}{s.twoDay ? ' (2-Tage-Woche)' : ''}</b>
                <span className={`badge ${s.finished ? 'ok' : 'warn'}`}>{s.finished ? 'erledigt' : 'begonnen'}</span>
              </div>
              {s.entries.filter((e) => doneSets(e.sets).length).map((e) => (
                <div key={e.pid} className="small" style={{ marginTop: 4 }}>{e.name}: <span className="muted">{doneSets(e.sets).length} {doneSets(e.sets).length === 1 ? 'Satz' : 'Sätze'} · {describeSets(e.sets)}</span></div>
              ))}
              {!s.entries.some((e) => doneSets(e.sets).length) && <div className="muted small" style={{ marginTop: 4 }}>Keine Sätze geloggt.</div>}
              {s.notes && <div className="muted small" style={{ marginTop: 6 }}>„{s.notes}“</div>}
              <button className="btn sm block" style={{ marginTop: 10 }} onClick={() => go(`/workout/${s.id}`)}>{s.finished ? 'Einheit ansehen' : 'Einheit fortsetzen'}</button>
            </div>
          ))}
          {selPlanned && !selSessions.some((s) => s.day === selPlanned) && (
            <div className="card" style={{ margin: '8px 0' }}>
              <div className="row spread"><b>Tag {selPlanned}</b><span className="badge">{sel < t ? 'nicht trainiert' : 'geplant'}</span></div>
              {(plan?.days[selPlanned] ?? []).map((e) => (
                <div key={e.pid} className="small" style={{ marginTop: 4 }}>{e.name}: <span className="muted">{e.sets} × {e.repMin === e.repMax ? e.repMin : `${e.repMin}–${e.repMax}`}{e.perSide ? '/Seite' : ''}</span></div>
              ))}
            </div>
          )}
        </Sheet>
      )}
    </>
  )
}
