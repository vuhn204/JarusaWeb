import { useCallback, useEffect, useState } from 'react'
import { Check, Mail, RotateCcw, Trash2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { Badge, Modal } from '../components/ui'
import { fmtTime } from '../data/mock'
import { api } from '../services/api'

export default function AdminMessages() {
  const { user, notify } = useApp()
  const [data, setData] = useState({ messages: [], subscribers: [] })
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('pendientes')
  const [del, setDel] = useState(null)

  const load = useCallback(async () => {
    try { setData(await api('GET', '/messages', { user: user.email })); setErr('') } catch (e) { setErr(e.message) } finally { setLoading(false) }
  }, [user.email])
  useEffect(() => { load() }, [load])

  const toggle = async (m) => {
    try {
      await api('PUT', `/messages/${m.id}`, { user: user.email, body: { answered: !m.answered } })
      notify(m.answered ? 'Mensaje marcado como pendiente' : 'Mensaje marcado como atendido')
      load()
    } catch (e) { notify(e.message, 'err') }
  }
  const remove = async () => {
    const { kind, item } = del
    try {
      await api('DELETE', kind === 'msg' ? `/messages/${item.id}` : `/subscribers/${encodeURIComponent(item.email)}`, { user: user.email })
      notify(kind === 'msg' ? 'Mensaje eliminado' : 'Suscripción eliminada')
      setDel(null); load()
    } catch (e) { notify(e.message, 'err') }
  }

  const pending = data.messages.filter((m) => !m.answered)
  const list = tab === 'pendientes' ? pending : tab === 'atendidos' ? data.messages.filter((m) => m.answered) : null
  const tabs = [['pendientes', `Pendientes (${pending.length})`], ['atendidos', `Atendidos (${data.messages.length - pending.length})`], ['newsletter', `Newsletter (${data.subscribers.length})`]]

  return (
    <div>
      <h1 className="mb-1 text-lg font-extrabold text-neutral-800">MENSAJES</h1>
      <p className="mb-4 text-xs text-neutral-500">Consultas enviadas desde «Ayuda por escrito» y correos suscritos a la newsletter.</p>
      {err && <p role="alert" className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">No se pudieron cargar los mensajes: {err}</p>}
      <div role="tablist" aria-label="Tipo de mensajes" className="mb-4 flex flex-wrap gap-2">
        {tabs.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold ${tab === id ? 'bg-brand text-white' : 'bg-neutral-100 text-neutral-600 hover:bg-jar-50'}`}>{label}</button>
        ))}
      </div>

      {loading ? <p className="text-xs text-neutral-500">Cargando…</p> : list ? (
        list.length === 0 ? (
          <div className="card grid place-items-center gap-2 py-12 text-center"><Mail size={22} className="text-jar-600" aria-hidden="true" /><p className="text-sm font-bold text-neutral-700">{tab === 'pendientes' ? 'No hay mensajes pendientes' : 'Aún no hay mensajes atendidos'}</p></div>
        ) : (
          <ul className="space-y-3">
            {list.map((m) => (
              <li key={m.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0"><b className="text-sm text-neutral-800">{m.name}</b> <a href={`mailto:${m.email}`} className="text-xs text-jar-700 underline">{m.email}</a><p className="text-[10px] text-neutral-500">{fmtTime(new Date(m.ts).toISOString())}</p></div>
                  <Badge className={m.answered ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}>{m.answered ? 'Atendido' : 'Pendiente'}</Badge>
                </div>
                <p className="mt-2 whitespace-pre-line break-words text-xs leading-relaxed text-neutral-700">{m.message}</p>
                <div className="mt-3 flex flex-wrap gap-3 text-[11px] font-bold">
                  <button onClick={() => toggle(m)} className="flex items-center gap-1 text-jar-600 hover:underline">{m.answered ? <><RotateCcw size={11} />Marcar como pendiente</> : <><Check size={11} />Marcar como atendido</>}</button>
                  <button onClick={() => setDel({ kind: 'msg', item: m })} aria-label={`Eliminar mensaje de ${m.name}`} className="flex items-center gap-1 text-neutral-500 hover:text-rose-600"><Trash2 size={11} />Eliminar</button>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : data.subscribers.length === 0 ? (
        <div className="card grid place-items-center gap-2 py-12 text-center"><Mail size={22} className="text-jar-600" aria-hidden="true" /><p className="text-sm font-bold text-neutral-700">Aún no hay suscripciones</p></div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">Correos suscritos a la newsletter</caption>
            <thead><tr className="border-b border-neutral-200 text-[10px] uppercase tracking-wider text-neutral-500"><th className="px-4 py-2.5">Correo</th><th className="px-4 py-2.5">Fecha</th><th className="px-4 py-2.5"><span className="sr-only">Acciones</span></th></tr></thead>
            <tbody className="divide-y divide-neutral-100">
              {data.subscribers.map((s) => (
                <tr key={s.email}><td className="px-4 py-2.5 font-semibold text-neutral-800">{s.email}</td><td className="px-4 py-2.5 text-neutral-600">{fmtTime(new Date(s.ts).toISOString())}</td>
                  <td className="px-4 py-2.5 text-right"><button onClick={() => setDel({ kind: 'sub', item: s })} aria-label={`Eliminar suscripción de ${s.email}`} className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-500 hover:text-rose-600"><Trash2 size={11} />Eliminar</button></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!del} onClose={() => setDel(null)} title={del?.kind === 'sub' ? 'Eliminar suscripción' : 'Eliminar mensaje'} width="max-w-sm">
        <p className="text-xs text-neutral-700">{del?.kind === 'sub' ? <>¿Quitar a <b>{del?.item.email}</b> de la newsletter?</> : <>¿Eliminar el mensaje de <b>{del?.item.name}</b>?</>} No se puede deshacer.</p>
        <div className="mt-4 flex gap-2"><button onClick={() => setDel(null)} className="btn-outline flex-1">CANCELAR</button><button onClick={remove} className="btn flex-1">ELIMINAR</button></div>
      </Modal>
    </div>
  )
}
