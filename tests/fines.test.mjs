import test from 'node:test'
import assert from 'node:assert/strict'
import { fineReport, fineRate } from '../src/lib/fines.ts'
const events = ['2026-10-11', '2026-11-15'].map((date, i) => ({
  id: String(i),
  date,
  title: 'Kegiatan',
}))
const charge = (member_id, event_id, state) => ({
  member_id,
  event_id,
  state,
  revision: '0',
  name: 'Nama sama',
})
const items = [charge('a', '1', 'open'), charge('b', '1', 'waived'), charge('a', '0', 'paid')]
test('Pisahkan nama sama dan tagih hanya kejadian yang belum diselesaikan', () => {
  const r = fineReport({ events, items })
  assert.equal(fineRate, 50000)
  assert.equal(r.members.length, 2)
  assert.deepEqual([r.gross, r.open, r.waived, r.paid], [150000, 50000, 50000, 50000])
  assert.deepEqual(
    r.members[0].charges.map((c) => c.state),
    ['paid', 'open'],
  )
})
test('Periode inklusif, termasuk kegiatan tanpa denda', () => {
  const r = fineReport({ events, items }, '2026-11-15', '2026-11-15')
  assert.equal(r.count, 2)
  assert.equal(r.paid, 0)
  assert.equal(fineReport({ events, items }, '2027-01-01').gross, 0)
  assert.equal(fineReport({ events, items: [] }).events.length, 2)
})
test('Koreksi kehadiran menghapus tagihan terkait dari laporan', () => {
  const r = fineReport({ events, items: items.slice(1) })
  assert.equal(r.open, 0)
  assert.equal(r.gross, r.paid + r.waived)
})
