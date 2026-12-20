import { useQuery } from '@tanstack/react-query'
import { getAdminToken } from '../lib/admin'
import { supabase } from '../lib/supabase'

export function useSavedSchedules(isAdmin: boolean) {
  return useQuery({
    queryKey: ['saved-schedules'],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_saved_schedules', { p_token: getAdminToken() })
      if (error) throw error
      return (data as { event_id: string }[]).map(row => row.event_id)
    },
  })
}
