import { useEffect, useState } from 'react'
import { sortingDeadline, wibDate } from '../lib/sorting'
import type { Event } from '../types'

// Wake at the next start time or WIB midnight, including after a sleeping tab resumes.
export function useSortingClock(events?: Event[]) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    let timer: number
    function refresh() {
      window.clearTimeout(timer)
      const current = Date.now()
      setNow(current)
      let next = Date.parse(wibDate(current) + 'T00:00:00+07:00') + 86_400_000
      for (const event of events ?? []) {
        const deadline = sortingDeadline(event)
        if (deadline > current) next = Math.min(deadline, next)
      }
      timer = window.setTimeout(refresh, next - current)
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [events])
  return now
}
