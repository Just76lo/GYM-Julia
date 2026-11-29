import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { applyAlternative, basePid, restoreOriginal } from '../data/alternatives'
import { db, finishSession, historyByPid, loadScheduleCtx, savePlanVersion } from '../data/db'
import { extrasFor } from '../data/plan'
import { normalizeSettings, type Settings } from '../data/settings'
import { weekGoal } from '../logic/goals'
import { blockInfo } from '../logic/periodization'
import { describeSets, doneSets, fmt } from '../logic/progression'
import { detectRecords } from '../logic/records'
import { mondayOf } from '../logic/schedule'
import { prescribeOne } from '../logic/session'
import { buildBlocks, groupLetter, roundSteps } from '../logic/superset'
import { hasWarmup, warmupSets } from '../logic/warmup'
import type { ExerciseLog, Plan, PlanExercise, Prescribed, Session, SetLog } from '../logic/types'
import { AltSheet, type AltChoice } from './AltSheet'
import { Confetti, RecordToast } from './Celebrate'
import { ExerciseSheet } from './ExerciseSheet'
import { PlateSheet } from './PlateSheet'
import { RestTimer, Stepper } from './common'
import { Icon } from './icons'
import { useLibrary } from './useLibrary'
import { go, nowMs, unlockAudio, useWakeLock, type TimerState } from './util'

const toLog = (p: Prescribed, s: Session): ExerciseLog => ({
  pid: p.pid, exId: p.exId, name: p.name, repMin: p.repMin, repMax: p.repMax, targetReps: p.reps, targetWeight: p.weight,
  reduced: p.reduced, block: s.block, perSide: p.perSide, sets: [], date: s.date,
})

/** Planübung, aus der ein Eintrag der Einheit entstanden ist (Zusatzübungen der 2-Tage-Woche inklusive) */
const planExerciseFor = (plan: Plan, s: Session, pid: string): { ex: PlanExercise; extra: boolean } | undefined => {
  const inPlan = (plan.days[s.day] ?? []).find((e) => basePid(e.pid) === basePid(pid))
  if (inPlan) return { ex: inPlan, extra: false }
  const extra = extrasFor(s.day, !!s.twoDay).find((e) => basePid(e.pid) === basePid(pid))
  return extra ? { ex: extra, extra: true } : undefined
}

type OnSet = (ei: number, j: number, patch: Partial<SetLog>) => void

export function Workout({ id }: { id: number }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [plan, setPlan] = useState<Plan>()
  const [settings, setSettings] = useState<Settings>()
  const [hist, setHist] = useState<Record<string, ExerciseLog[]>>({})
  const [timer, setTimer] = useState<TimerState | null>(null)
  const [demo, setDemo] = useState<string | null>(null)
  const [swapIdx, setSwapIdx] = useState<number | null>(null)
  const [showWarm, setShowWarm] = useState(true)
  const [saved, setSaved] = useState(false)
  const [goalReached, setGoalReached] = useState(false)
  const [plateW, setPlateW] = useState<number | null>(null)
  const [toast, setToast] = useState<{ name: string; lines: string[]; n: number } | null>(null)
  const latest = useRef<Session | null>(null)
  const lib = useLibrary()
  useWakeLock(!!session && !session.finished)

  useEffect(() => {
    let alive = true
    void (async () => {
      const s = (await db.sessions.get(id)) ?? null
      // Verlauf ohne diese Einheit selbst: Bestleistungen und „Zuletzt“ beziehen sich auf frühere Einheiten
      const [p, h, st] = await Promise.all([s ? db.plans.get(s.planId) : undefined, historyByPid(id), db.settings.get('main')])
      if (!alive) return
      latest.current = s
      setSession(s)
      setPlan(p)
      setHist(h)
      setSettings(st ? normalizeSettings(st) : undefined)
      if (s && s.warmupDone.length === (p?.warmup.length ?? 0) && s.warmupDone.length) setShowWarm(false)
    })()
    return () => { alive = false }
  }, [id])

  const clearToast = useCallback(() => setToast(null), [])

  /** Ändert die Einheit lokal und speichert sie sofort (kein Datenverlust beim Neuladen). */
  const update = (fn: (s: Session) => void) => {
    if (!latest.current) return
    const next = structuredClone(latest.current)
    fn(next)
    latest.current = next
    setSession(next)
    void db.sessions.put(next)
  }

  if (session === undefined) return <p className="muted">Lade …</p>
  if (!session) return <p>Einheit nicht gefunden. <a href="#/">Zurück</a></p>

  const blk = blockInfo(session.block)
  const rx = (pid: string) => session.prescription.find((p) => p.pid === pid)!
  const blocks = buildBlocks(session.entries.map((e) => rx(e.pid)?.superset))
  const bar = settings?.barKg ?? 20
  const platesAvail = settings?.plates ?? []
  const isBar = (exId: string) => lib.find((l) => l.id === exId)?.equipment === 'barbell'

  /** Pause in Sekunden nach diesem Satz, oder null (z. B. mitten in der Supersatz-Runde oder nach dem letzten Satz) */
  const restAfter = (s: Session, ei: number, j: number): number | null => {
    const block = blocks.find((b) => b.idxs.includes(ei))!
    const isLastBlock = block === blocks[blocks.length - 1]
    const rowsOf = (i: number) => Math.max(rx(s.entries[i].pid).sets, s.entries[i].sets.length)
    if (block.group) {
      const rows = block.idxs.map(rowsOf)
      const step = roundSteps(rows).find((st) => st.ex === block.idxs.indexOf(ei) && st.set === j)
      if (!step?.endsRound) return null
      if (isLastBlock && j >= Math.max(...rows) - 1) return null
      return Math.max(...block.idxs.map((i) => rx(s.entries[i].pid).rest))
    }
    if (isLastBlock && j >= rowsOf(ei) - 1) return null
    return rx(s.entries[ei].pid).rest
  }

  const onSet: OnSet = (ei, j, patch) => {
    const s = latest.current!
    const entry = s.entries[ei]
    const p = rx(entry.pid)
    const before = entry.sets[j]
    const justDone = !!patch.done && !before?.done
    if (justDone) {
      const prevSet = entry.sets[j - 1]
      const final: SetLog = {
        weight: before?.weight ?? prevSet?.weight ?? p.weight, reps: before?.reps ?? prevSet?.reps ?? p.reps,
        rir: before?.rir ?? prevSet?.rir ?? Math.ceil(p.targetRir), done: true, ...patch,
      }
      const prev = [...(hist[entry.pid] ?? []).flatMap((l) => l.sets), ...entry.sets.filter((_, k) => k !== j)]
      const hits = detectRecords(prev, final)
      if (hits.length) setToast({ name: p.name, lines: hits.map((h) => h.label), n: nowMs() })
      const rest = restAfter(s, ei, j)
      if (rest !== null) setTimer({ endsAt: nowMs() + rest * 1000, total: rest, label: p.name })
    }
    update((x) => {
      const e = x.entries[ei]
      while (e.sets.length <= j) {
        const prev = e.sets[e.sets.length - 1]
        e.sets.push({ weight: prev?.weight ?? p.weight, reps: prev?.reps ?? p.reps, rir: prev?.rir ?? Math.ceil(p.targetRir), done: false })
      }
      e.sets[j] = { ...e.sets[j], ...patch }
    })
    if (patch.done) unlockAudio()
  }

  const onWarm = (ei: number, k: number, v: boolean) =>
    update((x) => {
      const e = x.entries[ei]
      const arr = [...(e.warmupDone ?? [false, false, false])]
      arr[k] = v
      e.warmupDone = arr
    })

  const swap = async (i: number, { alt, permanent }: AltChoice) => {
    const s = latest.current!
    const entry = s.entries[i]
    if (!plan) return
    const found = planExerciseFor(plan, s, entry.pid)
    if (!found) return
    const base = found.ex
    if (doneSets(entry.sets).length && !confirm('Für diese Übung sind schon Sätze geloggt. Trotzdem tauschen?')) return
    const next = alt ? applyAlternative(base, alt) : restoreOriginal(base)
    const p = prescribeOne(next, { block: s.block, history: hist }, found.extra)
    update((x) => {
      x.prescription[i] = p
      x.entries[i] = toLog(p, x)
    })
    if (permanent && !found.extra) {
      const np = structuredClone(plan)
      np.days[s.day] = np.days[s.day].map((e) => (basePid(e.pid) === basePid(base.pid) ? next : e))
      const planId = await savePlanVersion(np)
      setPlan({ ...np, id: planId, version: np.version + 1 })
    }
    setSwapIdx(null)
  }

  const finish = async () => {
    const cur = latest.current!
    if (!doneSets(cur.entries.flatMap((e) => e.sets)).length && !confirm('Keine Sätze geloggt. Trotzdem abschließen?')) return
    const wasFinished = cur.finished
    const [others, sctx] = await Promise.all([db.sessions.toArray(), loadScheduleCtx()])
    const rest = others.filter((x) => x.id !== cur.id)
    const monday = mondayOf(cur.date)
    const was = weekGoal(sctx, rest, monday)
    await finishSession(cur)
    const done: Session = { ...cur, finished: true }
    latest.current = done
    setSession(done)
    const now = weekGoal(sctx, [...rest, done], monday)
    setGoalReached(!wasFinished && !was.met && now.met)
    setSaved(true)
    setTimer(null)
  }

  const swapFound = swapIdx !== null && plan ? planExerciseFor(plan, session, session.entries[swapIdx].pid) : undefined
  // Für die Anzeige: der aktuelle Stand dieser Einheit (evtl. nur heute getauscht)
  const swapShown = swapFound && swapIdx !== null
    ? (session.entries[swapIdx].exId === swapFound.ex.exId ? swapFound.ex : { ...swapFound.ex, exId: session.entries[swapIdx].exId, orig: swapFound.ex.orig ?? swapFound.ex })
    : undefined

  const shared = { bar, rx, hist, settings, isBar, onSet, onWarm, onDemo: setDemo, onSwap: setSwapIdx, onPlate: setPlateW }
  let letterNo = 0

  return (
    <>
      <div className="pagehead">
        <button className="iconbtn" aria-label="Zurück" onClick={() => go('/')}><Icon name="back" /></button>
        <div className="grow">
          <h1>Tag {session.day}</h1>
          <div className="muted small">
            {session.date.split('-').reverse().join('.')} · Woche {session.week} · {blk.label} · Ziel-RIR {blk.rirText}
          </div>
        </div>
        {session.finished && <span className="badge ok">abgeschlossen</span>}
      </div>
      {(session.twoDay || session.block === 'deload') && (
        <div className="chips" style={{ marginBottom: 6 }}>
          {session.twoDay && <span className="badge">2-Tage-Woche</span>}
          {session.block === 'deload' && <span className="badge warn">Leichte Woche – zählt nicht negativ</span>}
        </div>
      )}

      <section className="card">
        <button className="rowbtn" onClick={() => setShowWarm(!showWarm)}>
          <h3>Aufwärmen</h3>
          <span className="muted small">{session.warmupDone.length}/{plan?.warmup.length ?? 0}</span>
          <Icon name={showWarm ? 'up' : 'down'} size={18} />
        </button>
        {showWarm && plan?.warmup.map((w) => (
          <label key={w.id} className="check">
            <input
              type="checkbox"
              checked={session.warmupDone.includes(w.id)}
              onChange={(e) => update((s) => {
                s.warmupDone = e.target.checked ? [...s.warmupDone, w.id] : s.warmupDone.filter((x) => x !== w.id)
              })}
            />
            <span>{w.text}</span>
          </label>
        ))}
      </section>

      {blocks.map((b) =>
        b.group ? (
          <SuperCard key={`g-${b.idxs[0]}-${b.group}`} idxs={b.idxs} letter={groupLetter(letterNo++)} session={session} {...shared} />
        ) : (
          <ExerciseCard key={`${b.idxs[0]}-${session.entries[b.idxs[0]].pid}`} ei={b.idxs[0]} session={session} {...shared} />
        ),
      )}

      <section className="card">
        <h3>Beschwerden</h3>
        <p className="muted small">Schmerzen oder Unwohlsein heute? 0 = nichts, 10 = sehr stark. Bei anhaltenden Beschwerden lass dich ärztlich oder physiotherapeutisch beraten.</p>
        <div className="slider">
          <div className="row spread"><span>Stärke</span><b className={session.complaints.level >= 3 ? 'err' : ''}>{session.complaints.level}</b></div>
          <input
            type="range" min={0} max={10} step={1} value={session.complaints.level} aria-label="Stärke der Beschwerden"
            className={session.complaints.level >= 3 ? 'hot' : ''}
            onChange={(e) => update((s) => { s.complaints.level = Number(e.target.value) })}
          />
        </div>
        <input type="text" placeholder="Wo und was genau? (z. B. Knie links)" value={session.complaints.text} onChange={(e) => update((s) => { s.complaints.text = e.target.value })} />
      </section>

      <section className="card">
        <h3>Notizen</h3>
        <textarea value={session.notes} placeholder="Technik, Gefühl, Besonderheiten …" onChange={(e) => update((s) => { s.notes = e.target.value })} />
      </section>

      {saved ? (
        <div className="banner ok goal-banner">
          {goalReached && <Confetti />}
          <b>Einheit gespeichert.</b> Die Vorschläge für das nächste Mal werden aus deinen Werten berechnet.
          {goalReached && <div className="goal-win"><Icon name="trophy" size={18} /> Wochenziel erreicht!</div>}
          <button className="btn primary block" style={{ marginTop: 8 }} onClick={() => go('/')}>Fertig</button>
        </div>
      ) : (
        <button className="btn primary block" onClick={() => void finish()}>
          <Icon name="check" /> {session.finished ? 'Änderungen speichern' : 'Einheit abschließen'}
        </button>
      )}
      <button className="btn ghost danger block" style={{ marginTop: 10 }} onClick={async () => {
        if (confirm('Diese Einheit wirklich löschen?')) {
          await db.sessions.delete(id)
          go('/')
        }
      }}><Icon name="trash" size={18} /> Einheit löschen</button>

      <RestTimer timer={timer} onChange={setTimer} />
      {toast && <RecordToast key={toast.n} name={toast.name} lines={toast.lines} onDone={clearToast} />}
      {demo && <ExerciseSheet exId={demo} onClose={() => setDemo(null)} />}
      {plateW !== null && <PlateSheet weight={plateW} bar={bar} plates={platesAvail} onClose={() => setPlateW(null)} />}
      {swapShown && swapIdx !== null && (
        <AltSheet
          ex={swapShown}
          allowPermanent={!swapFound?.extra && !session.finished}
          onPick={(c) => void swap(swapIdx, c)}
          onClose={() => setSwapIdx(null)}
        />
      )}
    </>
  )
}

interface CardShared {
  session: Session
  bar: number
  settings?: Settings
  hist: Record<string, ExerciseLog[]>
  rx: (pid: string) => Prescribed
  isBar: (exId: string) => boolean
  onSet: OnSet
  onWarm: (ei: number, k: number, v: boolean) => void
  onDemo: (exId: string) => void
  onSwap: (ei: number) => void
  onPlate: (w: number) => void
}

/** Kopf einer Übung: Titel, Demo/Ausweichen, Begründung, Hinweise, letzte Leistung */
function ExerciseHead({ ei, tag, session, rx, hist, onDemo, onSwap }: Pick<CardShared, 'session' | 'rx' | 'hist' | 'onDemo' | 'onSwap'> & { ei: number; tag?: string }) {
  const entry = session.entries[ei]
  const p = rx(entry.pid)
  const prev = useMemo(() => [...(hist[entry.pid] ?? [])].reverse().find((l) => doneSets(l.sets).length), [hist, entry.pid])
  const range = p.repMin === p.repMax ? `${p.repMin}` : `${p.repMin}–${p.repMax}`
  const doneCount = doneSets(entry.sets).length
  return (
    <>
      <div className="row spread">
        <button className="titlebtn grow" onClick={() => onDemo(entry.exId)}>
          <h3>{tag && <span className="ss-tag">{tag}</span>}{p.name}{p.extra ? <span className="badge" style={{ marginLeft: 6 }}>Zusatz</span> : null}</h3>
          <div className="muted small">
            {p.sets} × {range}{p.perSide ? ' pro Seite' : ''}
            {p.rpe ? ` · RPE ${fmt(p.rpe)}` : ''} · {p.rest} s Pause
          </div>
        </button>
        <span className="muted small">{doneCount}/{p.sets}</span>
      </div>
      <div className="row" style={{ marginTop: 8, gap: 6 }}>
        <button className="btn xs" onClick={() => onDemo(entry.exId)}><Icon name="play" size={14} /> Demo</button>
        <button className="btn xs" onClick={() => onSwap(ei)}><Icon name="swap" size={14} /> Ausweichen</button>
      </div>
      <div className="reason">{p.reason}</div>
      {p.hints.map((h, i) => <div className="hint" key={i}>{h}</div>)}
      {prev && <div className="muted small" style={{ marginTop: 4 }}>Zuletzt: {describeSets(prev.sets)}</div>}
    </>
  )
}

/** Vorgeschlagene Aufwärmsätze (grau, zählen nicht für Fortschritt, Volumen, Rekorde, Muskeln) */
function WarmupRows({ ei, session, rx, settings, bar, isBar, onWarm, onPlate }: Pick<CardShared, 'session' | 'rx' | 'settings' | 'bar' | 'isBar' | 'onWarm' | 'onPlate'> & { ei: number }) {
  const entry = session.entries[ei]
  const p = rx(entry.pid)
  if (!hasWarmup(entry.exId, settings?.warmupOff ?? [])) return null
  const work = entry.sets[0]?.weight ?? p.weight
  const ws = warmupSets(work, bar)
  if (!ws.length) return null
  return (
    <div className="warmup" aria-label={`Aufwärmsätze ${p.name}`}>
      <div className="small muted">Aufwärmsätze <span className="muted-2">· zählen nicht für Fortschritt</span></div>
      {ws.map((w, k) => {
        const on = !!entry.warmupDone?.[k]
        return (
          <div key={k} className={`warmrow ${on ? 'on' : ''}`}>
            <span className="wno">W{k + 1}</span>
            <span className="grow">{fmt(w.weight)} kg × {w.reps} <span className="muted-2">({Math.round(w.pct * 100)} %)</span></span>
            {isBar(entry.exId) && <button className="plate-btn" aria-label={`Scheiben für ${fmt(w.weight)} kg`} onClick={() => onPlate(w.weight)}><Icon name="plate" size={16} /></button>}
            <button className={`donebtn mini ${on ? 'on' : ''}`} aria-label={`Aufwärmsatz ${k + 1} erledigt`} aria-pressed={on} onClick={() => onWarm(ei, k, !on)}><Icon name="check" size={18} /></button>
          </div>
        )
      })}
    </div>
  )
}

function SetRow({ ei, j, label, caption, session, rx, isBar, onSet, onPlate }: Pick<CardShared, 'session' | 'rx' | 'isBar' | 'onSet' | 'onPlate'> & { ei: number; j: number; label: string; caption?: string }) {
  const entry = session.entries[ei]
  const p = rx(entry.pid)
  const s = entry.sets[j]
  const prevSet = entry.sets[j - 1]
  const w = s?.weight ?? prevSet?.weight ?? p.weight
  const r = s?.reps ?? prevSet?.reps ?? p.reps
  const rir = s?.rir ?? prevSet?.rir ?? Math.ceil(p.targetRir)
  const done = !!s?.done
  return (
    <div className={`set ${done ? 'done' : ''}`}>
      {caption && <div className="set-caption"><b>{label}</b> {caption}</div>}
      <div className="setrow">
        <div className="setno">{label}</div>
        <Stepper
          label="kg" value={w} step={p.inc || 2.5} onChange={(v) => onSet(ei, j, { weight: v })}
          labelExtra={isBar(entry.exId) ? <button className="plate-btn" aria-label="Scheiben anzeigen" onClick={() => onPlate(w)}><Icon name="plate" size={16} /></button> : undefined}
        />
        <Stepper label="Wdh." value={r} step={1} decimals={0} onChange={(v) => onSet(ei, j, { reps: v })} />
        <button className={`donebtn ${done ? 'on' : ''}`} aria-label={`Satz ${label} erledigt`} aria-pressed={done} onClick={() => onSet(ei, j, { done: !done, weight: w, reps: r, rir })}><Icon name="check" size={22} /></button>
        <div className="rir">
          <span className="lbl">RIR</span>
          {[0, 1, 2, 3, 4, 5].map((v) => (
            <button key={v} className={rir === v ? 'on' : ''} aria-label={`RIR ${v}`} onClick={() => onSet(ei, j, { rir: v, weight: w, reps: r })}>{v}</button>
          ))}
        </div>
      </div>
    </div>
  )
}

function ExerciseCard({ ei, ...c }: CardShared & { ei: number }) {
  const entry = c.session.entries[ei]
  const p = c.rx(entry.pid)
  const rows = Math.max(p.sets, entry.sets.length)
  return (
    <section className={`card ex ${doneSets(entry.sets).length >= p.sets ? 'complete' : ''}`}>
      <ExerciseHead ei={ei} {...c} />
      <WarmupRows ei={ei} {...c} />
      {Array.from({ length: rows }, (_, j) => <SetRow key={j} ei={ei} j={j} label={String(j + 1)} {...c} />)}
      <button className="btn xs" style={{ marginTop: 10 }} onClick={() => c.onSet(ei, rows, {})}><Icon name="plus" size={14} /> Satz</button>
    </section>
  )
}

/** Supersatz: abwechselnd A1, A2, A1, A2 …; die Pause startet erst nach der letzten Übung der Runde */
function SuperCard({ idxs, letter, ...c }: CardShared & { idxs: number[]; letter: string }) {
  const rows = idxs.map((i) => Math.max(c.rx(c.session.entries[i].pid).sets, c.session.entries[i].sets.length))
  const steps = roundSteps(rows)
  const rounds = Math.max(...rows)
  const rest = Math.max(...idxs.map((i) => c.rx(c.session.entries[i].pid).rest))
  const total = idxs.reduce((a, i) => a + c.rx(c.session.entries[i].pid).sets, 0)
  const done = idxs.reduce((a, i) => a + doneSets(c.session.entries[i].sets).length, 0)
  return (
    <section className={`card ex super ${done >= total ? 'complete' : ''}`}>
      <div className="row spread">
        <h3><Icon name="link" size={16} style={{ verticalAlign: -2 }} /> Supersatz {letter}</h3>
        <span className="muted small">{done}/{total}</span>
      </div>
      <p className="muted small" style={{ margin: '2px 0 0' }}>Abwechselnd trainieren, die Pause ({rest} s) startet erst nach {letter}{idxs.length}.</p>
      {idxs.map((ei, k) => (
        <div className="ss-head" key={ei}>
          <ExerciseHead ei={ei} tag={`${letter}${k + 1}`} {...c} />
          <WarmupRows ei={ei} {...c} />
        </div>
      ))}
      {Array.from({ length: rounds }, (_, r) => (
        <div className="round" key={r}>
          <div className="round-title">Runde {r + 1}</div>
          {steps.filter((st) => st.set === r).map((st) => (
            <SetRow key={`${st.ex}-${r}`} ei={idxs[st.ex]} j={r} label={`${letter}${st.ex + 1}`} caption={c.rx(c.session.entries[idxs[st.ex]].pid).name} {...c} />
          ))}
        </div>
      ))}
      <button className="btn xs" style={{ marginTop: 10 }} onClick={() => idxs.forEach((ei, k) => c.onSet(ei, rows[k], {}))}><Icon name="plus" size={14} /> Runde</button>
    </section>
  )
}
