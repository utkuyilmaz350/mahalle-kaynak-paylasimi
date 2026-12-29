import { Link } from 'react-router-dom'
import { useStore } from '../lib/store'

const STEPS = [
  { n: '01', t: 'İlan ver', d: 'Fotoğraf (isteğe bağlı), kategori, durum ve mahalle. Açık adres yok, telefon yok.', c: 'bg-sheet' },
  { n: '02', t: 'Talepler gelsin', d: 'Komşular ilanın altından bir “fiş koparır” ve kısaca ihtiyacını yazar.', c: 'bg-sky' },
  { n: '03', t: 'Sen seç', d: 'İlk yazana değil; ihtiyaç açıklamalarını okuyup sen karar verirsin. Bir ilan aynı anda yalnızca bir kişiyle eşleşir.', c: 'bg-mustard' },
  { n: '04', t: 'Teslimi planla', d: 'Kalabalık, herkese açık bir yer ve saat belirleyin. Bu bilgi yalnızca ikinize görünür.', c: 'bg-rose' },
  { n: '05', t: 'Kodla onayla', d: 'Talep eden 6 haneli tek kullanımlık kodu söyler, bağışçı girer. Kod bir kez kullanılır; teslim kayda geçer.', c: 'bg-moss text-sheet' },
]

export default function How() {
  const { me } = useStore()
  return (
    <div>
      <p className="label-mono text-tomato">Nasıl çalışır?</p>
      <h2 className="display max-w-3xl text-5xl font-black leading-[1.02]">Beş adımda: dolaptan, <em className="text-tomato">ihtiyacı olana.</em></h2>

      <ol className="mt-10 grid gap-5 md:grid-cols-5">
        {STEPS.map((s, i) => (
          <li key={s.n} className={`inked reveal relative rounded-2xl p-5 ${s.c}`} style={{ animationDelay: `${i * 80}ms`, ['--r' as string]: `${(i % 2 ? 1 : -1) * 1.2}deg`, transform: `rotate(${(i % 2 ? 1 : -1) * 1.2}deg)` }}>
            <p className="font-mono text-sm font-bold opacity-70">{s.n}</p>
            <p className="display mt-2 text-2xl font-black leading-tight">{s.t}</p>
            <p className="mt-2 text-sm leading-relaxed opacity-90">{s.d}</p>
            {i < STEPS.length - 1 && <span className="absolute -right-4 top-1/2 z-10 hidden -translate-y-1/2 text-3xl md:block" aria-hidden>→</span>}
          </li>
        ))}
      </ol>

      <div className="mt-14 grid gap-6 md:grid-cols-3">
        {[
          ['Neden “ilk yazana” değil?', 'Sosyal medya gruplarında eşya genelde en hızlı yazana gider. Burada bağışçı, kısa ihtiyaç açıklamalarını okuyarak eşyanın en çok işe yarayacağı kişiyi seçer.'],
          ['Neden teslim kodu?', '“Yeniden kullanılan eşya sayısı” yalnızca gerçekten el değiştiren eşyalardan hesaplansın diye. Kod tek kullanımlıktır ve yalnızca bağışçı girebilir.'],
          ['Ya vazgeçilirse?', 'Taraflardan biri eşleşmeyi iptal ederse ilan otomatik olarak yeniden yayına alınır; diğer bekleyen talepler korunur. Her geçiş durum geçmişine yazılır.'],
        ].map(([t, d]) => (
          <div key={t} className="border-t-4 border-ink pt-4">
            <p className="display text-2xl font-bold">{t}</p>
            <p className="mt-2 text-ink-2">{d}</p>
          </div>
        ))}
      </div>

      <div className="inked mt-14 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-ink p-8 text-sheet">
        <p className="display text-3xl font-bold">Kapsam dışı: <span className="text-mustard">satış, ödeme, kargo, GPS.</span> Yalnızca komşuluk.</p>
        <Link to={me ? '/ilan-ver' : '/giris'} className="btn btn-mustard">Hadi başlayalım →</Link>
      </div>
    </div>
  )
}
