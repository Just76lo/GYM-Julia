import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { db, exportAll, importAll, wipeAll, today, DEFAULT_PROFILE } from '../data/db'
import { CYCLE_WEEKS } from '../logic/periodization'
import { addDays } from '../logic/schedule'
import { Stepper } from './common'
import { Icon } from './icons'
import { setTheme, useTheme } from './theme'
import { download, go } from './util'

const dmy = (d: string) => d.split('-').reverse().join('.')

export function More() {
  const s = useLiveQuery(() => db.settings.get('main'))
  const theme = useTheme()
  const [vids, setVids] = useState(false)
  const [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)
  if (!s) return null
  const set = (patch: Partial<typeof s>) => db.settings.update('main', patch)
  return (
    <>
      <h1>Mehr</h1>
      <div className="card">
        <button className="navrow" onClick={() => go('/plan')}><Icon name="plan" /><span className="grow">Plan bearbeiten</span><Icon name="back" style={{ transform: 'rotate(180deg)' }} /></button>
        <button className="navrow" onClick={() => go('/review')}><Icon name="review" /><span className="grow">Auswertung &amp; neuer Zyklus</span><Icon name="back" style={{ transform: 'rotate(180deg)' }} /></button>
      </div>

      <h2>Darstellung</h2>
      <div className="card">
        <label className="check">
          <input type="checkbox" role="switch" checked={theme === 'dark'} onChange={(e) => setTheme(e.target.checked ? 'dark' : 'light')} />
          <span style={{ color: 'var(--text)' }}>Dark Mode<br /><span className="muted small">Standard ist der helle Modus.</span></span>
        </label>
      </div>

      <h2>Programm</h2>
      <div className="card">
        <label htmlFor="start">Startdatum (Woche 1, am besten ein Montag)</label>
        <input id="start" type="date" value={s.startDate} onChange={(e) => e.target.value && void set({ startDate: e.target.value })} />
        <p className="muted small">{CYCLE_WEEKS} Wochen, endet am {dmy(addDays(s.startDate, CYCLE_WEEKS * 7 - 1))}. Woche 1–4 Basis, 5–8 Kraft, 9–11 Kraft II, 12 Deload.</p>
      </div>

      <h2>Profil &amp; Ernährung</h2>
      <div className="card">
        <p className="muted small" style={{ marginTop: 0 }}>Diese Werte erscheinen im Ernährungshinweis auf „Heute“.</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Stepper label="Größe (cm)" value={s.heightCm} step={1} min={100} max={230} decimals={0} onChange={(v) => void set({ heightCm: v })} />
          <Stepper label="Gewicht (kg)" value={s.profileKg} step={0.5} min={30} max={200} onChange={(v) => void set({ profileKg: v })} />
          <Stepper label="Kalorien von" value={s.kcalMin} step={50} min={1000} max={6000} decimals={0} onChange={(v) => void set({ kcalMin: v, kcalMax: Math.max(v, s.kcalMax) })} />
          <Stepper label="Kalorien bis" value={s.kcalMax} step={50} min={1000} max={6000} decimals={0} onChange={(v) => void set({ kcalMax: v, kcalMin: Math.min(v, s.kcalMin) })} />
          <Stepper label="Protein von (g)" value={s.proteinMin} step={5} min={30} max={300} decimals={0} onChange={(v) => void set({ proteinMin: v, proteinMax: Math.max(v, s.proteinMax) })} />
          <Stepper label="Protein bis (g)" value={s.proteinMax} step={5} min={30} max={300} decimals={0} onChange={(v) => void set({ proteinMax: v, proteinMin: Math.min(v, s.proteinMin) })} />
        </div>
        <button className="btn sm ghost" style={{ marginTop: 8 }} onClick={() => void set({ ...DEFAULT_PROFILE })}>Auf Standard zurücksetzen</button>
      </div>

      <h2>Backup</h2>
      <div className="card">
        <p className="muted small">Alle Daten liegen nur auf diesem Gerät. Exportiere regelmäßig – iOS kann Website-Daten löschen, wenn die App lange nicht genutzt wird.</p>
        <label className="check"><input type="checkbox" checked={vids} onChange={(e) => setVids(e.target.checked)} /><span style={{ color: 'var(--text)' }}>Eigene Videos einschließen (Datei wird groß)</span></label>
        <button className="btn primary block" onClick={async () => {
          download(`julias-gym-backup-${today()}.json`, await exportAll(vids))
          setMsg('Backup exportiert.')
        }}><Icon name="download" /> Backup exportieren (JSON)</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f || !confirm('Import ersetzt ALLE aktuellen Daten. Fortfahren?')) return
          try {
            await importAll(await f.text())
            setMsg('Backup importiert.')
          } catch (err) {
            setMsg('Fehler: ' + (err as Error).message)
          }
        }} />
        <button className="btn block" style={{ marginTop: 8 }} onClick={() => file.current?.click()}><Icon name="upload" /> Backup importieren</button>
        {msg && <div className="banner ok" style={{ marginTop: 8 }}>{msg}</div>}
      </div>

      <h2>Gefahrenzone</h2>
      <div className="card">
        <button className="btn danger block" onClick={async () => {
          if (confirm('Wirklich ALLE Daten löschen? Das kann nicht rückgängig gemacht werden.') && confirm('Wirklich sicher? Erstelle vorher ein Backup.')) {
            await wipeAll()
            location.hash = '/'
            location.reload()
          }
        }}>Alle Daten löschen</button>
      </div>
      <p className="muted small">Übungsdatenbank: free-exercise-db (Unlicense / gemeinfrei). Kein Tracking, keine Server – alles bleibt auf deinem Gerät.</p>
    </>
  )
}
