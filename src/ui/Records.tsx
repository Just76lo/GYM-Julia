import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import { fmt } from '../logic/progression'
import { allRecords } from '../logic/records'
import { Icon } from './icons'
import { go } from './util'

const dmy = (d: string) => d.split('-').reverse().join('.')

export function Records() {
  const sessions = useLiveQuery(() => db.sessions.toArray())
  if (!sessions) return <p className="muted">Lade …</p>
  const recs = allRecords(sessions)
  return (
    <>
      <div className="pagehead">
        <button className="iconbtn" aria-label="Zurück" onClick={() => go('/more')}><Icon name="back" /></button>
        <div className="grow"><h1>Bestleistungen</h1><div className="muted small">Aus allen abgeschlossenen Einheiten, ohne Aufwärmsätze</div></div>
      </div>
      {!recs.length && <p className="muted">Noch keine Bestleistungen. Nach deiner ersten abgeschlossenen Einheit erscheinen sie hier.</p>}
      {recs.map((r) => (
        <div className="card" key={r.pid}>
          <div className="row spread"><b>{r.name}</b><Icon name="trophy" size={18} style={{ color: 'var(--accent)' }} /></div>
          {r.weight && <div className="rec"><span>Gewicht</span><b>{fmt(r.weight.kg)} kg × {r.weight.reps}</b><small>{dmy(r.weight.date)}</small></div>}
          {r.e1rm && <div className="rec"><span>Geschätztes 1RM</span><b>{fmt(r.e1rm.kg)} kg</b><small>{dmy(r.e1rm.date)}</small></div>}
          {r.reps && <div className="rec"><span>Wiederholungen</span><b>{r.reps.reps} × {r.reps.kg > 0 ? `${fmt(r.reps.kg)} kg` : 'Körpergewicht'}</b><small>{dmy(r.reps.date)}</small></div>}
        </div>
      ))}
    </>
  )
}
