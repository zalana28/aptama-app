import { useRef, useState } from 'react'
import { ChevronRight, LockKeyhole, LockKeyholeOpen, UserMinus } from 'lucide-react'
import { labels } from '../lib/sorting'

interface Props {
  teams: string[][]
  names: Map<string,string>
  locked: string[]
  apply: (teams: string[][], locked: string[]) => void
}

export function TeamEditor({teams, names, locked, apply}: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [id, setId] = useState('')
  const [destination, setDestination] = useState(0)
  const [partner, setPartner] = useState('')
  const from = teams.findIndex(team => team.includes(id))
  const pinned = locked.includes(id)
  const options = teams[destination].filter(other => !locked.includes(other))
  function commit(next: string[][], pins = locked) {
    dialog.current?.close()
    apply(next, pins)
  }
  function relocate(swap: boolean) {
    if (from < 0 || pinned || from === destination || (swap && !options.includes(partner))) return
    const next = teams.map(team => [...team])
    if (swap) {
      next[from][next[from].indexOf(id)] = partner
      next[destination][next[destination].indexOf(partner)] = id
    } else {
      next[from] = next[from].filter(other => other !== id)
      next[destination].push(id)
    }
    commit(next)
  }
  return <>
    <p className="text-sm text-text-muted">Ketuk nama untuk pindah, tukar, kunci, atau keluarkan dari pembagian.</p>
    <div className="grid gap-4 sm:grid-cols-2 items-start">
      {teams.map((team, i) => <section key={i} className="rounded-xl border border-border overflow-hidden min-w-0 last:sm:col-span-2">
        <h3 className="flex justify-between bg-[#096b4f] text-white font-bold px-3 py-2">
          {labels[i]} <span className="text-sm">{team.length} orang</span>
        </h3>
        {!team.length && <p className="text-sm text-text-muted p-3">Belum ada peserta</p>}
        <ol className="divide-y divide-border">
          {team.map(member => <li key={member}>
            <button className="w-full min-h-11 flex items-center text-left px-3 py-2 gap-2 text-sm font-semibold hover:bg-primary/10 focus-visible:outline-primary -outline-offset-2"
              aria-label={'Atur '+names.get(member)+(locked.includes(member)?', terkunci':'')}
              onClick={() => {
                setId(member)
                setDestination(i === 0 ? 1 : 0)
                setPartner('')
                dialog.current?.showModal()
              }}>
              <span className="grow wrap-anywhere">{names.get(member)}</span>
              {locked.includes(member) ? <LockKeyhole className="shrink-0 text-primary" size={16}/> : <ChevronRight className="shrink-0 text-text-muted" size={16}/>}
            </button>
          </li>)}
        </ol>
      </section>)}
    </div>
    <dialog ref={dialog} aria-labelledby="person" className="panel m-auto p-5 w-[min(92vw,26rem)] max-h-[90dvh] overflow-y-auto text-text backdrop:bg-black/50">
      {from >= 0 && <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div><p className="text-sm text-text-muted">{labels[from]}</p>
            <h3 id="person" className="font-bold text-lg wrap-anywhere">{names.get(id)}</h3></div>
          <button className="action" onClick={() => dialog.current?.close()}>Tutup</button>
        </div>
        <button className="action w-full" onClick={() => commit(teams,pinned ? locked.filter(x=>x!==id) : [...locked,id])}>
          {pinned ? <LockKeyholeOpen size={16}/> : <LockKeyhole size={16}/>}
          {pinned ? 'Buka kunci' : 'Kunci posisi'}
        </button>
        {pinned ? <p>Buka kunci untuk mengubah posisi anggota ini.</p> : <>
          <label className="block text-sm font-semibold">Kelompok tujuan
            <select className="mt-1 border border-border rounded-xl p-3 bg-bg-input w-full" value={destination}
              onChange={e => {setDestination(Number(e.target.value));setPartner('')}}>
              {labels.map((label,i) => i!==from && <option key={i} value={i}>{label} ({teams[i].length} orang)</option>)}
            </select>
          </label>
          <button className="action primary w-full" onClick={() => relocate(false)}>Pindahkan ke {labels[destination]}</button>
          <p className="text-sm text-text-muted">Pindah mengubah kuota. Tukar posisi mempertahankan kuota.</p>
          {options.length ? <>
            <label className="block text-sm font-semibold">Tukar dengan
              <select className="mt-1 border border-border rounded-xl p-3 bg-bg-input w-full" value={partner} onChange={e=>setPartner(e.target.value)}>
                <option value="">Pilih anggota</option>
                {options.map(other => <option key={other} value={other}>{names.get(other)}</option>)}
              </select>
            </label>
            <button className="action w-full" disabled={!partner} onClick={() => relocate(true)}>Tukar posisi</button>
          </> : <p className="text-sm">Tidak ada anggota yang bisa ditukar di kelompok ini.</p>}
          <button className="action w-full text-danger" disabled={teams.flat().length===1}
            onClick={()=>commit(teams.map(team=>team.filter(other=>other!==id)))}>
            <UserMinus size={16}/> Keluarkan dari kelompok
          </button>
        </>}
      </div>}
    </dialog>
  </>
}
