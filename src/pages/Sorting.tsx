import { useState } from 'react'
import { TeamEditor } from './TeamEditor'
import { useSavedSchedules } from '../hooks/useSavedSchedules'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Shuffle } from 'lucide-react'
import { useEvents } from '../hooks/useEvents'
import { useMembers } from '../hooks/useMembers'
import { supabase } from '../lib/supabase'
import { getAdminToken } from '../lib/admin'
import { useSortingClock } from '../hooks/useSortingClock'
import { sortingDeadline, wibDate, canShuffle, remainingTeams, balanced, isSorting, labels, shuffleTeams, validSizes } from '../lib/sorting'
import { eventDay, sortingPoster } from '../lib/sortingPoster'
import type { Event, Member } from '../types'

async function schedule(id: string, teams?: string[][]) {
  const {data,error} = await supabase.rpc('admin_sorting_schedule', {
    p_token: getAdminToken(), p_event_id: id, p_teams: teams,
  })
  if (error) throw error
  return data as string[][] | null
}

export default function Sorting() {
  const [params] = useSearchParams()
  const events = useEvents()
  const now = useSortingClock(events.data)
  const event = events.data?.find(e => e.id === params.get('kegiatan') && isSorting(e.title))
  return <div className="space-y-5">
    <Link to="/kegiatan" className="text-sm font-semibold">← Kegiatan</Link>
    <h1 className="page-title">Pembagian kelompok</h1>
    {event ? <Roster key={event.id} event={event} locked={!canShuffle(event, now)}/> :
      <p>{events.isLoading ? 'Memuat kegiatan…' : 'Pilih kegiatan pemilahan sampah dari daftar kegiatan.'}</p>}
  </div>
}

function Roster({event, locked}: {event: Event; locked: boolean}) {
  const roster = useMembers(event.id, !locked)
  const saved = useQuery({queryKey:['schedule', event.id], queryFn:() => schedule(event.id)})
  if (roster.isError || saved.isError) return <p role="alert">Jadwal gagal dimuat. <button className="action"
    onClick={() => {void roster.refetch(); void saved.refetch()}}>Coba lagi</button></p>
  if (!roster.data || saved.data === undefined) return <p>Memuat peserta…</p>
  if (locked) {
    if (!saved.data && !event.time && event.date === wibDate()) return <p>Isi jam mulai di halaman Kegiatan untuk mengacak kelompok sebelum kegiatan.</p>
    if (!saved.data) return <p>Waktu pengacakan sudah berakhir. Tidak ada pembagian kelompok yang tersimpan.</p>
    const names = new Map(roster.data.map(member => [member.id, member.name]))
    return <div className="panel p-5 space-y-4 max-w-2xl mx-auto">
      <h2 className="font-bold">Jadwal tersimpan · {eventDay(event.date)}</h2>
      <p className="text-text-muted">Waktu pengacakan sudah berakhir. Pembagian kelompok terkunci.</p>
      <ScheduleResult event={event} result={saved.data.map(team => team.map(id => names.get(id) ?? 'Nama tidak tersedia'))} />
    </div>
  }
  const eligible = roster.data.filter(m => m.status !== 'izin')
  const excused = roster.data.filter(m => m.status === 'izin').map(m => m.name)
  return <Editor event={event} members={eligible} excused={excused} saved={saved.data}/>
}

function Editor({event,members,saved,excused}: {event: Event; excused: string[]; members: (Member & {status?:string|null})[]; saved:string[][]|null}) {
  const client = useQueryClient()
  const events = useEvents()
  const index = useSavedSchedules(true)
  const prior = (events.data ?? [])
    .filter(e => isSorting(e.title) && sortingDeadline(e) < sortingDeadline(event) && index.data?.includes(e.id))
    .sort((a,b) => sortingDeadline(b) - sortingDeadline(a))
  const history = useQuery({
    queryKey:['rotation', event.id, prior.map(e=>e.id)],
    enabled: !!index.data,
    queryFn: async () => {
      const groups = await Promise.all(prior.map(e=>schedule(e.id)))
      return groups.filter(g=>g!==null)
    },
  })
  const lockKey = 'aptama:locks:'+event.id
  const [editor, setEditor] = useState(() => {
    let pins: string[] = []
    try {
      const stored = JSON.parse(localStorage.getItem(lockKey) ?? '{}')
      pins = saved?.flatMap((team,i)=>team.filter(id=>stored[id]===i)) ?? []
    } catch { /* Storage can be disabled. */ }
    return {
      selection: saved?.flat() ?? null as string[]|null,
      custom: saved?.map(t=>t.length) ?? null as number[]|null,
      draft: null as string[][]|null,
      pins,
    }
  })
  const [undo, setUndo] = useState<typeof editor[]>([])
  const {selection,custom,draft,pins} = editor
  function change(patch: Partial<typeof editor>) {
    setUndo(prev=>[...prev.slice(-49),editor])
    setEditor({...editor,...patch})
    save.reset()
  }
  function setCustom(next: number[]|null) { change({custom:next}) }
  const [search,setSearch] = useState('')
  const ids = members.filter(m => !selection || selection.includes(m.id)).map(m => m.id)
  const n = ids.length
  const teams = draft ?? saved
  const remaining = teams && remainingTeams(teams, ids)
  const removed = remaining && teams && n < teams.flat().length
  const sizes = removed && (!custom || custom.every((v,i) => v === teams[i].length))
    ? balanced(n) : custom ?? balanced(n)
  const total = sizes.reduce((a,b) => a+b,0)
  const names = new Map(members.map(m => [m.id,m.name]))
  const stale = teams && (teams.flat().length !== n || teams.some((team,i) =>
    team.length !== sizes[i] || team.some(id => !ids.includes(id))))
  const result = teams && !stale ? teams.map(team => team.map(id => names.get(id)!)) : null
  const activePins = pins.filter(id => ids.includes(id))
  const conflict = teams?.some((team,i) => team.filter(id=>activePins.includes(id)).length > sizes[i])
  const [storageError,setStorageError] = useState(false)
  const save = useMutation({
    mutationFn:(groups:string[][]) => schedule(event.id,groups),
    onSuccess:data => {
      client.setQueryData(['schedule',event.id],data)
      void client.invalidateQueries({queryKey:['saved-schedules']})
      void client.invalidateQueries({queryKey:['rotation']})
      const kept = pins.filter(id=>data?.flat().includes(id))
      try {
        localStorage.setItem(lockKey,JSON.stringify(Object.fromEntries(kept.map(id=>[id,data?.findIndex(t=>t.includes(id))]))))
        setStorageError(false)
      } catch { setStorageError(true) }
      setEditor({selection:data?.flat() ?? null,custom:data?.map(t=>t.length) ?? null,draft:null,pins:kept})
      setUndo([])
    },
    onError:() => client.invalidateQueries({queryKey:['members']}),
  })
  function select(next:string[]|null) {
    change({selection:next, custom:null, pins:pins.filter(id=>!next || next.includes(id))})
  }
  function apply(groups:string[][], locked:string[]) {
    change({draft:groups,selection:groups.flat(),custom:groups.map(t=>t.length),pins:locked})
  }
  function shuffle(all:boolean) {
    if (!history.data || (all && activePins.length && !confirm('Buka semua kunci dan acak seluruh peserta terpilih?'))) return
    const locked = all ? [] : activePins
    apply(shuffleTeams(ids,sizes,{current:teams,locked,history:history.data}),locked)
  }
  return <>
    <p className="text-text-muted">{event.title} · {eventDay(event.date)}</p>
    <div className="grid gap-5 lg:grid-cols-[minmax(320px,2fr)_3fr] items-start">
      <fieldset disabled={save.isPending} className="panel p-4 sm:p-5 space-y-4 min-w-0">
        <h2 className="font-bold text-lg">{n} dari {members.length} peserta dipilih</h2>
        <p className="text-sm text-text-muted">Anggota aktif yang belum absen tetap ikut. Yang izin otomatis dikecualikan.</p>
        <p className="text-sm text-text-muted">{event.time ? 'Pengacakan ditutup pukul ' + event.time.slice(0, 5) + ' WIB pada hari kegiatan.' : 'Isi jam mulai sebelum hari kegiatan. Tanpa jam mulai, pengacakan ditutup pada awal hari kegiatan (WIB).'}</p>
        {excused.length > 0 && <details className="text-sm">
          <summary className="cursor-pointer font-semibold">{excused.length} anggota izin</summary>
          <ul>{excused.map((name,i) => <li key={i}>{name}</li>)}</ul>
        </details>}
        <div className="flex flex-wrap gap-2">
          <button className="action" onClick={() => select(null)}>Pilih semua</button>
          <button className="action" onClick={() => select(members.filter(m => m.status==='hadir').map(m => m.id))}>Hadir saja</button>
          <button className="action" onClick={() => select([])}>Kosongkan</button>
        </div>
        <input type="search" aria-label="Cari peserta" value={search} onChange={e => setSearch(e.target.value)}
          className="border border-border rounded-xl p-3 w-full bg-bg-input" placeholder="Cari nama peserta"/>
        <div className="max-h-60 overflow-auto divide-y divide-border">
          {members.filter(m => m.name.toLowerCase().includes(search.trim().toLowerCase())).map(m =>
            <label key={m.id} className="flex items-center gap-3 min-h-11 py-2 text-sm wrap-anywhere cursor-pointer">
              <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={ids.includes(m.id)}
                onChange={e => select(e.target.checked ? [...ids,m.id] : ids.filter(id => id!==m.id))}/>
              {m.name}
            </label>)}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="font-bold grow">Kuota kelompok</h2>
          <button className="action" onClick={() => setCustom(null)}>Bagi rata</button>
          {n===28 && <button className="action" onClick={() => setCustom([4,6,5,7,6])}>4–6–5–7–6</button>}
        </div>
        <div className="grid grid-cols-3 gap-3">
          {labels.map((label,i) => <label key={label} className="text-sm font-semibold">{label}
            <input type="number" min={0} max={n} value={Number.isNaN(sizes[i])?'':sizes[i]}
              onChange={e => setCustom(sizes.map((v,j) => i===j ? e.target.valueAsNumber : v))}
              className="block mt-1 w-full p-2 rounded-lg border border-border bg-bg-input"/>
          </label>)}
        </div>
        {!validSizes(sizes,n) && <p role="status" className="text-sm text-danger">{!n ? 'Pilih peserta terlebih dahulu.' :
          'Isi kuota dengan bilangan bulat positif atau nol. Total harus '+n+' orang'+(Number.isFinite(total)?', saat ini '+total:'')+'.'}</p>}
        {removed && n > 0 && <div className="space-y-2">
          <p role="status" className="text-sm">{teams.flat().length - n} peserta keluar dari pilihan. Pertahankan kelompok lainnya atau acak ulang.</p>
          <button className="action w-full" onClick={() => {
            apply(remaining,activePins)
          }}>Keluarkan tanpa mengacak</button>
        </div>}
        {history.isError || index.isError ? <p role="alert">Riwayat gagal dimuat. <button className="action"
          onClick={()=>{void index.refetch();void history.refetch()}}>Coba lagi</button></p> :
          <p className="text-sm text-text-muted">{!history.data ? 'Memuat riwayat…' : prior.length ?
            'Rotasi dari '+prior.length+' jadwal tersimpan. Tugas terakhir dihindari selama kuota memungkinkan.' :
            'Belum ada riwayat. Simpan jadwal ini sebagai acuan rotasi berikutnya.'}</p>}
        {conflict && <p role="alert">Kuota lebih kecil dari jumlah posisi terkunci. Tambah kuota atau acak semua.</p>}
        <button className="action primary w-full" disabled={!validSizes(sizes,n) || !history.data || history.isError || index.isError || conflict || activePins.length===n}
          onClick={() => shuffle(false)}>
          <Shuffle size={17}/>{activePins.length ? 'Acak yang tidak terkunci' : teams ? 'Acak ulang' : 'Acak kelompok'}
        </button>
        {activePins.length>0 && <button className="action w-full" disabled={!validSizes(sizes,n)||!history.data||history.isError||index.isError}
          onClick={()=>shuffle(true)}>Acak semua</button>}
      </fieldset>
      <fieldset disabled={save.isPending} className="panel p-4 sm:p-5 space-y-4 min-w-0">
        <div className="flex gap-2 flex-wrap items-center">
          <h2 className="font-bold grow">{draft ? 'Pratinjau' : saved ? 'Jadwal tersimpan' : 'Hasil pembagian'}</h2>
          {!!undo.length && <button className="action" onClick={()=>{
            setEditor(undo.at(-1)!)
            setUndo(undo.slice(0,-1))
            save.reset()
          }}>Urungkan</button>}
          {result && draft && <button className="action primary" disabled={save.isPending}
            onClick={() => {if (!saved || confirm('Ganti jadwal tersimpan untuk kegiatan ini?')) save.mutate(draft)}}>
            {save.isPending ? 'Menyimpan…' : 'Simpan jadwal'}</button>}
        </div>
        {storageError && <p role="alert">Jadwal tersimpan, tetapi browser gagal menyimpan kunci.</p>}
        {activePins.length>0 && <p className="text-sm text-text-muted">{activePins.length} posisi terkunci. Kunci disimpan di browser ini saat jadwal disimpan.</p>}
        {save.isError && <p role="alert">Jadwal gagal disimpan. Periksa peserta dan coba lagi.</p>}
        {stale ? <p role="status">Peserta atau kuota berubah. Perbarui pembagian sebelum menyimpan.</p> :
          !result ? <p className="text-text-muted">Pilih peserta dan tekan Acak kelompok untuk melihat jadwal RT 01–04 dan Pemilahan.</p> :
          <>
            <TeamEditor teams={teams!} names={names} locked={activePins} apply={apply}/>
            <ScheduleResult event={event} result={result} editable/>
          </>}
      </fieldset>
    </div>
  </>
}

function ScheduleResult({event, result, editable}: {event: Event; result: string[][]; editable?: boolean}) {
  const poster = useQuery({
    queryKey:['poster',event.date,result], queryFn:() => sortingPoster(event.date,result),
    gcTime:0, staleTime:Infinity,
  })
  return <>
    {poster.data && <a className="action" href={poster.data} download={'APTAMA-Pilah-Sampah-'+event.date+'.png'}>
      <Download size={16}/>Unduh PNG
    </a>}
    {poster.isError && <p role="alert">Gambar gagal dibuat.</p>}
    {poster.data && <img className="w-full border border-border" src={poster.data} alt="Pembagian kelompok pilah sampah"/>}
    {!editable && <details>
      <summary className="cursor-pointer font-semibold">Daftar nama per kelompok</summary>
      {result.map((team,i) => <div key={labels[i]} className="mt-3">
        <strong>{labels[i]} · {team.length} orang</strong>
        <ol className="list-decimal pl-6 wrap-anywhere">
          {team.map((name,j) => <li key={j}>{name}</li>)}
        </ol>
      </div>)}
    </details>}
  </>
}
