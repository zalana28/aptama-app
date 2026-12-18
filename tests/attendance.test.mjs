import test from 'node:test'
import assert from 'node:assert/strict'
import {
  attendanceRate,
  recentActivities,
  memberTimeline,
  byCheckedDate,
  dayLabel,
  needsDateCheck,
  nextActivity,
  summarizeAttendance,
} from '../src/lib/attendanceSummary.ts'

const members = Array.from({ length: 50 }, (_, i) => ({ id: String(i), name: 'Anggota ' + i }))
for (const [present, excused, absent] of [
  [26, 20, 4],
  [24, 22, 4],
  [0, 20, 0],
  [0, 0, 0],
  [50, 0, 0],
]) {
  test(
    'Rekap untuk ' + present + ' hadir, ' + excused + ' izin dan ' + absent + ' alfa tersimpan',
    () => {
      const records = members.slice(0, present + excused + absent).map(({ id }, i) => ({
        member_id: id,
        status: i < present ? 'hadir' : i < present + excused ? 'izin' : 'alfa',
        note: i === present ? 'Catatan izin' : undefined,
      }))
      const original = structuredClone(records)
      const result = summarizeAttendance(members, records)
      assert.equal(result.hadir.length, present)
      assert.equal(result.izin.length, excused)
      if (excused) assert.equal(result.izin[0].note, 'Catatan izin')
      assert.equal(result.alfa.length, 50 - present - excused)
      assert.equal(result.allEntries.filter((row) => row.status === 'alfa').length, result.alfa.length)
      assert.equal(result.total, 50)
      assert.deepEqual(records, original)
    },
  )
}

test('Tanggal bermasalah terlihat dan tidak menggantikan agenda atau rekap terbaru', () => {
  const rows = ['20026-09-06', '2026-10-11', '2026-11-15'].map((date, id) => ({ date, id: String(id) }))
  assert.equal(needsDateCheck(rows[0].date), true)
  assert.match(dayLabel(rows[0].date), /20026/)
  assert.deepEqual(
    [...rows].sort(byCheckedDate).map((e) => e.id),
    ['2', '1', '0'],
  )
  assert.equal(nextActivity(rows, '2026-12-01'), undefined)
  assert.equal(nextActivity(rows, '2026-10-01').id, '1')
  assert.equal(nextActivity(rows, '2026-11-15', '1').id, '1')
})
test('Persentase tetap valid ketika tidak ada anggota atau ada izin', () => {
  assert.equal(attendanceRate({ hadir: 0, izin: 0, alfa: 0 }), 0)
  assert.equal(attendanceRate({ hadir: 24, izin: 22, alfa: 4 }), 48)
})

test('Riwayat mengabaikan tahun rusak dan agenda mendatang tanpa mengubah urutan sumber', () => {
  const events = [
    '20026-11-10',
    '2026-12-21',
    '2026-12-10',
    '2026-12-19',
    '2026-12-15',
    '2026-12-01',
    '2026-12-02',
    '2026-12-06',
    '2026-12-03',
  ].map((date) => ({ id: date, date }))
  const original = structuredClone(events)
  const recent = recentActivities(events, '2026-12-19')
  assert.deepEqual(
    recent.map((e) => e.date),
    ['2026-12-19', '2026-12-15', '2026-12-10', '2026-12-06', '2026-12-03', '2026-12-02'],
  )
  assert.deepEqual(events, original)
})

test('Riwayat membedakan data kosong dari alfa yang dicatat', () => {
  const items = memberTimeline(
    [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
    [
      { event_id: 'c', status: 'izin' },
      { event_id: 'a', status: 'alfa' },
    ],
  )
  assert.deepEqual(
    items.map((i) => i.status),
    ['alfa', undefined, 'izin'],
  )
})
