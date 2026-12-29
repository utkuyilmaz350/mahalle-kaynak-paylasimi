import { useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { store, useStore } from '../lib/store'
import * as E from '../lib/engine'
import type { DB, Match, User } from '../lib/types'
import { CATEGORY_LABEL, CONDITION_LABEL, STATUS_LABEL } from '../lib/types'
import ItemArt from '../components/ItemArt'
import { ago, Avatar, fmtDateTime, StatusBadge, StatusLine, useAction } from '../components/ui'

export default function ListingPage() {
  const { id } = useParams()
  const { db, me } = useStore()
  const nav = useNavigate()
  const run = useAction()
  const l = db.listings.find((x) => x.id === id)

  if (!l || (l.status === 'kaldirildi' && me?.role !== 'admin' && me?.id !== l.ownerId)) {
    return (
      <div className="py-20 text-center">
        <p className="display text-5xl font-black">İlan bulunamadı</p>
        <p className="mt-3 text-ink-2">Kaldırılmış ya da hiç var olmamış olabilir.</p>
        <Link to="/" className="btn btn-ghost mt-6">← Panoya dön</Link>
      </div>
    )
  }

  const owner = db.users.find((u) => u.id === l.ownerId)
  const isOwner = me?.id === l.ownerId
  const match = E.activeMatch(db, l.id) ?? db.matches.find((m) => m.listingId === l.id && m.status === 'tamamlandi')
  const isRequester = !!me && match?.requesterId === me.id
  const events = db.events.filter((e) => e.listingId === l.id).slice().reverse()
  const openReqs = db.requests.filter((r) => r.listingId === l.id && r.status === 'beklemede')

  return (
    <div>
      <Link to="/" className="label-mono text-ink-2 hover:text-tomato">← Pano</Link>
      <div className="mt-4 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_1.05fr]">
        {/* Sol: polaroid */}
        <div>
          <div className="inked relative rotate-[-1.2deg] bg-sheet p-4 pb-6">
            <span className="tape !w-[120px]" />
            <div className="aspect-[4/3] overflow-hidden border-2 border-ink">
              {l.photo ? <img src={l.photo} alt={l.title} className="h-full w-full object-cover" /> : <ItemArt category={l.category} seed={l.id} className="h-full w-full" />}
            </div>
            <p className="display mt-3 text-center text-lg italic text-ink-2">“{CATEGORY_LABEL[l.category]}, {CONDITION_LABEL[l.condition].toLocaleLowerCase('tr')}”</p>
          </div>
          <div className="mt-8">
            <h3 className="label-mono mb-3">Durum geçmişi</h3>
            <ol className="relative border-l-2 border-dashed border-ink pl-5">
              {events.map((e) => (
                <li key={e.id} className="mb-4">
                  <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full border-2 border-ink bg-sheet" />
                  <p className="text-sm"><b>{STATUS_LABEL[e.to]}</b> <span className="text-ink-2">· {e.note}</span></p>
                  <p className="label-mono !text-[.6rem] text-ink-2">{new Date(e.at).toLocaleString('tr-TR')} · {ago(e.at)}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Sağ */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={l.status} />
            {l.isDemo && <span className="label-mono rounded-full border-2 border-dashed border-ink px-2 py-0.5 !text-[.6rem]">Demo ilanı</span>}
          </div>
          <h2 className="display mt-3 text-4xl font-black leading-tight sm:text-5xl">{l.title}</h2>
          <p className="mt-4 whitespace-pre-line text-lg leading-relaxed">{l.description}</p>
          <div className="mt-5 flex items-center gap-3 border-y-2 border-ink py-3">
            <Avatar user={owner} />
            <div className="text-sm">
              <p className="font-semibold">{owner?.name}{isOwner && ' (siz)'}</p>
              <p className="text-ink-2">📍 {l.mahalle} · {ago(l.createdAt)} ilan verdi</p>
            </div>
            <span className="ml-auto text-right text-sm text-ink-2"><b className="display text-2xl text-ink">{openReqs.length}</b><br />bekleyen talep</span>
          </div>

          <div className="mt-8"><StatusLine status={l.status} /></div>

          <div className="mt-8 space-y-6">
            {!me && l.status === 'yayinda' && (
              <Panel tone="mustard" title="Bu eşyaya ihtiyacın mı var?">
                <p>Talep göndermek için giriş yap. Bağışçı kısa ihtiyaç açıklamalarını okuyup seçim yapar.</p>
                <Link to="/giris" state={{ from: `/ilan/${l.id}` }} className="btn btn-primary mt-4">Giriş yap ve talep et</Link>
              </Panel>
            )}
            {me && !isOwner && !isRequester && <RequesterPanel db={db} me={me} listingId={l.id} />}
            {isOwner && l.status === 'yayinda' && <OwnerRequests db={db} me={me!} listingId={l.id} />}
            {match && (isOwner || isRequester) && <MatchPanel db={db} me={me!} match={match} />}
            {isOwner && l.status === 'yayinda' && (
              <div className="flex flex-wrap gap-3">
                <Link to={`/ilan/${l.id}/duzenle`} className="btn btn-ghost">✎ Düzenle</Link>
                <button className="btn btn-ghost" onClick={() => confirm('İlanı iptal etmek istediğinize emin misiniz?') && run(() => store.run((d, c) => E.cancelListing(d, c, me!.id, l.id)), 'İlan iptal edildi.')}>İlanı iptal et</button>
              </div>
            )}
            {isOwner && (l.status === 'eslesti' || l.status === 'teslim-planlandi') && (
              <button className="text-sm text-ink-2 underline" onClick={() => confirm('İlan tamamen iptal edilecek ve eşleşme sonlanacak. Emin misiniz?') && run(() => store.run((d, c) => E.cancelListing(d, c, me!.id, l.id)), 'İlan iptal edildi.')}>
                İlanı tamamen iptal et
              </button>
            )}
            {me?.role === 'admin' && l.status !== 'kaldirildi' && (
              <Panel tone="rose" title="Yönetici">
                <button
                  className="btn btn-ghost"
                  onClick={() => {
                    const reason = prompt('Kaldırma gerekçesi (ör. fotoğrafta kişisel bilgi var):')
                    if (reason !== null && run(() => { store.run((d, c) => E.adminRemoveListing(d, c, me.id, l.id, reason)); return true }, 'İlan kaldırıldı.')) nav('/yonetim')
                  }}
                >
                  🚫 Uygunsuz ilanı kaldır
                </button>
              </Panel>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function Panel({ title, tone = 'sheet', children }: { title: string; tone?: 'sheet' | 'mustard' | 'sky' | 'rose' | 'moss'; children: ReactNode }) {
  const bg = { sheet: 'bg-sheet', mustard: 'bg-mustard/60', sky: 'bg-sky/60', rose: 'bg-rose/60', moss: 'bg-moss text-sheet' }[tone]
  return (
    <section className={`inked rounded-2xl p-5 ${bg}`}>
      <h3 className="display mb-3 text-2xl font-bold">{title}</h3>
      {children}
    </section>
  )
}

/* ---- talep eden ---- */
function RequesterPanel({ db, me, listingId }: { db: DB; me: User; listingId: string }) {
  const run = useAction()
  const [note, setNote] = useState('')
  const l = db.listings.find((x) => x.id === listingId)!
  const mine = db.requests.filter((r) => r.listingId === listingId && r.requesterId === me.id)
  const pending = mine.find((r) => r.status === 'beklemede')
  const past = mine.find((r) => r.status === 'iptal-edildi' || r.status === 'kapandi')

  if (pending)
    return (
      <Panel tone="sky" title="Talebin iletildi ✉︎">
        <blockquote className="border-l-4 border-ink pl-3 italic">“{pending.note}”</blockquote>
        <p className="mt-3 text-sm">Bağışçı talepleri okuyup bir kişi seçecek. Seçilirsen bu sayfada teslim planı ve teslim kodun görünecek.</p>
        <button className="btn btn-ghost mt-4" onClick={() => run(() => store.run((d, c) => E.withdrawRequest(d, c, me.id, pending.id)), 'Talep geri çekildi.')}>Talebi geri çek</button>
      </Panel>
    )
  if (l.status !== 'yayinda')
    return (
      <Panel title="Bu ilan şu an talep almıyor">
        <p className="text-ink-2">{l.status === 'teslim-edildi' ? 'Eşya yeni sahibine ulaştı. 🌱' : 'Başka bir komşuyla eşleşti. Eşleşme iptal olursa ilan yeniden yayına alınır.'}</p>
        {past && <p className="mt-2 text-sm text-ink-2">Önceki talebin kapandı.</p>}
      </Panel>
    )
  const n = note.trim().length
  return (
    <Panel tone="mustard" title="Talep fişini kopar">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (run(() => store.run((d, c) => E.requestListing(d, c, me.id, listingId, note)), 'Talebin bağışçıya iletildi.')) setNote('')
        }}
      >
        <label htmlFor="need" className="text-sm font-semibold">Kısaca ihtiyacını anlat — bağışçı bunu okuyarak seçim yapacak.</label>
        <textarea
          id="need" className="field mt-2 min-h-[110px] resize-y" maxLength={280} value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ör. Üniversiteye yeni başladım, ders çalışmak için masa lambam yok."
          aria-invalid={n > 0 && n < 10}
        />
        <div className="mt-1 flex justify-between text-xs text-ink-2">
          <span>{n > 0 && n < 10 ? 'En az 10 karakter.' : 'Telefon/adres yazma; teslim yeri eşleşince paylaşılır.'}</span>
          <span className="font-mono">{n}/280</span>
        </div>
        <button className="btn btn-primary mt-4" disabled={n < 10}>Talep gönder ✂︎</button>
      </form>
    </Panel>
  )
}

/* ---- bağışçı: talepler ---- */
function OwnerRequests({ db, me, listingId }: { db: DB; me: User; listingId: string }) {
  const run = useAction()
  const reqs = db.requests.filter((r) => r.listingId === listingId && r.status === 'beklemede')
  return (
    <Panel title={`Gelen talepler (${reqs.length})`}>
      {reqs.length === 0 ? (
        <p className="text-ink-2">Henüz talep yok. İlanın panoda asılı — komşular gördükçe talepler burada toplanacak.</p>
      ) : (
        <>
          <p className="mb-4 text-sm text-ink-2">İlk yazana değil, ihtiyacı en uygun olana ver. Seçtiğin kişiyle eşleşirsin; diğer talepler eşleşme iptal olursa diye bekletilir.</p>
          <ul className="space-y-3">
            {reqs.map((r, i) => {
              const u = db.users.find((x) => x.id === r.requesterId)
              return (
                <li key={r.id} className="reveal rounded-xl border-2 border-ink bg-paper p-4" style={{ animationDelay: `${i * 60}ms` }}>
                  <div className="flex items-center gap-2">
                    <Avatar user={u} size={28} />
                    <span className="font-semibold">{u?.name}</span>
                    <span className="text-xs text-ink-2">· {u?.mahalle} · {ago(r.createdAt)}</span>
                  </div>
                  <p className="display mt-2 text-lg italic leading-snug">“{r.note}”</p>
                  <button
                    className="btn btn-moss mt-3 !py-1.5 text-sm"
                    onClick={() => confirm(`${u?.name} ile eşleşilsin mi?`) && run(() => store.run((d, c) => E.selectRequest(d, c, me.id, r.id)), `${u?.name} ile eşleştiniz. Şimdi teslimi planlayın.`)}
                  >
                    ✓ Bu kişiyi seç
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Panel>
  )
}

/* ---- eşleşme / teslim ---- */
function MatchPanel({ db, me, match }: { db: DB; me: User; match: Match }) {
  const run = useAction()
  const l = db.listings.find((x) => x.id === match.listingId)!
  const isDonor = me.id === match.donorId
  const other = db.users.find((u) => u.id === (isDonor ? match.requesterId : match.donorId))
  const req = db.requests.find((r) => r.id === match.requestId)
  const [editing, setEditing] = useState(false)

  if (l.status === 'teslim-edildi')
    return (
      <Panel tone="moss" title="Teslim edildi 🌱">
        <p>{isDonor ? `${other?.name} eşyayı teslim aldı.` : `${other?.name} adlı komşundan eşyayı teslim aldın.`} Bu eşya artık “yeniden kullanılan eşya” sayacında.</p>
        <p className="label-mono mt-3 opacity-80">Kod kullanıldı · {match.codeUsedAt && new Date(match.codeUsedAt).toLocaleString('tr-TR')}</p>
      </Panel>
    )

  return (
    <div className="space-y-6">
      <Panel tone="sky" title={isDonor ? `${other?.name} ile eşleştin` : 'Seçildin! 🎉'}>
        <div className="flex items-start gap-3">
          <Avatar user={other} />
          <div className="text-sm">
            <p><b>{isDonor ? 'Talep sahibi' : 'Bağışçı'}:</b> {other?.name} · {other?.mahalle}</p>
            {req && <p className="mt-1 italic">“{req.note}”</p>}
          </div>
        </div>

        {match.place && match.time && !editing ? (
          <div className="mt-4 rounded-xl border-2 border-ink bg-sheet p-4">
            <p className="label-mono text-ink-2">Teslim planı · yalnızca ikinize görünür</p>
            <p className="display mt-1 text-2xl font-bold">📍 {match.place}</p>
            <p className="font-semibold">{fmtDateTime(match.time)}</p>
            <button className="mt-2 text-sm underline" onClick={() => setEditing(true)}>Planı değiştir</button>
          </div>
        ) : (
          <ScheduleForm match={match} me={me} initial={match} onDone={() => setEditing(false)} />
        )}

        <button
          className="mt-4 text-sm text-ink-2 underline hover:text-tomato"
          onClick={() => {
            const reason = prompt('Eşleşmeyi iptal et — kısa bir neden (isteğe bağlı):')
            if (reason !== null) run(() => store.run((d, c) => E.cancelMatch(d, c, me.id, match.id, reason.trim())), 'Eşleşme iptal edildi; ilan yeniden yayında.')
          }}
        >
          Eşleşmeyi iptal et
        </button>
      </Panel>

      {l.status === 'teslim-planlandi' && match.code && (isDonor ? <CodeEntry match={match} me={me} /> : <Ticket code={match.code} other={other?.name ?? ''} title={l.title} />)}
    </div>
  )
}

function ScheduleForm({ match, me, initial, onDone }: { match: Match; me: User; initial: Match; onDone: () => void }) {
  const run = useAction()
  const pad = (n: number) => String(n).padStart(2, '0')
  const toLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  const tomorrow = new Date(Date.now() + 86400_000); tomorrow.setHours(18, 0, 0, 0)
  const [place, setPlace] = useState(initial.place ?? '')
  const [time, setTime] = useState(initial.time ? toLocal(new Date(initial.time)) : toLocal(tomorrow))
  const SUGGEST = ['Muhtarlık önü', 'Parkın girişi', 'Kütüphane önü', 'Semt pazarı çıkışı']
  return (
    <form
      className="mt-4 space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (run(() => store.run((d, c) => E.scheduleDelivery(d, c, me.id, match.id, place, new Date(time).toISOString())), 'Teslim planlandı. Tek kullanımlık kod üretildi.')) onDone()
      }}
    >
      <p className="font-semibold">Teslimi planla — herkese açık, kalabalık bir yer seçin.</p>
      <input className="field" placeholder="Teslim yeri (ör. muhtarlık önü)" value={place} onChange={(e) => setPlace(e.target.value)} aria-label="Teslim yeri" />
      <div className="flex flex-wrap gap-2">
        {SUGGEST.map((s) => <button type="button" key={s} className="chip !text-xs" onClick={() => setPlace(s)}>{s}</button>)}
      </div>
      <input type="datetime-local" className="field" value={time} min={toLocal(new Date())} onChange={(e) => setTime(e.target.value)} aria-label="Teslim zamanı" />
      <button className="btn btn-primary" disabled={place.trim().length < 3}>Teslimi planla</button>
    </form>
  )
}

function Ticket({ code, other, title }: { code: string; other: string; title: string }) {
  return (
    <div className="ticket reveal px-8 py-6 text-center" style={{ ['--r' as string]: '-1deg', transform: 'rotate(-1deg)' }}>
      <p className="label-mono">Tek kullanımlık teslim kodu</p>
      <p className="mt-1 text-sm">{title}</p>
      <div className="perf my-4" />
      <p className="font-mono text-5xl font-extrabold tracking-[.3em] sm:text-6xl">{code.slice(0, 3)}<span className="opacity-40">·</span>{code.slice(3)}</p>
      <div className="perf my-4" />
      <p className="text-sm">Eşyayı teslim alırken bu kodu <b>{other}</b> adlı bağışçıya söyle. Kod girildiğinde teslim tamamlanır ve bir daha kullanılamaz. Eşyayı görmeden kodu paylaşma.</p>
    </div>
  )
}

function CodeEntry({ match, me }: { match: Match; me: User }) {
  const run = useAction()
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''))
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const code = digits.join('')
  const set = (i: number, v: string) => {
    const clean = v.replace(/\D/g, '')
    if (clean.length > 1) {
      const next = clean.slice(0, 6).split('')
      setDigits([...next, ...Array(6 - next.length).fill('')])
      refs.current[Math.min(next.length, 5)]?.focus()
      return
    }
    const d = [...digits]; d[i] = clean; setDigits(d)
    if (clean && i < 5) refs.current[i + 1]?.focus()
  }
  return (
    <section className="inked rounded-2xl bg-mustard p-5">
      <h3 className="display text-2xl font-bold">Teslimi onayla</h3>
      <p className="mt-1 text-sm">Eşyayı verirken talep sahibinden 6 haneli kodu iste ve buraya gir.</p>
      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault()
          run(() => store.run((d, c) => E.confirmDelivery(d, c, me.id, match.id, code)), 'Teslim tamamlandı! Eşya yeniden kullanımda. 🌱')
        }}
      >
        <div className="flex gap-2" role="group" aria-label="Teslim kodu">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => { refs.current[i] = el }}
              value={d}
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-label={`${i + 1}. hane`}
              onChange={(e) => set(i, e.target.value)}
              onKeyDown={(e) => e.key === 'Backspace' && !d && i > 0 && refs.current[i - 1]?.focus()}
              className="h-14 w-full min-w-0 rounded-xl border-2 border-ink bg-sheet text-center font-mono text-2xl font-extrabold outline-none focus:shadow-[3px_3px_0_var(--color-ink)] sm:h-16 sm:text-3xl"
            />
          ))}
        </div>
        <button className="btn btn-moss mt-4" disabled={code.length !== 6}>Kodu doğrula ve teslimi tamamla</button>
      </form>
    </section>
  )
}
