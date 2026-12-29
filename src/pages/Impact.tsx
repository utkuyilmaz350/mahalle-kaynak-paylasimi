import { useState } from 'react'
import { useStore } from '../lib/store'
import { stats } from '../lib/engine'
import { CATEGORIES, CATEGORY_LABEL, MAHALLELER } from '../lib/types'
import ItemArt from '../components/ItemArt'

type Scope = 'demo' | 'gercek' | 'tumu'

export default function Impact() {
  const { db } = useStore()
  const [scope, setScope] = useState<Scope>('tumu')
  const onlyDemo = scope === 'tumu' ? undefined : scope === 'demo'
  const st = stats(db, { onlyDemo })
  const inScope = db.listings.filter((l) => onlyDemo === undefined || !!l.isDemo === onlyDemo)
  const delivered = inScope.filter((l) => l.status === 'teslim-edildi')
  const maxCat = Math.max(1, ...Object.values(st.reused))

  // Haftalık teslimler (son 8 hafta)
  const weeks = Array.from({ length: 8 }, (_, i) => ({ i, n: 0 }))
  const now = Date.now()
  for (const m of db.matches) {
    if (m.status !== 'tamamlandi' || !m.codeUsedAt || !inScope.some((l) => l.id === m.listingId)) continue
    const w = Math.floor((now - new Date(m.codeUsedAt).getTime()) / (7 * 86400_000))
    if (w >= 0 && w < 8) weeks[7 - w].n++
  }
  const maxW = Math.max(1, ...weeks.map((w) => w.n))

  const funnel = [
    { t: 'İlan verildi', n: st.listingCount, c: 'bg-sheet' },
    { t: 'Talep aldı', n: inScope.filter((l) => db.requests.some((r) => r.listingId === l.id)).length, c: 'bg-sky' },
    { t: 'Eşleşti', n: inScope.filter((l) => db.matches.some((m) => m.listingId === l.id)).length, c: 'bg-mustard' },
    { t: 'Teslim edildi', n: st.totalReused, c: 'bg-moss text-sheet' },
  ]
  const byMahalle = MAHALLELER.map((m) => ({ m, n: delivered.filter((l) => l.mahalle === m).length })).sort((a, b) => b.n - a.n)
  const hasDemo = inScope.some((l) => l.isDemo)

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-mono text-tomato">Göstergeler</p>
          <h2 className="display text-5xl font-black">Etki panosu</h2>
          <p className="mt-2 max-w-2xl text-ink-2">“Yeniden kullanılan eşya” yalnızca <b>tek kullanımlık kodla tamamlanmış</b> teslimlerden sayılır. Talep ya da eşleşme sayılmaz.</p>
        </div>
        <div className="flex rounded-full border-2 border-ink bg-sheet p-1 text-sm font-semibold">
          {(['tumu', 'demo', 'gercek'] as Scope[]).map((s) => (
            <button key={s} onClick={() => setScope(s)} className={`rounded-full px-3 py-1 ${scope === s ? 'bg-ink text-sheet' : ''}`}>
              {s === 'tumu' ? 'Tümü' : s === 'demo' ? 'Demo verisi' : 'Demo dışı'}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.4fr]">
        {/* Büyük sayaç */}
        <div className="inked relative overflow-hidden rounded-3xl bg-tomato p-8 text-sheet">
          <p className="label-mono opacity-90">Yeniden kullanılan eşya</p>
          <p className="display mt-2 text-[7rem] font-black leading-none sm:text-[9rem]">{st.totalReused}</p>
          <p className="mt-2 text-lg">eşya atılmak yerine bir komşuya ulaştı.</p>
          {hasDemo && <span className="stamp absolute right-6 top-6 rotate-[8deg] bg-tomato text-sheet">Demo verisi</span>}
          <div className="pointer-events-none absolute -bottom-10 -right-10 h-48 w-48 rounded-full border-[18px] border-sheet/20" />
        </div>

        {/* Huni */}
        <div className="inked rounded-3xl bg-sheet p-6">
          <p className="label-mono mb-4">Aşama aşama</p>
          <div className="space-y-3">
            {funnel.map((f) => (
              <div key={f.t} className="flex items-center gap-3">
                <span className="w-28 shrink-0 text-sm font-semibold">{f.t}</span>
                <div className="relative h-10 flex-1 rounded-lg border-2 border-ink bg-paper">
                  <div className={`flex h-full items-center justify-end rounded-md border-r-2 border-ink px-2 font-mono font-bold transition-all duration-700 ${f.c}`} style={{ width: `${Math.max(8, (f.n / Math.max(1, funnel[0].n)) * 100)}%` }}>
                    {f.n}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3 border-t-2 border-dashed border-ink pt-4 text-center">
            <div><p className="display text-3xl font-black">{st.byStage.ilanda}</p><p className="label-mono !text-[.6rem] text-ink-2">şu an yayında</p></div>
            <div><p className="display text-3xl font-black">{st.requestCount}</p><p className="label-mono !text-[.6rem] text-ink-2">toplam talep</p></div>
            <div><p className="display text-3xl font-black">{st.byStage.eslesti + st.byStage.planlandi}</p><p className="label-mono !text-[.6rem] text-ink-2">teslim yolunda</p></div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Kategori */}
        <div className="inked rounded-3xl bg-sheet p-6">
          <p className="label-mono mb-5">Kategoriye göre yeniden kullanım</p>
          <div className="flex h-56 items-end gap-3">
            {CATEGORIES.map((c) => (
              <div key={c} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <span className="font-mono text-sm font-bold">{st.reused[c]}</span>
                <div className="w-full overflow-hidden rounded-t-lg border-2 border-ink transition-all duration-700" style={{ height: `${Math.max(4, (st.reused[c] / maxCat) * 75)}%` }}>
                  <ItemArt category={c} seed={c + 'bar'} className="h-full w-full" />
                </div>
                <span className="label-mono !text-[.55rem] text-ink-2">{CATEGORY_LABEL[c]}</span>
              </div>
            ))}
          </div>
        </div>
        {/* Haftalık */}
        <div className="inked rounded-3xl bg-ink p-6 text-sheet">
          <p className="label-mono mb-5 opacity-80">Son 8 hafta · teslimler</p>
          <div className="flex h-40 items-end gap-2">
            {weeks.map((w) => (
              <div key={w.i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="font-mono text-xs">{w.n || ''}</span>
                <div className="w-full rounded-t-md bg-mustard" style={{ height: `${(w.n / maxW) * 85 + 2}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between font-mono text-[.6rem] opacity-60"><span>8 hf önce</span><span>bu hafta</span></div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="inked rounded-3xl bg-sheet p-6">
          <p className="label-mono mb-4">Mahalleye göre teslimler</p>
          <ol className="space-y-2">
            {byMahalle.map((x, i) => (
              <li key={x.m} className="flex items-center gap-3">
                <span className="display w-6 text-xl font-black text-tomato">{i + 1}</span>
                <span className="w-24 font-semibold">{x.m}</span>
                <span className="h-3 flex-1 rounded-full bg-paper-2"><span className="block h-full rounded-full bg-moss" style={{ width: `${(x.n / Math.max(1, byMahalle[0].n)) * 100}%` }} /></span>
                <span className="w-6 text-right font-mono font-bold">{x.n}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[
            ['12', 'Sorumlu Üretim ve Tüketim', '12.5 · atığın yeniden kullanımla azaltılması', 'bg-mustard'],
            ['11', 'Sürdürülebilir Şehirler', 'Mahalle ölçeğinde dayanışma', 'bg-[#f4a259]'],
            ['4', 'Nitelikli Eğitim', 'Kitap ve kırtasiyeye ücretsiz erişim', 'bg-[#e05a6a] text-sheet'],
            ['10', 'Eşitsizliklerin Azaltılması', 'Kaynağa erişimi kısıtlı olanlara', 'bg-plum text-sheet'],
          ].map(([n, t, d, c]) => (
            <div key={n} className={`inked-sm rounded-2xl p-4 ${c}`}>
              <p className="display text-4xl font-black">SKA {n}</p>
              <p className="mt-1 font-bold leading-tight">{t}</p>
              <p className="mt-1 text-xs opacity-80">{d}</p>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-8 rounded-2xl border-2 border-dashed border-ink p-4 text-sm text-ink-2">
        <b>Not:</b> Demo verileri yapay olarak üretilmiştir ve “Demo verisi” olarak etiketlenir; gerçek etki olarak sunulmaz.
        Gerçek atık azalmasının ölçülmesi saha verisi gerektirir — bu panodaki rakamlar hedeflenen etkinin nasıl izleneceğini gösterir.
      </p>
    </div>
  )
}
