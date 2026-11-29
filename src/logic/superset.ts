/** Hilfen für Supersätze: Gruppen aufeinanderfolgender Übungen mit derselben Supersatz-ID */

type WithSuper = { superset?: string }

export const isJoined = (list: WithSuper[], i: number): boolean =>
  i >= 0 && i < list.length - 1 && !!list[i].superset && list[i].superset === list[i + 1].superset

let counter = 0
const newId = () => `ss${Date.now().toString(36)}${(counter++).toString(36)}`

function rebuild<T extends WithSuper>(list: T[], flags: boolean[]): T[] {
  const out = list.map((e) => ({ ...e }))
  const used = new Set<string>()
  let k = 0
  while (k < out.length) {
    let end = k
    while (end < out.length - 1 && flags[end]) end++
    if (end > k) {
      const existing = out.slice(k, end + 1).map((e) => e.superset).find((id) => id && !used.has(id))
      const id = existing ?? newId()
      used.add(id)
      for (let j = k; j <= end; j++) out[j].superset = id
    } else {
      delete out[k].superset
    }
    k = end + 1
  }
  return out
}

/** Verbindet Übung i mit der nächsten (joined = true) oder löst die Verbindung */
export function setJoin<T extends WithSuper>(list: T[], i: number, joined: boolean): T[] {
  const flags = list.map((_, k) => isJoined(list, k))
  if (i >= 0 && i < list.length - 1) flags[i] = joined
  return rebuild(list, flags)
}

/** Stellt sicher, dass jede Gruppe aus mindestens 2 direkt aufeinanderfolgenden Übungen besteht (z. B. nach Verschieben) */
export function normalizeSupersets<T extends WithSuper>(list: T[]): T[] {
  return rebuild(list, list.map((_, k) => isJoined(list, k)))
}

export interface Block {
  /** Indizes der Übungen in der Einheit */
  idxs: number[]
  group?: string
}

/** Fasst direkt aufeinanderfolgende Übungen mit gleicher Supersatz-ID zu einem Block zusammen */
export function buildBlocks(superOf: (WithSuper['superset'])[]): Block[] {
  const blocks: Block[] = []
  let i = 0
  while (i < superOf.length) {
    let j = i
    const g = superOf[i]
    while (g && j + 1 < superOf.length && superOf[j + 1] === g) j++
    const idxs = Array.from({ length: j - i + 1 }, (_, k) => i + k)
    blocks.push(j > i ? { idxs, group: g } : { idxs })
    i = j + 1
  }
  return blocks
}

export interface RoundStep {
  /** Position der Übung innerhalb des Blocks (0 = A1, 1 = A2, …) */
  ex: number
  /** Nummer des Satzes (0-basiert) = Runde */
  set: number
  /** letzte Übung der Runde: erst danach startet der Pausentimer */
  endsRound: boolean
}

/** Reihenfolge A1, A2, A1, A2 …; `rows[k]` = Anzahl Sätze der k-ten Übung */
export function roundSteps(rows: number[]): RoundStep[] {
  const steps: RoundStep[] = []
  const rounds = Math.max(0, ...rows)
  for (let r = 0; r < rounds; r++) {
    const present = rows.map((n, k) => (n > r ? k : -1)).filter((k) => k >= 0)
    present.forEach((k, idx) => steps.push({ ex: k, set: r, endsRound: idx === present.length - 1 }))
  }
  return steps
}

/** Buchstabe der n-ten Supersatz-Gruppe: A, B, C … */
export const groupLetter = (n: number): string => String.fromCharCode(65 + (n % 26))
