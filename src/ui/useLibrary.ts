import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db } from '../data/db'
import { baseLibrary, type LibExercise } from '../data/library'

/** Bibliothek inkl. eigener Übungen (aktualisiert sich live) */
export function useLibrary(): LibExercise[] {
  const custom = useLiveQuery(() => db.custom.toArray())
  return useMemo(() => [...baseLibrary(), ...(custom ?? [])], [custom])
}
