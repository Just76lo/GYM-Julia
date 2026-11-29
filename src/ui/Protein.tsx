import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, today } from '../data/db'
import type { Settings } from '../data/settings'
import { fmt } from '../logic/progression'
import { lastDays, totalFor, type FoodFav } from '../logic/protein'
import { weekdayIndex } from '../logic/periodization'
import { Sheet, Stepper } from './common'
import { Icon } from './icons'

const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
const n0 = (v: number) => Math.round(v).toLocaleString('de-DE')

/** Fortschrittsring „X von 105 g“ */
export function Ring({ value, goal, size = 104 }: { value: number; goal: number; size?: number }) {
  const r = 40
  const c = 2 * Math.PI * r
  const pct = goal > 0 ? Math.min(1, value / goal) : 0
  const full = goal > 0 && value >= goal
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`${n0(value)} von ${goal} Gramm Protein`} className={`ring ${full ? 'full' : ''}`}>
      <circle cx="50" cy="50" r={r} fill="none" stroke="var(--line)" strokeWidth="10" />
      {pct > 0 && <circle cx="50" cy="50" r={r} fill="none" stroke={full ? 'var(--ok)' : 'var(--accent)'} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} transform="rotate(-90 50 50)" className="ring-arc" />}
      <text x="50" y="49" textAnchor="middle" fontSize="22" fontWeight="700" fill="var(--text)">{n0(value)}</text>
      <text x="50" y="65" textAnchor="middle" fontSize="10" fill="var(--muted)">von {goal} g</text>
    </svg>
  )
}

/** Protein-Zähler auf dem Dashboard: Ring, Rest, 7-Tage-Verlauf */
export function ProteinCard({ s }: { s: Settings }) {
  const rows = useLiveQuery(() => db.food.toArray()) ?? []
  const [open, setOpen] = useState(false)
  const t = today()
  const day = totalFor(rows, t)
  const days = lastDays(rows, t, 7)
  const left = Math.max(0, s.proteinGoal - day.protein)
  const scale = Math.max(1.25 * s.proteinGoal, ...days.map((d) => d.protein), 1)
  return (
    <div className="card">
      <div className="row" style={{ gap: 14 }}>
        <Ring value={day.protein} goal={s.proteinGoal} />
        <div className="grow">
          <b>Protein heute</b>
          <div className="muted small">{left > 0 ? `noch ${n0(left)} g bis zum Ziel` : 'Tagesziel erreicht'}</div>
          {s.kcalGoal > 0 && day.kcal > 0 && <div className="muted small">{n0(day.kcal)} von {n0(s.kcalGoal)} kcal</div>}
          <button className="btn sm primary" style={{ marginTop: 8 }} onClick={() => setOpen(true)}><Icon name="plus" size={16} /> Eintragen</button>
        </div>
      </div>
      <div className="bars" role="img" aria-label="Protein der letzten 7 Tage">
        <div className="goal-line" style={{ bottom: `${(s.proteinGoal / scale) * 100}%` }} />
        {days.map((d) => (
          <div key={d.date} className={`bar-col ${d.date === t ? 'today' : ''}`}>
            <div className="bar-track"><div className={`bar ${d.protein >= s.proteinGoal ? 'ok' : ''}`} style={d.protein > 0 ? { height: `${(d.protein / scale) * 100}%` } : { height: 0, minHeight: 0 }} /></div>
            <small>{DAYS[weekdayIndex(d.date)]}</small>
            <small className="bar-val">{d.entries ? n0(d.protein) : '–'}</small>
          </div>
        ))}
      </div>
      {open && <ProteinSheet s={s} onClose={() => setOpen(false)} />}
    </div>
  )
}

function ProteinSheet({ s, onClose }: { s: Settings; onClose: () => void }) {
  const [date, setDate] = useState(today())
  const rows = useLiveQuery(() => db.food.where('date').equals(date).toArray(), [date]) ?? []
  const [edit, setEdit] = useState(false)
  const [name, setName] = useState('')
  const [protein, setProtein] = useState(20)
  const [kcal, setKcal] = useState(0)
  const [asFav, setAsFav] = useState(false)
  const total = rows.reduce((a, r) => a + r.protein, 0)
  const kcalTotal = rows.reduce((a, r) => a + (r.kcal ?? 0), 0)
  const setFavs = (favorites: FoodFav[]) => db.settings.update('main', { favorites })
  const add = (f: { name: string; protein: number; kcal?: number }) =>
    db.food.add({ date, name: f.name, protein: f.protein, ...(f.kcal ? { kcal: f.kcal } : {}) })

  return (
    <Sheet title="Protein eintragen" onClose={onClose}>
      <p className="muted" style={{ marginTop: 0 }}>
        <b style={{ color: 'var(--text)' }}>{fmt(total, 0)} g</b> von {s.proteinGoal} g
        {s.kcalGoal > 0 && kcalTotal > 0 ? ` · ${kcalTotal.toLocaleString('de-DE')} kcal` : ''}
      </p>
      <label htmlFor="fdate">Tag</label>
      <input id="fdate" type="date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} />

      <div className="row spread" style={{ marginTop: 16 }}>
        <h2 style={{ margin: 0 }}>Favoriten</h2>
        <button className="btn xs" onClick={() => setEdit(!edit)}>{edit ? 'Fertig' : 'Bearbeiten'}</button>
      </div>
      <div className="favs">
        {s.favorites.map((f) => (
          <div key={f.id} className="fav">
            <button className="fav-btn" onClick={() => !edit && void add(f)} disabled={edit} aria-label={`${f.name} eintragen, ${f.protein} g Protein`}>
              <span>{f.name}</span><b>{f.protein} g</b>
            </button>
            {edit && <button className="fav-del" aria-label={`${f.name} löschen`} onClick={() => void setFavs(s.favorites.filter((x) => x.id !== f.id))}><Icon name="plus" size={14} style={{ transform: 'rotate(45deg)' }} /></button>}
          </div>
        ))}
        {!s.favorites.length && <p className="muted small">Keine Favoriten. Lege unten welche an („Als Favorit speichern“).</p>}
      </div>

      <h2>Freie Eingabe</h2>
      <label htmlFor="fname">Name</label>
      <input id="fname" type="text" placeholder="z. B. Proteinriegel" value={name} onChange={(e) => setName(e.target.value)} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 10 }}>
        <Stepper label="Protein (g)" value={protein} step={1} min={0} max={300} decimals={0} onChange={setProtein} />
        <Stepper label="kcal (optional)" value={kcal} step={10} min={0} max={3000} decimals={0} onChange={setKcal} />
      </div>
      <label className="check"><input type="checkbox" checked={asFav} onChange={(e) => setAsFav(e.target.checked)} /><span>Als Favorit speichern</span></label>
      <button className="btn primary block" disabled={!name.trim() || protein <= 0} onClick={async () => {
        const f = { name: name.trim(), protein, ...(kcal ? { kcal } : {}) }
        await add(f)
        if (asFav) await setFavs([...s.favorites, { id: `f-${Date.now().toString(36)}`, ...f }])
        setName(''); setAsFav(false)
      }}>Eintragen</button>

      <h2>Einträge am {date.split('-').reverse().join('.')}</h2>
      <div className="card" style={{ margin: 0 }}>
        {!rows.length && <p className="muted" style={{ margin: 0 }}>Noch nichts eingetragen.</p>}
        {rows.map((r) => (
          <div key={r.id} className="list-item row spread" style={{ cursor: 'default' }}>
            <div className="grow"><b>{r.name}</b><div className="muted small">{r.protein} g Protein{r.kcal ? ` · ${r.kcal} kcal` : ''}</div></div>
            <button className="iconbtn danger" aria-label={`${r.name} löschen`} onClick={() => void db.food.delete(r.id!)}><Icon name="trash" size={18} /></button>
          </div>
        ))}
      </div>
    </Sheet>
  )
}
