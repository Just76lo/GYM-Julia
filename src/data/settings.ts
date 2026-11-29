import { ALL_PLATES, DEFAULT_BAR } from '../logic/plates'
import { DEFAULT_FAVORITES, type FoodFav } from '../logic/protein'
import type { DayKind } from '../logic/schedule'

export interface Settings {
  key: 'main'
  /** Montag der ersten Zykluswoche */
  startDate: string
  activePlanId: number
  cycleId: number
  /** Ziel-Körpergewicht in kg, leer = kein Ziel */
  goalKg?: number
  /** Standardwoche (Mo–So) */
  defaultWeek: DayKind[]
  /** Profil für den Ernährungshinweis */
  heightCm: number
  profileKg: number
  kcalMin: number
  kcalMax: number
  proteinMin: number
  proteinMax: number
  /* ---- Update 2 ---- */
  /** Stangengewicht in kg (10, 15 oder 20) */
  barKg: number
  /** verfügbare Scheiben pro Seite in kg */
  plates: number[]
  /** Übungen (Bibliotheks-ID), für die Aufwärmsätze ausgeschaltet sind */
  warmupOff: string[]
  /** Tagesziel Protein in g */
  proteinGoal: number
  /** Tagesziel kcal, 0 = aus */
  kcalGoal: number
  favorites: FoodFav[]
}

export const DEFAULT_PROFILE = { heightCm: 160, profileKg: 56, kcalMin: 2000, kcalMax: 2200, proteinMin: 100, proteinMax: 110 }

export const DEFAULTS_V2 = {
  barKg: DEFAULT_BAR,
  plates: ALL_PLATES,
  warmupOff: [] as string[],
  proteinGoal: 105,
  kcalGoal: 2100,
}

type Base = Pick<Settings, 'key' | 'startDate' | 'activePlanId' | 'cycleId' | 'defaultWeek'> & Partial<Settings>

/** Ergänzt Einstellungen aus früheren Versionen um die neuen Felder. Vorhandene Werte bleiben unverändert. */
export function normalizeSettings(s: Base): Settings {
  return {
    ...DEFAULT_PROFILE,
    ...s,
    barKg: s.barKg ?? DEFAULTS_V2.barKg,
    plates: s.plates ? [...s.plates] : [...DEFAULTS_V2.plates],
    warmupOff: s.warmupOff ? [...s.warmupOff] : [],
    proteinGoal: s.proteinGoal ?? DEFAULTS_V2.proteinGoal,
    kcalGoal: s.kcalGoal ?? DEFAULTS_V2.kcalGoal,
    favorites: s.favorites ? s.favorites.map((f) => ({ ...f })) : DEFAULT_FAVORITES.map((f) => ({ ...f })),
  }
}

export const needsUpgrade = (s: Partial<Settings>): boolean =>
  s.barKg === undefined || !s.plates || !s.warmupOff || s.proteinGoal === undefined || s.kcalGoal === undefined || !s.favorites
