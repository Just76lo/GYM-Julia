import { extrasFor } from '../data/plan'
import { applyBlock, blockInfo, isReliefBlock } from './periodization'
import { bestE1rm, fmt, roundTo, suggestNext, topWeight, weightFromE1rm } from './progression'
import type { BlockId, DayId, ExerciseLog, Plan, PlanExercise, Prescribed } from './types'

export interface Adjusted {
  ex: PlanExercise
  reduced: boolean
  loadFactor: number
  rirOverride?: number
  hints: string[]
}

/**
 * Wandelt eine Planübung in die effektive Übung der Einheit um
 * (Kraft-Blöcke: 4–6 Wdh bei den schweren Grundübungen; Deload: Sätze halbiert, Gewicht −10 %).
 */
export function adjustExercise(base: PlanExercise, block: BlockId): Adjusted {
  let ex = applyBlock(base, block)
  let reduced = false
  let loadFactor = 1
  let rirOverride: number | undefined
  const hints: string[] = []
  if (ex !== base) hints.push(`${blockInfo(block).label}: ${ex.repMin}–${ex.repMax} Wiederholungen`)
  if (block === 'deload') {
    ex = { ...ex, sets: Math.max(1, Math.ceil(ex.sets / 2)) }
    loadFactor = 0.9
    rirOverride = 4
    reduced = true
    hints.push('Deload: Sätze halbiert, Gewicht −10 %, Ziel-RIR 4')
  }
  return { ex, reduced, loadFactor, rirOverride, hints }
}

export interface BuildCtx {
  block: BlockId
  history: Record<string, ExerciseLog[]>
}

export function prescribeOne(base: PlanExercise, ctx: BuildCtx, extra = false): Prescribed {
  const adj = adjustExercise(base, ctx.block)
  const { ex } = adj
  const blk = blockInfo(ctx.block)
  const rirLow = adj.rirOverride ?? blk.rirLow
  const logs = ctx.history[base.pid] ?? []
  const lastReal = [...logs].reverse().find((l) => !l.reduced)
  const hints = [...adj.hints]
  let weight = 0
  let reps = ex.repMin
  let reason = ''

  if (!lastReal) {
    weight = ex.startWeight ?? 0
    reps = ex.repMin
    reason = weight ? `Startgewicht ${fmt(weight)} kg` : 'Noch keine Daten – Startgewicht selbst wählen (leicht beginnen)'
  } else if (isReliefBlock(ctx.block)) {
    weight = topWeight(lastReal)
    reps = ex.repMin
    reason = `${blk.label}: Arbeitsgewicht ${fmt(weight)} kg`
  } else if (lastReal.block !== ctx.block && !isReliefBlock(lastReal.block)) {
    const e1 = bestE1rm(lastReal.sets)
    weight = e1 > 0 ? weightFromE1rm(e1, ex.repMin, rirLow, ex.inc) : topWeight(lastReal)
    reps = ex.repMin
    reason = e1 > 0
      ? `Neuer Block (${blk.label}): geschätztes 1RM ${fmt(e1)} kg → ${fmt(weight)} kg × ${ex.repMin}`
      : `Neuer Block (${blk.label}): gleiches Gewicht ${fmt(weight)} kg`
  } else {
    const s = suggestNext({ repMin: ex.repMin, repMax: ex.repMax, inc: ex.inc }, lastReal.sets, rirLow)
    weight = s.weight
    reps = Math.min(ex.repMax, Math.max(ex.repMin, s.reps))
    reason = s.reason
  }
  if (adj.loadFactor !== 1 && weight > 0) {
    const before = weight
    weight = roundTo(weight * adj.loadFactor, ex.inc || 0.5)
    reason += ` · angepasst ${fmt(before)} → ${fmt(weight)} kg`
  }
  if (adj.reduced && !isReliefBlock(ctx.block)) reason += ' · bewusst reduziert'

  return {
    pid: ex.pid,
    exId: ex.exId,
    name: ex.name,
    sets: ex.sets,
    repMin: ex.repMin,
    repMax: ex.repMax,
    rest: ex.rest,
    inc: ex.inc,
    rpe: ex.rpe,
    targetRir: rirLow,
    weight,
    reps,
    reduced: adj.reduced,
    reason,
    hints,
    perSide: ex.perSide,
    extra,
    ...(ex.superset ? { superset: ex.superset } : {}),
  }
}

export function buildSession(plan: Plan, day: DayId, twoDay: boolean, ctx: BuildCtx): Prescribed[] {
  const out = (plan.days[day] ?? []).map((e) => prescribeOne(e, ctx))
  for (const e of extrasFor(day, twoDay)) {
    // Zusatzübungen nur, wenn die Übung nicht schon im Plan des Tages steht
    if (!out.some((p) => p.pid === e.pid)) out.push(prescribeOne(e, ctx, true))
  }
  return out
}

/** Geschätztes 1RM der letzten regulären Einheit */
export const lastE1rm = (logs: ExerciseLog[] | undefined): number => {
  const l = [...(logs ?? [])].reverse().find((x) => !x.reduced && bestE1rm(x.sets) > 0)
  return l ? bestE1rm(l.sets) : 0
}
