import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { getAdminToken } from '../lib/admin'
import type { Member } from '../types'

export interface AdminMember extends Member {
  active: boolean
  phone?: string
  created_at?: string
}

export type MemberInput = { name: string; group?: string; phone?: string }

export function useMembers(eventId?: string, currentOnly = false) {
  return useQuery({
    queryKey: ['members', eventId, currentOnly],
    refetchInterval: 15000,
    queryFn: async () => {
      const roster = currentOnly ? 'current_event_members' : 'event_members'
      const query = eventId
        ? supabase.from(roster).select('id, name, group, status').eq('event_id', eventId)
        : supabase.from('active_members').select('id, name, group')
      const { data, error } = await query.order('name')
      if (error) throw error
      return (data ?? []) as (Member & { status?: string | null })[]
    },
  })
}

// Admin-only: includes phone (goes through admin_members_with_status RPC + session).
export function useAdminMembers() {
  return useQuery({
    queryKey: ['admin-members'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_members_with_status', {
        p_token: getAdminToken(),
      })
      if (error) throw error
      return (data ?? []) as AdminMember[]
    },
  })
}

export function useAddMember() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (member: MemberInput) => {
      const { data, error } = await supabase.rpc('admin_add_member', {
        p_token: getAdminToken(),
        p_name: member.name,
        p_group: member.group ?? null,
        p_phone: member.phone ?? null,
      })
      if (error) throw error
      return { id: data as string, ...member } as Member
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members'] })
      qc.invalidateQueries({ queryKey: ['admin-members'] })
    },
  })
}

export function useUpdateMember() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...updates }: MemberInput & { id: string }) => {
      const { error } = await supabase.rpc('admin_update_member', {
        p_token: getAdminToken(),
        p_member_id: id,
        p_name: updates.name ?? null,
        p_group: updates.group ?? null,
        p_phone: updates.phone ?? null,
      })
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members'] })
      qc.invalidateQueries({ queryKey: ['admin-members'] })
    },
  })
}

export function useDeleteMember() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('admin_delete_member', {
        p_token: getAdminToken(),
        p_member_id: id,
      })
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members'] })
      qc.invalidateQueries({ queryKey: ['admin-members'] })
    },
  })
}

export function useSetMemberActive() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, active }: AdminMember) => {
      const { error } = await supabase.rpc('admin_set_member_active', {
        p_token: getAdminToken(), p_member_id: id, p_active: !active,
      })
      if (error) throw error
    },
    onSuccess: () => client.invalidateQueries(),
  })
}
