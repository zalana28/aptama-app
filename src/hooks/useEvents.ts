import { byCheckedDate } from '../lib/attendanceSummary'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { getAdminToken } from '../lib/admin'
import type { Event } from '../types'

// Public-safe event list: no checkin_token/checkin_expires_at exposed to anon.
export function useEvents() {
  return useQuery({
    queryKey: ['events'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('events_public')
        .select('id, title, date, time, location, checkin_close_at, created_at')
        .order('date', { ascending: false })
      if (error) throw error
      return ((data ?? []) as Event[]).sort(byCheckedDate)
    },
  })
}

export function useAddEvent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (event: Omit<Event, 'id'>) => {
      const { data, error } = await supabase.rpc('admin_add_event', {
        p_token: getAdminToken(),
        p_title: event.title,
        p_date: event.date,
        p_time: event.time ?? null,
        p_location: event.location ?? null,
        p_checkin_close_at: event.checkin_close_at ?? null,
      })
      if (error) throw error
      return { id: data as string, ...event } as Event
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['events'] }),
  })
}

export function useUpdateEvent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Event> & { id: string }) => {
      // Note: undefined fields are sent as null to clear them.
      // Callers must include all fields they want to keep.
      const { error } = await supabase.rpc('admin_update_event', {
        p_token: getAdminToken(),
        p_event_id: id,
        p_title: updates.title ?? null,
        p_date: updates.date ?? null,
        p_time: updates.time ?? null,
        p_location: updates.location ?? null,
        p_checkin_close_at: updates.checkin_close_at ?? null,
      })
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['events'] }),
  })
}

export function useDeleteEvent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('admin_delete_event', {
        p_token: getAdminToken(),
        p_event_id: id,
      })
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['events'] }),
  })
}

export function useCloseCheckinQr() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (eventId: string) => {
      const token = getAdminToken()
      // Try dedicated RPC admin_close_checkin_qr first
      const { error: rpcError } = await supabase.rpc('admin_close_checkin_qr', {
        p_token: token,
        p_event_id: eventId,
      })

      if (rpcError) {
        // Robust Fallback: expire checkin session immediately by passing -1 minutes to existing admin_generate_checkin_qr RPC
        const { error: fallbackError } = await supabase.rpc('admin_generate_checkin_qr', {
          p_token: token,
          p_event_id: eventId,
          p_minutes: -1,
        })
        if (fallbackError) throw fallbackError
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['events'] })
      qc.invalidateQueries({ queryKey: ['active-qr-events'] })
      qc.setQueryData(['active-qr-events'], null)
      qc.refetchQueries({ queryKey: ['active-qr-events'] })
    },
  })
}


