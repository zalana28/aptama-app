import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { AttendanceStatus } from '../types'

export interface Registration {
  event_id: string
  member_id: string
  name: string
  group?: string
  status: AttendanceStatus | null
  inactive: boolean
}

export function useRegister(eventId: string | null) {
  return useQuery({
    queryKey: ['recap-register', eventId],
    enabled: eventId !== '',
    refetchInterval: eventId ? 3000 : 30000,
    staleTime: 0,
    queryFn: async () => {
      const result: Registration[] = []
      const size = 500
      for (;;) {
        let query = supabase
          .from('recap_register')
          .select('event_id,member_id,name,group,status,inactive')
        if (eventId) query = query.eq('event_id', eventId)
        const { data, error } = await query
          .order('event_id')
          .order('member_id')
          .range(result.length, result.length + size - 1)
        if (error) throw error
        result.push(...data)
        if (data.length < size) return result
      }
    },
  })
}
