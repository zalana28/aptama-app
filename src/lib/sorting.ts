export const labels = ['RT 01', 'RT 02', 'RT 03', 'RT 04', 'Pemilahan']

export function isSorting(title: string) {
  return /\b(pilah|pemilahan|shodaqoh|shodaqah|sodaqoh|sedekah)\s+sampah\b/i.test(title)
}

export function balanced(n: number) {
  return labels.map((_, i) => Math.floor(n / labels.length) + Number(i < n % labels.length))
}

export function validSizes(sizes: number[], n: number) {
  return n > 0 && sizes.length === labels.length &&
    sizes.every(x => Number.isInteger(x) && x >= 0) && sizes.reduce((a,b) => a + b, 0) === n
}

export function shuffleTeams(ids: string[], sizes: number[]) {
  if (!validSizes(sizes, ids.length) || new Set(ids).size !== ids.length) {
    throw new Error('Periksa kuota dan peserta.')
  }
  const pool = [...ids]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = pool[i]
    pool[i] = pool[j]
    pool[j] = tmp
  }
  return sizes.map(size => pool.splice(0, size))
}

const jakarta = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' })

export function wibDate(now = Date.now()) {
  return jakarta.format(now)
}

export function sortingDeadline({date, time}: { date: string; time?: string | null }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN
  return time ? Date.parse(date + 'T' + time + '+07:00') : Date.parse(date + 'T00:00:00+07:00') + 86_400_000
}

export function canShuffle(event: Parameters<typeof sortingDeadline>[0], now = Date.now()) {
  return now < sortingDeadline(event)
}

export function remainingTeams(teams: string[][], selected: string[]) {
  const selectedIds = new Set(selected)
  const remaining = teams.map(team => team.filter(id => selectedIds.has(id)))
  return remaining.flat().length === selected.length ? remaining : null
}
