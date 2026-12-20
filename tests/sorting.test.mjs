import assert from 'node:assert/strict'
import test from 'node:test'
import { balanced, shuffleTeams, isSorting } from '../src/lib/sorting.ts'

test('Jadwal hanya untuk kegiatan pilah sampah', () => {
  for (const title of ['Shodaqoh Sampah','PEMILAHAN SAMPAH','Kegiatan Pilah Sampah RT 01']) assert.ok(isSorting(title))
  for (const title of ['Kerja Bakti Lingkungan','Angkut Sampah','Rapat']) assert.ok(!isSorting(title))
})

test('Semua peserta tepat sekali, termasuk saat jumlah tidak habis dibagi lima', () => {
  for (let n=1; n<=100; n++) {
    const ids = Array.from({length:n},(_,i)=>String(i))
    const sizes = balanced(n)
    assert.ok(Math.max(...sizes)-Math.min(...sizes)<=1)
    assert.deepEqual(shuffleTeams(ids,sizes).flat().sort(), [...ids].sort())
  }
})

test('Kuota contoh 28 peserta dan penolakan input tidak valid', () => {
  const sizes = [4,6,5,7,6]
  const ids = Array.from({length:28},(_,i)=>String(i))
  assert.deepEqual(shuffleTeams(ids,sizes).map(t=>t.length),sizes)
  assert.throws(()=>shuffleTeams(['a','a'],balanced(2)))
  assert.throws(()=>shuffleTeams(ids,[4,6,5,7,7]))
  assert.throws(()=>shuffleTeams(ids,[-1,11,5,7,6]))
  assert.throws(()=>shuffleTeams([],balanced(0)))
})

test('Terkunci tepat pada jam mulai WIB atau awal hari bila jam kosong', async () => {
  const { canShuffle, wibDate } = await import('../src/lib/sorting.ts')
  const start = Date.parse('2026-12-20T00:00:00Z')
  const event = {date:'2026-12-20', time:'07:00:00'}
  assert.equal(wibDate(start-1),event.date)
  assert.equal(canShuffle(event,start-1),true)
  assert.equal(canShuffle(event,start),false)
  assert.equal(canShuffle(event,start+1),false)
  assert.equal(canShuffle({...event,date:'2026-12-21'},start),true)
  assert.equal(canShuffle({...event,date:'20026-12-20'},start),false)
  assert.equal(canShuffle({date:event.date},Date.parse('2026-12-19T16:59:59Z')),true)
  assert.equal(canShuffle({date:event.date},Date.parse('2026-12-19T17:00:00Z')),false)
})

test('Izin mendadak tidak mengubah kelompok peserta lain', async () => {
  const { remainingTeams } = await import('../src/lib/sorting.ts')
  const teams = [['a','b'],['c'],['d'],['e'],['f']]
  assert.deepEqual(remainingTeams(teams,['a','c','d','e','f']),[['a'],['c'],['d'],['e'],['f']])
  assert.equal(remainingTeams(teams,['a','g']),null)
  assert.equal(teams[0].length,2)
})

test('Lima putaran seimbang memberi setiap orang lima tugas berbeda', () => {
  const ids = Array.from({length:50},(_,i)=>String(i)), history = []
  for (let i=0;i<5;i++) history.unshift(shuffleTeams(ids,balanced(50),{history}))
  for (const id of ids) assert.equal(new Set(history.map(t=>t.findIndex(g=>g.includes(id)))).size,5)
})

test('Kuota timpang, izin, kunci, acak ulang dan riwayat yang terlewat', () => {
  const current = [['a','b'],['c'],['d'],['e'],['f']]
  const history = [[['other'],[],[],[],[]],current]
  const ids = ['a','b','c','d','e']
  const next = shuffleTeams(ids,balanced(5),{current,history,locked:['a','f']})
  assert.deepEqual(next[0],['a'])
  assert.deepEqual(next.flat().sort(),ids)
  next.slice(1).forEach(([id],i)=>assert.ok(!current[i+1].includes(id)))
  assert.throws(()=>shuffleTeams(ids,balanced(5),{current,locked:['a','b']}))
  const uneven = shuffleTeams(ids,[4,1,0,0,0],{history})
  assert.equal(uneven[0].filter(x=>current[0].includes(x)).length,1)
  const fresh = shuffleTeams(ids,balanced(5),{current})
  fresh.forEach(([id],i)=>assert.ok(!current[i].includes(id)))
})
