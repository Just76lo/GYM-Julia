import { addDays } from './schedule'

export interface FoodRow {
  id?: number
  date: string
  name: string
  protein: number
  kcal?: number
}

export interface FoodFav {
  id: string
  name: string
  protein: number
  kcal?: number
}

/** Schnell-Favoriten (editierbar) */
export const DEFAULT_FAVORITES: FoodFav[] = [
  { id: 'f-skyr', name: 'Skyr 250 g', protein: 28 },
  { id: 'f-quark', name: 'Magerquark 250 g', protein: 30 },
  { id: 'f-eier', name: '2 Eier', protein: 13 },
  { id: 'f-haehnchen', name: 'Hähnchenbrust 150 g', protein: 35 },
  { id: 'f-whey', name: 'Whey 30 g', protein: 24 },
  { id: 'f-milch', name: 'Milch 300 ml', protein: 10 },
  { id: 'f-hafer', name: 'Haferflocken 60 g', protein: 8 },
  { id: 'f-huettenkaese', name: 'Hüttenkäse 200 g', protein: 24 },
]

export interface DayTotal {
  date: string
  protein: number
  kcal: number
  entries: number
}

export function totalFor(rows: FoodRow[], date: string): DayTotal {
  const r = rows.filter((x) => x.date === date)
  return { date, protein: r.reduce((a, x) => a + x.protein, 0), kcal: r.reduce((a, x) => a + (x.kcal ?? 0), 0), entries: r.length }
}

/** Die letzten n Tage bis einschließlich `today`, älteste zuerst */
export function lastDays(rows: FoodRow[], today: string, n = 7): DayTotal[] {
  return Array.from({ length: n }, (_, i) => totalFor(rows, addDays(today, i - (n - 1))))
}

/** Durchschnitt der letzten n Tage über die Tage mit Einträgen */
export function avgProtein(rows: FoodRow[], today: string, n = 7): { avg: number; days: number } {
  const d = lastDays(rows, today, n).filter((x) => x.entries > 0)
  return { avg: d.length ? d.reduce((a, x) => a + x.protein, 0) / d.length : 0, days: d.length }
}
