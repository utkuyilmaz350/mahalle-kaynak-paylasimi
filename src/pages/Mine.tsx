import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../lib/store'
import type { DB, Listing, RequestStatus, User } from '../lib/types'
import ItemArt from '../components/ItemArt'
import { ago, Avatar, fmtDateTime, StatusBadge } from '../components/ui'

const REQ_LABEL: Record<RequestStatus, string> = {
  beklemede: 'Bekliyor', secildi: 'Seçildin', 'iptal-edildi': 'Eşleşme iptal', 'geri-cekildi': 'Geri çekildi', kapandi: 'Kapandı',
}

function todos(db: DB, me: User) {
  const out: { to: string; text: string; tone: string }[] = []
  for (const l of db.listings.filter((x) => x.ownerId === me.id)) {
    const n = db.requests.filter((r) => r.listingId === l.id && r.status === 'beklemede').length
    if (l.status === 'yayinda' && n) out.push({ to: `/ilan/${l.id}`, text: `“${l.title}” için ${n} talep var — birini seç`, tone: 'bg-mustard' })
    if (l.status === 'eslesti') out.push({ to: `/ilan/${l.id}`, text: `“${l.title}” eşleşti — teslim yeri ve saatini belirle`, tone: 'bg-sky' })
    if (l.status === 'teslim-planlandi') out.push({ to: `/ilan/${l.id}`, text: `“${l.title}” teslim edilecek — kodu girmeyi unutma`, tone: 'bg-rose' })
  }
  for (const m of db.matches.filter((x) => x.requesterId === me.id && x.status === 'aktif')) {
    const l = db.listings.find((x) => x.id === m.listingId)!
    out.push({ to: `/ilan/${l.id}`, text: m.code ? `“${l.title}” teslim kodun hazır — ${m.time ? fmtDateTime(m.time) : ''}` : `“${l.title}” için seçildin! Teslim planını gör`, tone: 'bg-moss text-sheet' })
  }
  return out
}

export default function Mine() {
  const { db, me } = useStore()
  const [tab, setTab] = useState<'verdiklerim' | 'taleplerim'>('verdiklerim')
  if (!me) return null
  const mine = db.listings.filter((l) => l.ownerId === me.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const reqs = db.requests.filter((r) => r.requesterId === me.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const given = mine.filter((l) => l.status === 'teslim-edildi').length
  const received = db.matches.filter((m) => m.requesterId === me.id && m.status === 'tamamlandi').length
  const t = todos(db, me)

  return (
    <div>
      <div className="flex flex-wrap items-center gap-5">
        <Avatar user={me} size={72} />
        <div>
          <p className="label-mono text-tomato">Panom</p>
          <h2 className="display text-5xl font-black">Merhaba, {me.name.split(' ')[0]}.</h2>
          <p className="text-ink-2">📍 {me.mahalle} · {me.role === 'admin' ? 'Yönetici' : 'Komşu'}</p>
        </div>
        <div className="ml-auto flex gap-3">
          <Stat n={given} t="verdin" /><Stat n={received} t="aldın" /><Stat n={mine.filter((l) => l.status === 'yayinda').length} t="panoda" />
        </div>
      </div>

      <section className="mt-10">
        <h3 className="label-mono mb-3">Sırada ne var?</h3>
        {t.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-ink p-5 text-ink-2">Bekleyen bir işin yok. ☕ <Link to="/ilan-ver" className="font-semibold text-ink underline">Yeni bir ilan ver</Link> ya da <Link to="/" className="font-semibold text-ink underline">panoya göz at</Link>.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {t.map((x, i) => (
              <li key={i}><Link to={x.to} className={`inked-sm reveal flex items-center justify-between gap-3 rounded-xl p-4 font-semibold ${x.tone}`} style={{ animationDelay: `${i * 50}ms` }}>{x.text}<span aria-hidden>→</span></Link></li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-12 flex gap-6 border-b-2 border-ink">
        {(['verdiklerim', 'taleplerim'] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={`display -mb-[2px] border-b-4 pb-2 text-2xl font-bold ${tab === k ? 'border-tomato' : 'border-transparent text-ink-2'}`}>
            {k === 'verdiklerim' ? `İlanlarım (${mine.length})` : `Taleplerim (${reqs.length})`}
          </button>
        ))}
      </div>

      {tab === 'verdiklerim' ? (
        <ul className="mt-6 space-y-3">
          {mine.length === 0 && <p className="text-ink-2">Henüz ilan vermedin.</p>}
          {mine.map((l) => <Row key={l.id} l={l} right={<span className="text-sm text-ink-2">{db.requests.filter((r) => r.listingId === l.id && r.status === 'beklemede').length} bekleyen talep</span>} />)}
        </ul>
      ) : (
        <ul className="mt-6 space-y-3">
          {reqs.length === 0 && <p className="text-ink-2">Henüz talep göndermedin.</p>}
          {reqs.map((r) => {
            const l = db.listings.find((x) => x.id === r.listingId)!
            return <Row key={r.id} l={l} sub={`“${r.note}” · ${ago(r.createdAt)}`} right={<span className="label-mono rounded-full border-2 border-ink px-2 py-0.5 !text-[.6rem]">{REQ_LABEL[r.status]}</span>} />
          })}
        </ul>
      )}
    </div>
  )
}

function Stat({ n, t }: { n: number; t: string }) {
  return <div className="inked-sm rounded-xl bg-sheet px-4 py-2 text-center"><p className="display text-3xl font-black">{n}</p><p className="label-mono !text-[.6rem] text-ink-2">{t}</p></div>
}

function Row({ l, sub, right }: { l: Listing; sub?: string; right: React.ReactNode }) {
  return (
    <li>
      <Link to={`/ilan/${l.id}`} className="flex items-center gap-4 rounded-xl border-2 border-ink bg-sheet p-3 transition hover:-translate-y-0.5 hover:shadow-[3px_3px_0_var(--color-ink)]">
        <div className="h-16 w-20 shrink-0 overflow-hidden rounded-md border-2 border-ink">
          {l.photo ? <img src={l.photo} alt="" className="h-full w-full object-cover" /> : <ItemArt category={l.category} seed={l.id} className="h-full w-full" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="display truncate text-lg font-bold">{l.title}</p>
          <div className="mt-0.5 flex items-center gap-2"><StatusBadge status={l.status} />{sub && <span className="truncate text-sm italic text-ink-2">{sub}</span>}</div>
        </div>
        <div className="hidden shrink-0 sm:block">{right}</div>
      </Link>
    </li>
  )
}
