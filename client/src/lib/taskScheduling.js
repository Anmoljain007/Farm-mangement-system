/** Return the next local calendar date for a repeating task, or null for a one-off task. */
export function nextOccurrenceDate(due, recurrence, now = new Date(), anchorDay) {
  if (!recurrence || recurrence === 'Does not repeat') return null
  const parsed = due ? new Date(`${due}T12:00:00`) : new Date(now)
  const date = Number.isNaN(parsed.getTime()) ? new Date(now) : parsed
  const reference = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const monthlyAnchor = Math.min(31, Math.max(1, Number(anchorDay) || date.getDate()))

  const advance = () => {
    if (recurrence === 'Daily') date.setDate(date.getDate() + 1)
    else if (recurrence === 'Weekly') date.setDate(date.getDate() + 7)
    else if (recurrence === 'Monthly') {
      date.setDate(1)
      date.setMonth(date.getMonth() + 1)
      const lastDayOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
      date.setDate(Math.min(monthlyAnchor, lastDayOfMonth))
    } else return false
    return true
  }

  if (!['Daily', 'Weekly', 'Monthly'].includes(recurrence)) return null
  // Skip missed occurrences so completing an overdue task never generates an already-overdue duplicate.
  let safety = 0
  do {
    if (!advance()) return null
    safety += 1
  } while (new Date(date.getFullYear(), date.getMonth(), date.getDate()) <= reference && safety < 50000)
  if (safety >= 50000) return null

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
