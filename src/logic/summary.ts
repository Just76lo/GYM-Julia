import { weeklyAverages, type BwEntry } from './bodyweight'
import { CYCLE_WEEKS } from './periodization'
import { describeSets, doneSets, fmt } from './progression'
import { avgProtein, type FoodRow } from './protein'
import type { CycleReport } from './stats'
import { DAY_IDS, type Plan, type PlanExercise, type Session } from './types'

const rangeText = (e: PlanExercise) =>
  `${e.sets}x${e.repMin === e.repMax ? e.repMin : `${e.repMin}-${e.repMax}`}${e.perSide ? '/Seite' : ''}`

/** Fertiger Text für die Zwischenablage (zum Einfügen in einen Chat) */
export function buildSummary(
  plan: Plan,
  sessions: Session[],
  bodyweights: BwEntry[],
  report: CycleReport | null,
  startDate: string,
  protein?: { food: FoodRow[]; goal: number; today: string },
): string {
  const L: string[] = []
  const done = sessions.filter((s) => s.finished).sort((a, b) => a.date.localeCompare(b.date) || (a.id ?? 0) - (b.id ?? 0))
  L.push(`TRAININGSZUSAMMENFASSUNG – ${plan.name} (v${plan.version})`)
  L.push(`Zyklusstart: ${startDate} · Einheiten absolviert: ${done.length}`)
  L.push('')
  L.push('AKTUELLER PLAN')
  for (const d of DAY_IDS) {
    L.push(`Tag ${d}:`)
    for (const e of plan.days[d]) L.push(`- ${e.name} ${rangeText(e)}${e.rest ? `, Pause ${e.rest} s` : ''}`)
  }
  L.push('')
  L.push('LEISTUNGSVERLAUF (erste → letzte Einheit je Übung, RIR = niedrigster Satz)')
  const byPid = new Map<string, { name: string; sets: Session['entries'] }>()
  for (const s of done) {
    for (const e of s.entries) {
      if (!doneSets(e.sets).length) continue
      const cur = byPid.get(e.pid) ?? { name: e.name, sets: [] }
      cur.sets.push(e)
      byPid.set(e.pid, cur)
    }
  }
  for (const { name, sets } of byPid.values()) {
    L.push(`- ${name}: ${describeSets(sets[0].sets)} → ${describeSets(sets[sets.length - 1].sets)} (${sets.length} Einheiten)`)
  }
  const rirs = done.flatMap((s) => s.entries.flatMap((e) => doneSets(e.sets).map((x) => x.rir)))
  if (rirs.length) L.push(`Durchschnittlicher RIR aller Sätze: ${fmt(rirs.reduce((a, b) => a + b, 0) / rirs.length)}`)
  L.push('')
  L.push(`KÖRPERGEWICHT (Wochenschnitte${report?.goal ? `, Ziel ${fmt(report.goal)} kg` : ''})`)
  const w = weeklyAverages(bodyweights).slice(-CYCLE_WEEKS)
  L.push(w.length ? w.map((x) => `${x.weekStart}: ${fmt(x.avg)} kg`).join(' · ') : 'Keine Einträge')
  if (protein) {
    const a = avgProtein(protein.food, protein.today, 7)
    L.push('')
    L.push('PROTEIN (letzte 7 Tage)')
    L.push(a.days ? `Ø ${fmt(a.avg, 0)} g pro Tag (Ziel ${protein.goal} g, ${a.days} von 7 Tagen erfasst)` : `Keine Einträge (Ziel ${protein.goal} g)`)
  }
  L.push('')
  L.push('BESCHWERDEN (Skala 0–10)')
  const max = done.reduce((m, s) => Math.max(m, s.complaints.level), 0)
  L.push(`Maximum: ${max}`)
  for (const s of done.filter((x) => x.complaints.level > 0 || x.complaints.text.trim()).slice(-5)) {
    L.push(`- ${s.date} (Tag ${s.day}): ${s.complaints.level}/10${s.complaints.text.trim() ? ` – ${s.complaints.text.trim()}` : ''}`)
  }
  if (report) {
    const st = report.stats.filter((s) => s.stagnant).map((s) => s.name)
    L.push('')
    L.push(`Stagnation: ${st.length ? st.join(', ') : 'keine'}`)
  }
  const notes = done.filter((s) => s.notes.trim()).slice(-5)
  if (notes.length) {
    L.push('')
    L.push('NOTIZEN')
    for (const s of notes) L.push(`- ${s.date} (Tag ${s.day}): ${s.notes.trim()}`)
  }
  return L.join('\n')
}
