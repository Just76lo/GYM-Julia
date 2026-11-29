import { useState } from 'react'
import { activeSessionFor, createSession, setDayKind, today } from '../data/db'
import { BLOCKS, CYCLE_WEEKS, blockForWeek, parseDate, weekOfCycle } from '../logic/periodization'
import { dayOfKind, kindLabel, kindOfDay, nextDueDay, ROTATION, twoDayOn } from '../logic/schedule'
import { DAY_TITLES } from '../data/plan'
import { Icon } from './icons'
import { go, unlockAudio } from './util'
import { ProteinCard } from './Protein'
import { streak, weekGoal } from '../logic/goals'
import { mondayOf } from '../logic/schedule'
import { normalizeSettings } from '../data/settings'
import { NutritionCard as Nutrition } from './Nutrition'
import { useSchedule } from './useSchedule'
import { WeekPlan } from './WeekPlan'
import type { DayId } from '../logic/types'

export function Today() {
  const state = useSchedule()
  const [busy, setBusy] = useState(false)
  if (!state) return <p className="muted">Lade …</p>

  const { settings: rawSettings, sctx, getKind, sessions } = state
  const settings = normalizeSettings(rawSettings)
  const t = today()
  const kind = getKind(t)
  const day = dayOfKind(kind)
  const twoDay = twoDayOn(sctx, t)

  const cycleWeek = weekOfCycle(settings.startDate, t)
  const block = blockForWeek(Math.min(CYCLE_WEEKS, Math.max(1, cycleWeek)))
  const finishedCycle = cycleWeek > CYCLE_WEEKS
  const notStarted = cycleWeek < 1
  const blocked = busy || finishedCycle || notStarted
  const goal = weekGoal(sctx, sessions, mondayOf(t))
  const streakN = streak(sctx, sessions, t)

  const sessionToday = (d: DayId) => sessions.find((s) => s.cycleId === settings.cycleId && s.date === t && s.day === d)
  const suggestion = nextDueDay(sessions.filter((s) => s.finished))
  const startLabel = (d: DayId) => {
    const ex = sessionToday(d)
    return ex ? (ex.finished ? 'Einheit ansehen' : 'Einheit fortsetzen') : `Tag ${d} starten`
  }

  const start = async (d: DayId) => {
    if (busy) return
    const existing = await activeSessionFor(settings.cycleId, t, d)
    if (existing) return go(`/workout/${existing.id}`)
    setBusy(true)
    unlockAudio()
    try {
      const s = await createSession({ date: t, day: d })
      go(`/workout/${s.id}`)
    } finally {
      setBusy(false)
    }
  }

  /** „Heute trainieren“: die nächste fällige Einheit für heute eintragen und starten */
  const trainToday = async () => {
    if (kind !== kindOfDay(suggestion)) await setDayKind(t, kindOfDay(suggestion))
    await start(suggestion)
  }

  return (
    <>
      <h1>Heute</h1>
      <p className="muted">{parseDate(t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</p>

      {finishedCycle ? (
        <div className="banner ok">
          Zyklus abgeschlossen (12 Wochen). Wirf einen Blick auf deine Auswertung und starte einen neuen Zyklus.
          <div style={{ marginTop: 8 }}><button className="btn primary" onClick={() => go('/review')}>Zur Auswertung</button></div>
        </div>
      ) : notStarted ? (
        <div className="banner info">Dein Programm beginnt am {parseDate(settings.startDate).toLocaleDateString('de-DE')} (Startdatum unter „Mehr“ änderbar).</div>
      ) : (
        <div className="card">
          <div className="row spread">
            <div><b>Woche {cycleWeek} von {CYCLE_WEEKS}</b><div className="muted small">Block: {block.label} · Ziel-RIR {block.rirText}</div></div>
            <span className="badge ok">{block.label}</span>
          </div>
          <div className="row" style={{ marginTop: 8, gap: 3 }}>
            {BLOCKS.map((b) => (
              <div key={b.id} style={{ flex: b.weeks[1] - b.weeks[0] + 1, height: 6, borderRadius: 3, background: b.id === block.id ? 'var(--accent)' : 'var(--line)' }} />
            ))}
          </div>
          <p className="muted small" style={{ marginBottom: 0 }}>{block.hint}</p>
        </div>
      )}

      <div className="card hl">
        <div className="muted small">Heute geplant</div>
        <h3>{kindLabel(kind)}</h3>
        {day ? (
          <>
            {twoDay && <p className="muted small">2-Tage-Woche: heute zusätzlich {day === '1' ? 'Bankdrücken und Latzug' : 'Kabelrudern und KH-Schulterdrücken'}.</p>}
            <button className="btn primary block" disabled={blocked} onClick={() => void start(day)}>{startLabel(day)}</button>
          </>
        ) : (
          <p className="muted">Pause: locker bewegen, Spaziergang, gut schlafen und genug essen.</p>
        )}
      </div>

      <div className="card">
        <div className="row spread">
          <div>
            <b>Heute trainieren</b>
            <div className="muted small">Fällig: Tag {suggestion} · {DAY_TITLES[suggestion]} (Reihenfolge 1 → 2 → 3). Wird für heute eingetragen.</div>
          </div>
          <button className="btn sm primary" disabled={blocked} onClick={() => void trainToday()}>Tag {suggestion}</button>
        </div>
        <div className="row wrap" style={{ marginTop: 8 }}>
          <span className="muted small">Lieber einen anderen Tag?</span>
          {ROTATION.filter((d) => d !== suggestion).map((d) => (
            <button key={d} className="btn sm" disabled={blocked} onClick={() => void start(d)}>Tag {d}</button>
          ))}
        </div>
      </div>

      <GoalCard goal={goal} streakN={streakN} />

      <h2>Protein</h2>
      <ProteinCard s={settings} />

      <WeekPlan state={state} today={t} />
      <h2>Ernährung</h2>
      <Nutrition s={settings} />
    </>
  )
}

/** Wochenziel („2 von 3 Einheiten“) und Streak (Wochen in Folge) */
function GoalCard({ goal, streakN }: { goal: { target: number; done: number; met: boolean }; streakN: number }) {
  return (
    <div className={`card goal ${goal.met ? 'met' : ''}`}>
      <div className="row spread">
        <div>
          <b>Wochenziel</b>
          <div className="muted small">
            {goal.target === 0 ? 'Diese Woche ist keine Einheit geplant.' : goal.met ? `Erreicht: ${goal.done} von ${goal.target} Einheiten` : `${goal.done} von ${goal.target} Einheiten`}
          </div>
        </div>
        <button className="btn xs" onClick={() => go('/calendar')}><Icon name="calendar" size={14} /> Kalender</button>
      </div>
      {goal.target > 0 && (
        <div className="goal-dots" aria-hidden="true">
          {Array.from({ length: Math.max(goal.target, goal.done) }, (_, i) => <span key={i} className={i < goal.done ? 'on' : ''} />)}
        </div>
      )}
      <div className="streak"><Icon name="flame" size={18} /> {streakN === 1 ? '1 Woche' : `${streakN} Wochen`} in Folge{streakN === 0 ? ' – starte deine Serie mit dem Wochenziel' : ''}</div>
    </div>
  )
}
