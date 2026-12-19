import { fmtUsd, type Goal } from '@/types'

// Keep the stored goals intact. Recompute the queue on income, rate or order changes.
export function allocateGoals(goals: readonly Goal[], incomeUsd: number) {
  let available = Number.isFinite(incomeUsd) ? Math.max(0, Math.round(incomeUsd * 100)) : 0
  return goals.map(goal => {
    if (goal.alreadyOwned) {
      return { goal, target: 0, saved: 0, remaining: 0, reached: true, percent: 100 }
    }
    const cents = Math.round(goal.targetAmount * 100)
    const target = Number.isSafeInteger(cents) && cents > 0 ? cents : 0
    const saved = Math.min(target, available)
    available -= saved
    const reached = target > 0 && saved === target
    const percent = reached ? 100 : target ? Math.min(99, Math.round(100 * saved / target)) : 0
    return { goal, target: target / 100, saved: saved / 100, remaining: (target - saved) / 100, reached, percent }
  })
}

export type GoalProgress = ReturnType<typeof allocateGoals>[number]

export function currentGoal(queue: GoalProgress[]) {
  const valid = queue.filter(item => item.target > 0)
  return valid.find(item => !item.reached) ?? valid[valid.length - 1]
}

// Show complete dollars only. The queue and completion status still use cents.
export function goalAmounts(item: GoalProgress) {
  const target = Math.ceil(item.target)
  const saved = item.reached ? target : Math.floor(item.saved)
  return { saved: fmtUsd(saved), target: fmtUsd(target), remaining: fmtUsd(target - saved) }
}
