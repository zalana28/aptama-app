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

type Rotation = {
  history?: string[][][] // Newest first, excluding this event.
  current?: string[][] | null
  locked?: string[]
}

// Hungarian assignment: match each available member to one quota slot.
function match(cost: number[][]) {
  const n = cost.length
  const zeros = () => Array<number>(n + 1).fill(0)
  const u = zeros(), v = zeros(), owner = zeros(), parent = zeros()
  for (let i = 1; i <= n; i++) {
    owner[0] = i
    let j = 0
    const dist = zeros().fill(Infinity), visited = zeros()
    do {
      visited[j] = 1
      const row = owner[j]
      let delta = Infinity, next = 0
      for (let k = 1; k <= n; k++) {
        if (visited[k]) continue
        const reduced = cost[row-1][k-1] - u[row] - v[k]
        if (reduced < dist[k]) {
          dist[k] = reduced
          parent[k] = j
        }
        if (dist[k] < delta) {
          delta = dist[k]
          next = k
        }
      }
      for (let k = 0; k <= n; k++) {
        if (visited[k]) {
          u[owner[k]] += delta
          v[k] -= delta
        } else dist[k] -= delta
      }
      j = next
    } while (owner[j])
    do {
      const before = parent[j]
      owner[j] = owner[before]
      j = before
    } while (j)
  }
  return owner.slice(1).map(i => i-1)
}

export function shuffleTeams(ids: string[], sizes: number[], options: Rotation = {}) {
  if (!validSizes(sizes, ids.length) || new Set(ids).size !== ids.length) {
    throw new Error('Periksa kuota dan peserta.')
  }
  const {history = [], current, locked = []} = options
  const pinned = new Set(locked.filter(id => ids.includes(id)))
  const teams = sizes.map((_, i) => current?.[i].filter(id => pinned.has(id)) ?? [])
  if (teams.flat().length !== pinned.size || teams.some((team,i) => team.length > sizes[i])) {
    throw new Error('Kuota tidak cukup untuk posisi terkunci.')
  }
  const pool = ids.filter(id => !pinned.has(id))
  const slots = sizes.flatMap((size,i) => Array<number>(size - teams[i].length).fill(i))
  const n = pool.length
  // Each priority dominates the sum of all lower priorities across the roster.
  const costs = pool.map(id => {
    const past = history.map(groups => groups.findIndex(t => t.includes(id))).filter(i => i >= 0)
    return slots.map(group => {
      const repeat = Number(past[0] === group)
      const frequency = past.filter(i => i === group).length
      const unchanged = Number(current?.[group].includes(id) ?? false)
      return ((repeat * (n * history.length + 1) + frequency) * (n+1) + unchanged) * (n+1) + Math.random()
    })
  })
  match(costs).forEach((row,i) => teams[slots[i]].push(pool[row]))
  return teams
}

const jakarta = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' })

export function wibDate(now = Date.now()) {
  return jakarta.format(now)
}

export function sortingDeadline({date, time}: { date: string; time?: string | null }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN
  return time ? Date.parse(date + 'T' + time + '+07:00') : Date.parse(date + 'T00:00:00+07:00')
}

export function canShuffle(event: Parameters<typeof sortingDeadline>[0], now = Date.now()) {
  return now < sortingDeadline(event)
}

export function remainingTeams(teams: string[][], selected: string[]) {
  const selectedIds = new Set(selected)
  const remaining = teams.map(team => team.filter(id => selectedIds.has(id)))
  return remaining.flat().length === selected.length ? remaining : null
}
