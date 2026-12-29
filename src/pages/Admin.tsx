import { useState } from 'react'
import { Link } from 'react-router-dom'
import { store, useStore } from '../lib/store'
import * as E from '../lib/engine'
import type { ListingStatus } from '../lib/types'
import { STATUS_LABEL } from '../lib/types'
import ItemArt from '../components/ItemArt'
import { ago, StatusBadge, useAction } from '../components/ui'

export default function Admin() {
  const { db, me } = useStore()
  const run = useAction()
  const [filter, setFilter] = useState<ListingStatus | 'hepsi'>('hepsi')
  if (!me) return null
  const list = db.listings.filter((l) => filter === 'hepsi' || l.status === filter).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const counts = Object.fromEntries((Object.keys(STATUS_LABEL) as ListingStatus[]).map((s) => [s, db.listings.filter((l) => l.status === s).length]))
  const recent = db.events.slice(-12).reverse()

  return (
    <div>
      <p className="label-mono text-tomato">Yönetim masası</p>
      <h2 className="display text-5xl font-black">Pano denetimi</h2>
      <p className="mt-2 text-ink-2">Uygunsuz ilanları (kişisel bilgi içeren fotoğraf, satış ilanı vb.) gerekçe yazarak kaldırabilirsiniz. Tüm işlemler durum geçmişine kaydedilir.</p>

      <div className="mt-6 flex flex-wrap gap-2">
        <button className="chip" aria-pressed={filter === 'hepsi'} onClick={() => setFilter('hepsi')}>Hepsi · {db.listings.length}</button>
        {(Object.keys(STATUS_LABEL) as ListingStatus[]).map((s) => (
          <button key={s} className="chip" aria-pressed={filter === s} onClick={() => setFilter(s)}>{STATUS_LABEL[s]} · {counts[s]}</button>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="inked overflow-hidden rounded-2xl bg-sheet">
          <table className="w-full text-sm">
            <thead className="bg-ink text-left text-sheet">
              <tr><th className="p-3">İlan</th><th className="hidden p-3 sm:table-cell">Sahibi</th><th className="p-3">Durum</th><th className="p-3" /></tr>
            </thead>
            <tbody>
              {list.map((l) => {
                const owner = db.users.find((u) => u.id === l.ownerId)
                return (
                  <tr key={l.id} className="border-t-2 border-dashed border-ink/30">
                    <td className="p-3">
                      <Link to={`/ilan/${l.id}`} className="flex items-center gap-3 hover:underline">
                        <span className="h-10 w-12 shrink-0 overflow-hidden rounded border-2 border-ink">{l.photo ? <img src={l.photo} alt="" className="h-full w-full object-cover" /> : <ItemArt category={l.category} seed={l.id} className="h-full w-full" />}</span>
                        <span className="font-semibold">{l.title}</span>
                      </Link>
                    </td>
                    <td className="hidden p-3 text-ink-2 sm:table-cell">{owner?.name}<br /><span className="text-xs">{l.mahalle}</span></td>
                    <td className="p-3"><StatusBadge status={l.status} /></td>
                    <td className="p-3 text-right">
                      {l.status !== 'kaldirildi' && (
                        <button
                          className="rounded-full border-2 border-ink px-3 py-1 text-xs font-bold hover:bg-tomato hover:text-sheet"
                          onClick={() => {
                            const reason = prompt(`“${l.title}” kaldırılsın mı? Gerekçe:`)
                            if (reason !== null) run(() => store.run((d, c) => E.adminRemoveListing(d, c, me.id, l.id, reason)), 'İlan kaldırıldı.')
                          }}
                        >
                          Kaldır
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <aside>
          <h3 className="label-mono mb-3">Son hareketler</h3>
          <ol className="space-y-2">
            {recent.map((e) => {
              const l = db.listings.find((x) => x.id === e.listingId)
              const actor = db.users.find((u) => u.id === e.actorId)
              return (
                <li key={e.id} className="rounded-xl border-2 border-ink bg-sheet p-3 text-sm">
                  <p><b>{actor?.name}</b> · {l?.title}</p>
                  <p className="text-ink-2">{e.from ? `${STATUS_LABEL[e.from]} → ` : ''}{STATUS_LABEL[e.to]} · {ago(e.at)}</p>
                </li>
              )
            })}
          </ol>
        </aside>
      </div>
    </div>
  )
}
