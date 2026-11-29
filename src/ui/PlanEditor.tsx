import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { applyAlternative, restoreOriginal } from '../data/alternatives'
import { db, savePlanVersion, saveTemplate } from '../data/db'
import { nameOf, type LibExercise } from '../data/library'
import { DAY_TITLES } from '../data/plan'
import { fmt } from '../logic/progression'
import { groupLetter, isJoined, normalizeSupersets, setJoin } from '../logic/superset'
import { DAY_IDS, type DayId, type Plan, type PlanExercise } from '../logic/types'
import { AltSheet } from './AltSheet'
import { ExerciseSheet } from './ExerciseSheet'
import { useLibrary } from './useLibrary'
import { Sheet, Stepper } from './common'
import { Icon } from './icons'

function fromLib(l: LibExercise, day: DayId): PlanExercise {
  return {
    pid: `d${day}-${Date.now().toString(36)}`, exId: l.id, name: nameOf(l),
    sets: 3, repMin: 8, repMax: 10, rpe: 8, rest: 90, inc: 2.5,
  }
}

/** „A1“, „B2“ …: Buchstabe der Supersatz-Gruppe und Position darin */
function ssTag(list: PlanExercise[], i: number): string {
  const ids: string[] = []
  list.forEach((e) => { if (e.superset && !ids.includes(e.superset)) ids.push(e.superset) })
  const g = list[i].superset!
  const pos = list.slice(0, i).filter((e) => e.superset === g).length
  return `${groupLetter(ids.indexOf(g))}${pos + 1}`
}

export function PlanEditor() {
  const active = useLiveQuery(async () => {
    const s = await db.settings.get('main')
    return s ? db.plans.get(s.activePlanId) : undefined
  })
  const settings = useLiveQuery(() => db.settings.get('main'))
  const allPlans = useLiveQuery(() => db.plans.toArray()) ?? []
  const lib = useLibrary()
  const [edited, setDraft] = useState<Plan | null>(null)
  const [tab, setTab] = useState<DayId | 'warm' | 'ver'>('1')
  const [edit, setEdit] = useState<{ day: DayId; i: number } | null>(null)
  const [swap, setSwap] = useState<{ day: DayId; i: number } | null>(null)
  const [browse, setBrowse] = useState<{ day: DayId; i: number } | null>(null)
  const [adding, setAdding] = useState<DayId | null>(null)
  const [addQ, setAddQ] = useState('')
  const [msg, setMsg] = useState('')

  // Entwurf entsteht erst bei der ersten Änderung; bis dahin wird der aktive Plan gezeigt
  const draft = edited ?? active ?? null
  const dirty = useMemo(
    () => !!draft && !!active && JSON.stringify({ d: draft.days, w: draft.warmup, n: draft.name }) !== JSON.stringify({ d: active.days, w: active.warmup, n: active.name }),
    [draft, active],
  )
  if (!draft || !settings) return <p className="muted">Lade …</p>
  const days = draft.days

  const mut = (fn: (p: Plan) => void) => setDraft((d) => { const n = structuredClone(d ?? active!); fn(n); return n })
  const cur = edit ? days[edit.day][edit.i] : null
  const setCur = (patch: Partial<PlanExercise>) => edit && mut((p) => { p.days[edit.day][edit.i] = { ...p.days[edit.day][edit.i], ...patch } })

  return (
    <>
      <h1>Plan bearbeiten</h1>
      <p className="muted">{draft.name} · Version {draft.version}</p>
      <div className="chips">
        {([...DAY_IDS.map((d) => [d, `Tag ${d}`]), ['warm', 'Aufwärmen'], ['ver', 'Versionen']] as [string, string][]).map(([k, l]) => (
          <button key={k} className={`chip ${tab === k ? 'on' : ''}`} onClick={() => setTab(k as DayId | 'warm' | 'ver')}>{l}</button>
        ))}
      </div>

      {(tab === '1' || tab === '2' || tab === '3') && (
        <>
          <p className="muted small" style={{ marginBottom: 0 }}>Tag {tab} · {DAY_TITLES[tab]}. Zwischen zwei Übungen kannst du einen Supersatz verbinden: Im Training wechseln sich die Übungen ab, die Pause startet erst nach der letzten.</p>
          {days[tab].map((e, i) => (
            <div key={e.pid}>
            <div className={`card ${e.superset ? 'in-super' : ''}`}>
              <div className="row spread">
                <div className="grow">
                  {e.superset && <span className="ss-tag">{ssTag(days[tab], i)}</span>}<b>{e.name}</b>
                  <div className="muted small">{e.sets} × {e.repMin === e.repMax ? e.repMin : `${e.repMin}–${e.repMax}`}{e.perSide ? '/Seite' : ''}{e.rpe ? ` · RPE ${fmt(e.rpe)}` : ''} · {e.rest} s{e.inc ? ` · +${fmt(e.inc)} kg` : ''}</div>
                  {e.orig && <div className="muted small">statt {e.orig.name}</div>}
                </div>
                <div className="row">
                  <button className="iconbtn" aria-label="nach oben" disabled={i === 0} onClick={() => mut((p) => { const l = p.days[tab]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; p.days[tab] = normalizeSupersets(l) })}><Icon name="up" /></button>
                  <button className="iconbtn" aria-label="nach unten" disabled={i === days[tab].length - 1} onClick={() => mut((p) => { const l = p.days[tab]; [l[i + 1], l[i]] = [l[i], l[i + 1]]; p.days[tab] = normalizeSupersets(l) })}><Icon name="down" /></button>
                </div>
              </div>
              <div className="row wrap" style={{ marginTop: 8 }}>
                <button className="btn xs" onClick={() => setEdit({ day: tab, i })}><Icon name="edit" size={14} /> Bearbeiten</button>
                <button className="btn xs" onClick={() => setSwap({ day: tab, i })}><Icon name="swap" size={14} /> Tauschen</button>
                <button className="btn xs ghost danger" onClick={() => confirm(`„${e.name}“ entfernen?`) && mut((p) => { p.days[tab].splice(i, 1); p.days[tab] = normalizeSupersets(p.days[tab]) })}>Entfernen</button>
              </div>
            </div>
            {i < days[tab].length - 1 && (
              <button
                className={`joinbtn ${isJoined(days[tab], i) ? 'on' : ''}`}
                aria-pressed={isJoined(days[tab], i)}
                onClick={() => mut((p) => { p.days[tab] = setJoin(p.days[tab], i, !isJoined(p.days[tab], i)) })}
              >
                <Icon name="link" size={14} /> {isJoined(days[tab], i) ? 'Supersatz lösen' : 'Mit nächster Übung als Supersatz verbinden'}
              </button>
            )}
            </div>
          ))}
          <button className="btn block" onClick={() => setAdding(tab)}>+ Übung hinzufügen</button>
        </>
      )}

      {tab === 'warm' && (
        <div className="card">
          {draft.warmup.map((w, i) => (
            <div className="row" key={w.id} style={{ marginBottom: 8 }}>
              <input type="text" value={w.text} aria-label={`Aufwärmpunkt ${i + 1}`} onChange={(e) => mut((p) => { p.warmup[i].text = e.target.value })} />
              <button className="iconbtn danger" aria-label="Punkt löschen" onClick={() => mut((p) => { p.warmup.splice(i, 1) })}><Icon name="trash" size={18} /></button>
            </div>
          ))}
          <button className="btn block" onClick={() => mut((p) => { p.warmup.push({ id: `w${Date.now()}`, text: 'Neuer Punkt' }) })}>+ Punkt</button>
        </div>
      )}

      {tab === 'ver' && (
        <>
          <p className="muted small">Jedes Speichern erzeugt eine neue Version. Frühere Einheiten behalten ihre Werte im Verlauf.</p>
          {[...allPlans].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((p) => (
            <div className="card" key={p.id}>
              <div className="row spread">
                <div className="grow"><b>{p.name}</b><div className="muted small">v{p.version} · {new Date(p.createdAt).toLocaleDateString('de-DE')}{p.template ? ' · Vorlage' : ''}</div></div>
                {p.id === settings.activePlanId ? <span className="badge ok">aktiv</span> : (
                  <button className="btn sm" onClick={async () => { await db.settings.update('main', { activePlanId: p.id! }); setDraft(null) }}>Aktivieren</button>
                )}
              </div>
            </div>
          ))}
        </>
      )}

      <div style={{ height: 80 }} />
      <div className="floatbar row">
        <button className="btn primary grow" disabled={!dirty} onClick={async () => {
          await savePlanVersion(draft)
          setDraft(null)
          setMsg('Als neue Version gespeichert.')
        }}>Speichern</button>
        <button className="btn" onClick={async () => {
          const n = prompt('Name der Vorlage?', `${draft.name} – Vorlage`)
          if (n) { await saveTemplate(draft, n); setMsg('Vorlage gespeichert.') }
        }}>Als Vorlage</button>
      </div>
      {msg && <div className="banner ok" onClick={() => setMsg('')}>{msg}</div>}

      {cur && edit && (
        <Sheet title={cur.name} onClose={() => setEdit(null)}>
          <label>Name</label>
          <input type="text" value={cur.name} onChange={(e) => setCur({ name: e.target.value })} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
            <Stepper label="Sätze" value={cur.sets} step={1} min={1} max={10} decimals={0} onChange={(v) => setCur({ sets: v })} />
            <Stepper label="Pause (s)" value={cur.rest} step={15} min={0} max={600} decimals={0} onChange={(v) => setCur({ rest: v })} />
            <Stepper label="Wdh. von" value={cur.repMin} step={1} min={1} decimals={0} onChange={(v) => setCur({ repMin: v, repMax: Math.max(v, cur.repMax) })} />
            <Stepper label="Wdh. bis" value={cur.repMax} step={1} min={1} decimals={0} onChange={(v) => setCur({ repMax: v, repMin: Math.min(v, cur.repMin) })} />
            <Stepper label="Ziel-RPE" value={cur.rpe ?? 8} step={0.5} min={5} max={10} onChange={(v) => setCur({ rpe: v })} />
            <Stepper label="Gewichtssprung (kg)" value={cur.inc} step={0.5} min={0} max={20} onChange={(v) => setCur({ inc: v })} />
            <Stepper label="Startgewicht (kg)" value={cur.startWeight ?? 0} step={2.5} min={0} max={500} onChange={(v) => setCur({ startWeight: v || undefined })} />
          </div>
          <label className="check"><input type="checkbox" checked={!!cur.perSide} onChange={(e) => setCur({ perSide: e.target.checked })} /><span style={{ color: 'var(--text)' }}>Übung pro Seite</span></label>
          <p className="muted small">Das Ziel-RIR kommt aus dem Block (Basis 2–3, Kraft 1–2, Deload 4). Gewichtssprung 0 = nur Wiederholungen steigern (z. B. Körpergewicht).</p>
          <button className="btn primary block" onClick={() => setEdit(null)}>Fertig</button>
        </Sheet>
      )}

      {swap && (
        <AltSheet
          ex={days[swap.day][swap.i]}
          allowPermanent
          planMode
          onClose={() => setSwap(null)}
          onMore={() => { setBrowse(swap); setSwap(null) }}
          onPick={({ alt }) => {
            mut((p) => {
              const old = p.days[swap.day][swap.i]
              p.days[swap.day][swap.i] = alt ? applyAlternative(old, alt) : restoreOriginal(old)
            })
            setSwap(null)
          }}
        />
      )}
      {browse && (
        <ExerciseSheet
          exId={days[browse.day][browse.i].exId}
          onClose={() => setBrowse(null)}
          pickLabel="Übernehmen"
          onPick={(l) => {
            mut((p) => {
              const old = restoreOriginal(p.days[browse.day][browse.i])
              p.days[browse.day][browse.i] = { ...old, exId: l.id, name: nameOf(l), orig: old, pid: `${old.pid}@${l.id}` }
            })
            setBrowse(null)
          }}
        />
      )}

      {adding && (
        <Sheet title="Übung hinzufügen" onClose={() => setAdding(null)}>
          <input type="search" placeholder="Suchen …" value={addQ} onChange={(e) => setAddQ(e.target.value)} />
          {lib.filter((l) => addQ.trim().length > 1 && (nameOf(l).toLowerCase().includes(addQ.toLowerCase()) || l.nameEn.toLowerCase().includes(addQ.toLowerCase()))).slice(0, 30).map((l) => (
            <div className="list-item row spread" key={l.id} onClick={() => { mut((p) => { p.days[adding].push(fromLib(l, adding)) }); setAdding(null); setAddQ('') }}>
              <span>{nameOf(l)}</span>
            </div>
          ))}
        </Sheet>
      )}
    </>
  )
}
