import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useStore, store } from '../lib/store'
import { stats } from '../lib/engine'
import { CATEGORY_LABEL, CATEGORIES, ILCE } from '../lib/types'
import { Avatar } from './ui'

export default function Layout() {
  const { db, me } = useStore()
  const nav = useNavigate()
  const st = stats(db)
  const incoming = me
    ? db.requests.filter((r) => r.status === 'beklemede' && db.listings.some((l) => l.id === r.listingId && l.ownerId === me.id && l.status === 'yayinda')).length
    : 0
  const today = new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const ticker = [
    `${st.totalReused} eşya yeni sahibine ulaştı`,
    ...CATEGORIES.filter((c) => st.reused[c]).map((c) => `${CATEGORY_LABEL[c]}: ${st.reused[c]} teslim`),
    `${st.byStage.ilanda} ilan talep bekliyor`,
    'Satış yok, kargo yok — yalnızca komşuluk',
    'DEMO VERİSİ · gerçek etki değildir',
  ]

  const link = ({ isActive }: { isActive: boolean }) =>
    `relative whitespace-nowrap px-1 py-1 font-semibold transition-colors ${isActive ? 'text-tomato squiggle' : 'hover:text-tomato'}`

  return (
    <div className="min-h-screen">
      <div className="overflow-hidden border-b-2 border-ink bg-ink py-1.5 text-sheet" aria-hidden>
        <div className="marquee label-mono">
          {[...ticker, ...ticker].map((t, i) => <span key={i}>✦ {t}</span>)}
        </div>
      </div>

      <header className="mx-auto max-w-6xl px-4 pt-5">
        <div className="flex items-center justify-between border-b-2 border-ink pb-2 text-ink-2">
          <span className="label-mono hidden sm:inline">{today}</span>
          <span className="label-mono">{ILCE} İlçesi · Pilot</span>
          <span className="label-mono hidden sm:inline">Sayı {String(db.listings.length).padStart(3, '0')}</span>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4 py-4">
          <NavLink to="/" className="group">
            <h1 className="display text-[2.4rem] font-black leading-[.85] sm:text-[3.6rem]">
              Mahalle<span className="text-tomato">.</span>
              <span className="block text-[1.05rem] font-medium italic tracking-normal text-ink-2 sm:text-[1.35rem]">
                kaynak paylaşımı — <span className="group-hover:text-tomato">atma, komşuna ver</span>
              </span>
            </h1>
          </NavLink>
          <div className="flex items-center gap-3">
            {me ? (
              <>
                <NavLink to="/ilan-ver" className="btn btn-primary">＋ İlan ver</NavLink>
                <button className="flex items-center gap-2 rounded-full border-2 border-ink bg-sheet py-1 pl-1 pr-3" onClick={() => nav('/panom')} title="Panom">
                  <Avatar user={me} size={30} />
                  <span className="hidden text-sm font-semibold sm:inline">{me.name}</span>
                  {incoming > 0 && <span className="rounded-full bg-tomato px-1.5 text-xs font-bold text-sheet">{incoming}</span>}
                </button>
              </>
            ) : (
              <NavLink to="/giris" className="btn btn-ghost">Giriş yap</NavLink>
            )}
          </div>
        </div>
        <nav className="-mx-4 flex gap-6 overflow-x-auto border-y-2 border-ink px-4 py-2 text-[.95rem]">
          <NavLink to="/" end className={link}>Pano</NavLink>
          <NavLink to="/panom" className={link}>Panom{incoming > 0 && <sup className="ml-0.5 text-tomato">●</sup>}</NavLink>
          <NavLink to="/etki" className={link}>Etki</NavLink>
          <NavLink to="/nasil" className={link}>Nasıl çalışır?</NavLink>
          {me?.role === 'admin' && <NavLink to="/yonetim" className={link}>Yönetim</NavLink>}
          {me && (
            <button className="ml-auto whitespace-nowrap text-sm text-ink-2 hover:text-tomato" onClick={() => { store.login(null); nav('/') }}>
              Çıkış
            </button>
          )}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>

      <footer className="mt-16 border-t-2 border-ink bg-ink text-paper">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:grid-cols-3">
          <div>
            <p className="display text-2xl font-bold">Mahalle<span className="text-tomato">.</span></p>
            <p className="mt-2 text-sm opacity-75">Kullanılmayan eşyaları ihtiyaç sahipleriyle eşleştiren ücretsiz paylaşım prototipi. SKA 12.5 · 11 · 4 · 10</p>
          </div>
          <div className="text-sm opacity-80">
            <p className="label-mono mb-2 opacity-70">Gizlilik</p>
            Açık adres ve telefon ilanlarda gösterilmez. Teslim yeri yalnızca eşleşen iki tarafa görünür. Bu demo yapay verilerle çalışır.
          </div>
          <div className="text-sm">
            <p className="label-mono mb-2 opacity-70">Demo</p>
            <button
              className="underline decoration-tomato decoration-2 underline-offset-4 hover:text-mustard"
              onClick={() => { if (confirm('Tüm demo verisi silinip yeniden üretilecek. Emin misiniz?')) { store.resetDemo(); nav('/') } }}
            >
              Demo verisini sıfırla
            </button>
            <p className="mt-3 opacity-60">Sosyal Sorumluluk Projesi · Yazılım Mühendisliği</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
