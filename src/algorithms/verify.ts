import { UNSEATED, type Feud, type SeatingPlan, type Wedding } from '../model/types'

/**
 * Returns every feud whose two guests sit at the same table. One pass over the feuds: O(m).
 * Unseated guests never conflict, so it can also be used on partial plans (manual mode).
 */
export function verify(wedding: Wedding, plan: SeatingPlan): Feud[] {
  const conflicts: Feud[] = []
  for (const feud of wedding.feuds) {
    const table = plan[feud.a]
    if (table !== UNSEATED && table === plan[feud.b]) conflicts.push(feud)
  }
  return conflicts
}

/** True when every guest is seated at a table in 1..k. */
export function isComplete(wedding: Wedding, plan: SeatingPlan, k: number): boolean {
  return wedding.guests.every((g) => plan[g.id] >= 1 && plan[g.id] <= k)
}

/** A complete plan with no conflicts. */
export function isValidSeatingPlan(wedding: Wedding, plan: SeatingPlan, k: number): boolean {
  return isComplete(wedding, plan, k) && verify(wedding, plan).length === 0
}
