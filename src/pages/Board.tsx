import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useStore } from '../lib/store'
import { stats } from '../lib/engine'
import type { Category, Condition, Mahalle } from '../lib/types'
import { CATEGORIES, CATEGORY_LABEL, CONDITIONS, CONDITION_LABEL, MAHALLELER } from '../lib/types'
import { Flyer, MahalleMap } from '../components/ui'

const ICON: Record<Category, string> = { kitap: '📚', kiyafet: '🧥', ev: '🫖', oyuncak: '🧩', ekipman: '🔧', kirtasiye: '✏️' }
type Show = 'yayinda' | 'tumu' | 'teslim'

export default function Board() {
  const { db, me } = useStore()
  const [params, setParams] = useSearchParams()
  const mahalle = (MAHALLELER as readonly string[]).includes(params.get('m') ?? '') ? (params.get('m') as Mahalle) : null
  const cat = (CATEGORIES as readonly string[]).includes(params.get('k') ?? '') ? (params.get('k') as Category) : null
  const [cond, setCond] = useState<Condition | null>(null)
  const [q, setQ] = useState('')
  const [show, setShow] = useState<Show>('yayinda')
  const [sort, setSort] = useState<'yeni' | 'az-talep'>('yeni')

  const setParam = (k: string, v: string | null) => {
    const p = new URLSearchParams(params)
    v ? p.set(k, v) : p.delete(k)
    setParams(p, { replace: true })
  }

  const visible = db.listings.filter((l) => l.status !== 'kaldirildi' && l.status !== 'iptal')
  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    for (const l of visible) if (l.status === 'yayinda' && (!cat || l.category === cat)) c[l.mahalle] = (c[l.mahalle] ?? 0) + 1
    return c
  }, [visible, cat])

  const reqCount = (id: string) => db.requests.filter((r) => r.listingId === id && r.status === 'beklemede').length
  const needle = q.trim().toLocaleLowerCase('tr')
  const list = visible
    .filter((l) => show === 'tumu' || (show === 'yayinda' ? l.status === 'yayinda' : l.status === 'teslim-edildi'))
    .filter((l) => !mahalle || l.mahalle === mahalle)
    .filter((l) => !cat || l.category === cat)
    .filter((l) => !cond || l.condition === cond)
    .filter((l) => !needle || `${l.title} ${l.description}`.toLocaleLowerCase('tr').includes(needle))
    .sort((a, b) => (sort === 'yeni' ? b.createdAt.localeCompare(a.createdAt) : reqCount(a.id) - reqCount(b.id)))

  const st = stats(db)

  return (
    <div>
      {/* Manşet */}
      <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="label-mono mb-3 inline-block -rotate-1 bg-mustard px-2 py-1">Bu hafta mahallede</p>
          <h2 className="display text-[2.6rem] font-black leading-[.95] sm:text-[3.8rem]">
            Dolapta bekleyen <em className="text-tomato">bir şey</em>,<br />
            sokağın karşısında <span className="relative inline-block">
              <span className="relative z-10">birinin ihtiyacı.</span>
              <span className="absolute inset-x-0 bottom-1 -z-0 h-4 -rotate-1 bg-sky" />
            </span>
          </h2>
          <p className="mt-5 max-w-xl text-lg text-ink-2">
            Kullanmadığın kitabı, kıyafeti, eşyayı ilan et. Talepleri oku, ihtiyacı en çok olana sen karar ver.
            Teslim tek kullanımlık kodla onaylanır; kim, neyi, ne zaman aldı — hepsi tek çizelgede.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to={me ? '/ilan-ver' : '/giris'} className="btn btn-primary">Eşya ilan et →</Link>
            <button type="button" className="btn btn-ghost" onClick={() => document.getElementById('pano')?.scrollIntoView({ behavior: 'smooth' })}>Panoya göz at</button>
          </div>
          <dl className="mt-8 grid max-w-md grid-cols-3 gap-3">
            {[
              [st.byStage.ilanda, 'yayında'],
              [st.byStage.eslesti + st.byStage.planlandi, 'yolda'],
              [st.totalReused, 'yeniden kullanıldı'],
            ].map(([n, t]) => (
              <div key={t as string} className="inked-sm rounded-xl bg-sheet p-3">
                <dt className="label-mono !text-[.6rem] text-ink-2">{t}</dt>
                <dd className="display text-3xl font-black">{n}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="inked relative rounded-3xl bg-sheet p-4">
          <div className="mb-1 flex items-center justify-between">
            <p className="label-mono">Yeşilvadi · mahalle seç</p>
            {mahalle && <button className="label-mono text-tomato underline" onClick={() => setParam('m', null)}>Tümü</button>}
          </div>
          <MahalleMap value={mahalle} onChange={(m) => setParam('m', m)} counts={counts} />
          <p className="mt-1 text-xs text-ink-2">Harita temsilidir; konum (GPS) kullanılmaz. Rakamlar yayındaki ilan sayısıdır.</p>
          <span className="stamp absolute -right-3 -top-4 bg-paper text-[.7rem] text-moss">GPS YOK</span>
        </div>
      </section>

      {/* Filtreler */}
      <section id="pano" className="mt-14 scroll-mt-4">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <h2 className="display text-4xl font-black">
            Pano{mahalle && <span className="text-tomato"> · {mahalle}</span>}
          </h2>
          <div className="flex rounded-full border-2 border-ink bg-sheet p-1 text-sm font-semibold">
            {(['yayinda', 'teslim', 'tumu'] as Show[]).map((s) => (
              <button key={s} onClick={() => setShow(s)} className={`rounded-full px-3 py-1 ${show === s ? 'bg-ink text-sheet' : ''}`}>
                {s === 'yayinda' ? 'Yayında' : s === 'teslim' ? 'Teslim edilenler' : 'Tümü'}
              </button>
            ))}
          </div>
        </div>

        <div className="inked-sm flex flex-col gap-3 rounded-2xl bg-sheet p-3 sm:p-4">
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setParam('k', cat === c ? null : c)}>
                <span aria-hidden>{ICON[c]}</span>{CATEGORY_LABEL[c]}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input className="field" placeholder="Ara: ör. kalkülüs, mont, lego…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="İlanlarda ara" />
            <select className="field sm:max-w-[200px]" value={cond ?? ''} onChange={(e) => setCond((e.target.value || null) as Condition | null)} aria-label="Durum">
              <option value="">Her durum</option>
              {CONDITIONS.map((c) => <option key={c} value={c}>{CONDITION_LABEL[c]}</option>)}
            </select>
            <select className="field sm:max-w-[220px]" value={sort} onChange={(e) => setSort(e.target.value as 'yeni' | 'az-talep')} aria-label="Sırala">
              <option value="yeni">En yeni</option>
              <option value="az-talep">En az talep alan</option>
            </select>
          </div>
        </div>

        <p className="label-mono mt-6 text-ink-2">{list.length} ilan</p>
        {list.length === 0 ? (
          <div className="mt-6 rounded-3xl border-2 border-dashed border-ink p-12 text-center">
            <p className="display text-3xl font-bold">Burası şimdilik boş.</p>
            <p className="mt-2 text-ink-2">Filtreleri gevşetin — ya da ilk ilanı siz verin.</p>
          </div>
        ) : (
          <div className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {list.map((l, i) => <Flyer key={l.id} listing={l} db={db} index={i} />)}
          </div>
        )}
      </section>
    </div>
  )
}
