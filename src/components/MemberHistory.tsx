import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import {
  dayLabel,
  localDate,
  memberTimeline,
  recentActivities,
  statusNames,
} from '../lib/attendanceSummary'
import type { Attendance, Event, Member } from '../types'

interface Props {
  member: Member
  events: Event[]
  onSelect: (id: string) => void
  onDismiss: () => void
}

export function MemberHistory({ member, events, onSelect, onDismiss }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const ids = events.map((event) => event.id)
  const history = useQuery({
    queryKey: ['member-history', member.id, ids],
    enabled: ids.length > 0,
    staleTime: 0,
    refetchInterval: 3000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('recap_register')
        .select('event_id,status')
        .eq('member_id', member.id)
        .eq('inactive', false)
      if (error) throw error
      return (data ?? []).map((row) => ({
        event_id: row.event_id as string,
        status: row.status as Attendance['status'] | null,
      }))
    },
  })
  const enrolled = new Set(history.data?.map((row) => row.event_id))
  const recent = recentActivities(
    events.filter((event) => enrolled.has(event.id)),
    localDate(new Date()),
  )
  const items = memberTimeline(recent, history.data ?? [])
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  return (
    <dialog
      className="member-history"
      ref={dialog}
      aria-labelledby="history-member"
      onCancel={onDismiss}
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismiss()
      }}
    >
      <div>
        <header>
          <div>
            <p>Riwayat kehadiran{member.group && ' · ' + member.group}</p>
            <h2 id="history-member">{member.name}</h2>
          </div>
          <button type="button" className="icon-btn" aria-label="Tutup riwayat" onClick={onDismiss}>
            <X size={19} />
          </button>
        </header>
        {!ids.length || (history.isSuccess && !items.length) ? (
          <p>Belum ada kegiatan yang diikuti.</p>
        ) : history.isError ? (
          <p role="alert">
            Riwayat belum tersedia. <button onClick={() => void history.refetch()}>Coba lagi</button>
          </p>
        ) : history.isPending ? (
          <p role="status">Memuat riwayat…</p>
        ) : (
          <>
            <p>{items.length} kegiatan terakhir · Pilih kegiatan untuk membuka rekap.</p>
            <ol>
              {items.map(({ event, status }) => (
                <li key={event.id}>
                  <button onClick={() => onSelect(event.id)}>
                    <span>
                      {event.title}
                      <time dateTime={event.date}>{dayLabel(event.date)}</time>
                    </span>
                    <span className={'status-mark ' + (status ?? 'unrecorded')}>
                      {status ? statusNames[status] : 'Belum tercatat'}
                    </span>
                    <ChevronRight size={16} aria-hidden />
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </dialog>
  )
}
