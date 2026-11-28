import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

const KEY = 'julia-theme'
const META: Record<Theme, string> = { light: '#f6f5f7', dark: '#0f0d12' }
const listeners = new Set<() => void>()

function read(): Theme {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

let current: Theme = read()

/** Setzt data-theme und die Farbe der Browserleiste */
export function applyTheme(t: Theme = current): void {
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[t])
}

export function setTheme(t: Theme): void {
  current = t
  try {
    localStorage.setItem(KEY, t)
  } catch { /* privater Modus: Einstellung gilt nur bis zum Neuladen */ }
  applyTheme(t)
  listeners.forEach((l) => l())
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => current,
  )
}

/** Farben für die Diagramme (SVG kennt keine CSS-Variablen in allen Browsern zuverlässig) */
export const chartColors = (t: Theme) =>
  t === 'dark'
    ? { grid: '#2c2733', axis: '#a09aaa', tipBg: '#1a171f', tipBorder: '#3b3545', tipText: '#f4f1f6', line: '#ff6f9f', blue: '#7aaeff', warn: '#f2b84b' }
    : { grid: '#e6e2ea', axis: '#6b6575', tipBg: '#ffffff', tipBorder: '#d3ced9', tipText: '#1c1a21', line: '#d6336c', blue: '#2563c9', warn: '#a15c00' }
