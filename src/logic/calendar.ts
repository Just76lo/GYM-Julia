import { addDays, mondayOf } from './schedule'
import { isoDate } from './periodization'

/** Monatsraster (Mo–So): Wochen mit je 7 Datums-Strings, inklusive Tagen der Nachbarmonate */
export function monthGrid(year: number, month0: number): { date: string; inMonth: boolean }[][] {
  const first = isoDate(new Date(year, month0, 1))
  const last = isoDate(new Date(year, month0 + 1, 0))
  const weeks: { date: string; inMonth: boolean }[][] = []
  for (let m = mondayOf(first); m <= last; m = addDays(m, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => {
      const d = addDays(m, i)
      return { date: d, inMonth: d >= first && d <= last }
    }))
  }
  return weeks
}

export const shiftMonth = (year: number, month0: number, delta: number): { year: number; month0: number } => {
  const d = new Date(year, month0 + delta, 1)
  return { year: d.getFullYear(), month0: d.getMonth() }
}
