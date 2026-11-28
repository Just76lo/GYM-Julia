import type { Settings } from '../data/db'

const n = (v: number) => v.toLocaleString('de-DE')

/** Kurzer Info-Bereich zur Ernährung (Werte im Profil unter „Mehr“ anpassbar) */
export function NutritionCard({ s }: { s: Settings }) {
  return (
    <div className="card">
      <b>Ernährung (Richtwert)</b>
      <p style={{ marginBottom: 4 }}>
        ca. <b>{n(s.kcalMin)}–{n(s.kcalMax)} kcal</b> und <b>{s.proteinMin}–{s.proteinMax} g Protein</b> pro Tag
        <span className="muted"> (bei {s.heightCm} cm, {n(s.profileKg)} kg)</span>
      </p>
      <p className="muted small" style={{ margin: 0 }}>
        Protein am besten auf 3–4 Mahlzeiten verteilen, nach dem Training eine Portion. Anpassen kannst du die Werte unter Mehr → Profil. Das ist eine grobe Orientierung, kein medizinischer Rat.
      </p>
    </div>
  )
}
