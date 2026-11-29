import { useState } from 'react'
import { applyWeek, resetDay, resetWeek, saveDefaultWeek, setDayKind } from '../data/db'
import { parseDate } from '../logic/periodization'
import { DAY_KINDS, WEEK_PRESETS, addDays, isTrainKind, kindOn, kindShort, twoDayOn, weekDates, type DayKind } from '../logic/schedule'
import { Sheet } from './common'
import { Icon } from './icons'
import type { ScheduleState } from './useSchedule'

const LABELS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
const fmtDay = (d: string) => `${parseDate(d).getDate()}.${parseDate(d).getMonth() + 1}.`

/** Wochenansicht Mo–So: pro Tag Tag 1, Tag 2, Tag 3 oder Pause, jede Woche einzeln änderbar */
export function WeekPlan({ state, today }: { state: ScheduleState; today: string }) {
  const { sctx, getKind, sessions } = state
  const [offset, setOffset] = useState(0)
  const [pick, setPick] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const dates = weekDates(addDays(today, offset * 7))
  const kinds = dates.map(getKind)
  const done = (d: string) => sessions.some((s) => s.date === d && s.finished)
  const isDefault = dates.every((d, i) => !sctx.overrides.has(d) && kinds[i] === kindOn({ ...sctx, overrides: new Map() }, d))
  const pickIdx = pick ? dates.indexOf(pick) : -1

  return (
    <>
      <div className="row spread" style={{ marginTop: 18, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0 }}>Wochenplan</h2>
        <div className="row">
          <button className="iconbtn" aria-label="Vorherige Woche" onClick={() => setOffset(offset - 1)}><Icon name="back" /></button>
          <button className="btn xs ghost" onClick={() => setOffset(0)} aria-label="Aktuelle Woche">{fmtDay(dates[0])}–{fmtDay(dates[6])}</button>
          <button className="iconbtn" aria-label="Nächste Woche" onClick={() => setOffset(offset + 1)}><Icon name="back" style={{ transform: 'rotate(180deg)' }} /></button>
        </div>
      </div>
      <div className="week" style={{ marginTop: 8 }}>
        {dates.map((d, i) => {
          const k = kinds[i]
          const edited = sctx.overrides.has(d)
          const two = twoDayOn(sctx, d)
          return (
            <button
              key={d}
              onClick={() => setPick(d)}
              aria-label={`${LABELS[i]} ${fmtDay(d)}: ${kindShort(k)}${two ? ' mit Zusatzübungen' : ''}`}
              className={`day ${d === today ? 'today' : ''} ${isTrainKind(k) ? 'gym' : ''} ${done(d) ? 'done' : ''}`}
            >
              <b>{LABELS[i]}</b>
              <span>{fmtDay(d)}</span>
              <span className="kind">{kindShort(k)}</span>
              {two && <span className="plus">+2 Üb.</span>}
              {done(d) ? <Icon name="check" size={14} /> : edited ? <span aria-label="geändert">●</span> : null}
            </button>
          )
        })}
      </div>
      <p className="muted small">Tag antippen und Tag 1, 2, 3 oder Pause wählen. ● = diese Woche geändert, jede Woche lässt sich einzeln anpassen.</p>

      <div className="chips" style={{ marginTop: 8 }}>
        <button className="chip" disabled={isDefault} onClick={async () => { await resetWeek(dates[0]); setMsg('Standardwoche eingetragen.') }}>Standardwoche</button>
        {WEEK_PRESETS.map((p) => (
          <button key={p.id} className="chip" onClick={async () => { await applyWeek(dates[0], p.week, !!p.twoDay); setMsg(`${p.label}: ${p.description}.`) }}>{p.label}</button>
        ))}
      </div>
      <div className="row wrap" style={{ marginTop: 8 }}>
        <button className="btn sm" onClick={async () => { await saveDefaultWeek(kinds); await resetWeek(dates[0]); setMsg('Als neue Standardwoche gespeichert.') }}>Als Standardwoche speichern</button>
      </div>
      {msg && <div className="banner ok" style={{ marginTop: 8 }} onClick={() => setMsg('')}>{msg}</div>}

      {pick && pickIdx >= 0 && (
        <Sheet title={`${LABELS[pickIdx]} ${fmtDay(pick)}`} onClose={() => setPick(null)}>
          <div className="chips">
            {DAY_KINDS.map((k) => (
              <button
                key={k.id}
                className={`chip ${kinds[pickIdx] === k.id ? 'on' : ''}`}
                onClick={async () => { await setDayKind(pick, k.id as DayKind); setPick(null) }}
              >{k.label}</button>
            ))}
          </div>
          {sctx.overrides.has(pick) && (
            <button className="btn block ghost" style={{ marginTop: 12 }} onClick={async () => { await resetDay(pick); setPick(null) }}>Auf Standard zurücksetzen</button>
          )}
          {twoDayOn(sctx, pick) && <p className="muted small">Dieser Tag gehört zur 2-Tage-Woche und hat zwei Zusatzübungen. Wenn du den Tag änderst, entfallen sie.</p>}
        </Sheet>
      )}
    </>
  )
}
