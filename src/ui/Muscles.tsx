import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db, today } from '../data/db'
import { MUSCLE_GROUPS, muscleStatus, muscleTotals, type MuscleInfo, type MuscleRange } from '../logic/muscles'
import { fmt } from '../logic/progression'
import { BodyMap } from './BodyMap'
import { Icon } from './icons'
import { useLibrary } from './useLibrary'
import { go } from './util'

const RANGES: [MuscleRange, string][] = [['this', 'Diese Woche'], ['last', 'Letzte Woche'], ['avg', '4-Wochen-Schnitt']]

export function Muscles() {
  const sessions = useLiveQuery(() => db.sessions.toArray())
  const lib = useLibrary()
  const [range, setRange] = useState<MuscleRange>('this')
  const byId = useMemo(() => new Map(lib.map((l) => [l.id, l])), [lib])
  if (!sessions) return <p className="muted">Lade …</p>
  const info = (exId: string): MuscleInfo | undefined => byId.get(exId)
  const values = muscleTotals(sessions, info, today(), range)
  const list = MUSCLE_GROUPS.filter((g) => g.range || (values[g.id] ?? 0) > 0)
  const total = Object.values(values).some((v) => v > 0)
  return (
    <>
      <div className="pagehead">
        <button className="iconbtn" aria-label="Zurück" onClick={() => go('/more')}><Icon name="back" /></button>
        <div className="grow"><h1>Muskel-Übersicht</h1><div className="muted small">Arbeitssätze pro Muskelgruppe</div></div>
      </div>
      <div className="chips" role="group" aria-label="Zeitraum" style={{ marginBottom: 8 }}>
        {RANGES.map(([k, l]) => <button key={k} className={`chip ${range === k ? 'on' : ''}`} aria-pressed={range === k} onClick={() => setRange(k)}>{l}</button>)}
      </div>
      <div className="card"><BodyMap values={values} /></div>
      {!total && <p className="muted small">In diesem Zeitraum gibt es noch keine abgehakten Sätze.</p>}
      <h2>Sätze pro Muskelgruppe</h2>
      <div className="card">
        {list.map((g) => {
          const v = values[g.id] ?? 0
          const st = muscleStatus(g, v)
          return (
            <div key={g.id} className="list-item row spread" style={{ cursor: 'default' }}>
              <div className="grow">
                <b>{g.label}</b>
                <div className="muted small">{g.range ? `Richtwert ${g.range[0]}–${g.range[1]} Sätze pro Woche` : 'kein Richtwert'}</div>
              </div>
              <div className="musc-val"><b>{fmt(v)}</b>{st === 'low' ? <span className="badge warn">zu wenig</span> : st === 'ok' ? <span className="badge ok">im Richtwert</span> : null}</div>
            </div>
          )
        })}
      </div>
      <p className="muted small">
        Gezählt werden abgehakte Arbeitssätze, nie Aufwärmsätze. Hauptmuskel = 1 Satz, Hilfsmuskel = 0,5 Satz (laut Übungsdatenbank); bei mehreren Muskeln einer Gruppe zählt der höhere Wert.
        {range === 'this' ? ' Die Woche läuft noch, Werte unter dem Richtwert sind mitten in der Woche normal.' : ''}
        {range === 'avg' ? ' Schnitt der letzten 4 abgeschlossenen Wochen (bei kürzerem Verlauf nur die Wochen seit der ersten Einheit).' : ''}
      </p>
    </>
  )
}
