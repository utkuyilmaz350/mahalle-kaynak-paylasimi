import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import ItemArt from './ItemArt'
import type { DB, Listing, ListingStatus, Mahalle, User } from '../lib/types'
import { CATEGORY_LABEL, CONDITION_LABEL, MAHALLELER, STATUS_LABEL } from '../lib/types'
import { DomainError } from '../lib/engine'

/* ---------- biçimlendirme ---------- */
const rtf = new Intl.RelativeTimeFormat('tr', { numeric: 'auto' })
export function ago(iso: string) {
  const s = (new Date(iso).getTime() - Date.now()) / 1000
  const units: [Intl.RelativeTimeFormatUnit, number][] = [['day', 86400], ['hour', 3600], ['minute', 60]]
  for (const [u, sec] of units) if (Math.abs(s) >= sec) return rtf.format(Math.round(s / sec), u)
  return 'az önce'
}
export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

/* ---------- avatar ---------- */
const AV = ['#e4472a', '#2e5b3b', '#6e3b5c', '#edb841', '#a9cbd9', '#f2b5a7']
export function Avatar({ user, size = 36 }: { user?: User; size?: number }) {
  const name = user?.name ?? '?'
  const i = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length
  const initials = name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toLocaleUpperCase('tr')
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full border-2 border-ink font-bold"
      style={{ width: size, height: size, background: AV[i], color: i === 3 || i >= 4 ? '#1c1a17' : '#fffdf7', fontSize: size * 0.36 }}
      aria-hidden
    >
      {user?.role === 'admin' ? '★' : initials}
    </span>
  )
}

/* ---------- durum rozeti ---------- */
const STATUS_STYLE: Record<ListingStatus, string> = {
  yayinda: 'bg-moss text-sheet',
  eslesti: 'bg-mustard text-ink',
  'teslim-planlandi': 'bg-sky text-ink',
  'teslim-edildi': 'bg-ink text-sheet',
  iptal: 'bg-paper-2 text-ink-2 line-through',
  kaldirildi: 'bg-rose text-ink line-through',
}
export function StatusBadge({ status }: { status: ListingStatus }) {
  return <span className={`label-mono inline-block rounded-full border-2 border-ink px-2 py-0.5 !text-[.62rem] ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>
}

/* ---------- ilan kâğıdı ---------- */
export function Flyer({ listing, db, index = 0 }: { listing: Listing; db: DB; index?: number }) {
  const owner = db.users.find((u) => u.id === listing.ownerId)
  const reqs = db.requests.filter((r) => r.listingId === listing.id && r.status !== 'geri-cekildi').length
  const rot = ((index * 37) % 7) - 3
  const TABS = 6
  return (
    <Link
      to={`/ilan/${listing.id}`}
      className="flyer reveal block rounded-[3px] outline-none focus-visible:ring-4 focus-visible:ring-tomato"
      style={{ transform: `rotate(${rot * 0.5}deg)`, ['--r' as string]: `${rot * 0.5}deg`, animationDelay: `${Math.min(index, 12) * 35}ms` }}
    >
      <span className="tape" style={{ transform: `translateX(-50%) rotate(${rot * 1.5}deg)` }} />
      <div className="p-3 pb-2">
        <div className="relative aspect-[200/150] overflow-hidden border-[1.5px] border-ink">
          {listing.photo
            ? <img src={listing.photo} alt="" className="h-full w-full object-cover" />
            : <ItemArt category={listing.category} seed={listing.id} className="h-full w-full" />}
          <span className="absolute left-2 top-2 rounded-full border-2 border-ink bg-sheet px-2 py-0.5 text-[.7rem] font-bold">ÜCRETSİZ</span>
          {listing.status !== 'yayinda' && <span className="absolute bottom-2 right-2"><StatusBadge status={listing.status} /></span>}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="label-mono text-ink-2">{CATEGORY_LABEL[listing.category]}</span>
          <span className="label-mono text-ink-2">{CONDITION_LABEL[listing.condition]}</span>
        </div>
        <h3 className="display mt-1 text-[1.3rem] font-semibold leading-[1.1]">{listing.title}</h3>
        <div className="mt-2 flex items-center gap-2 text-sm text-ink-2">
          <Avatar user={owner} size={22} />
          <span className="truncate">{owner?.name}</span>
          <span aria-hidden>·</span>
          <span className="truncate">📍 {listing.mahalle}</span>
        </div>
      </div>
      <div className="tabs" aria-label={`${reqs} talep`}>
        {Array.from({ length: TABS }).map((_, i) => (
          <span key={i} className={i < Math.min(reqs, TABS) ? 'torn' : ''}>
            {i === TABS - 1 && reqs > 0 ? `${reqs} TALEP` : 'TALEP ET'}
          </span>
        ))}
      </div>
    </Link>
  )
}

/* ---------- durum hattı ---------- */
const LINE: ListingStatus[] = ['yayinda', 'eslesti', 'teslim-planlandi', 'teslim-edildi']
export function StatusLine({ status }: { status: ListingStatus }) {
  const cur = LINE.indexOf(status)
  const dead = cur === -1
  return (
    <div className={`relative ${dead ? 'opacity-50 grayscale' : ''}`}>
      <div className="absolute left-[11px] right-[11px] top-[9px] h-[5px] rounded-full bg-paper-2" />
      <div
        className="absolute left-[11px] top-[9px] h-[5px] rounded-full bg-ink transition-all duration-700"
        style={{ width: `calc((100% - 22px) * ${Math.max(cur, 0) / (LINE.length - 1)})` }}
      />
      <ol className="relative flex justify-between px-[11px]">
        {LINE.map((s, i) => {
          const edge = i === 0 ? 'self-start -ml-[11px] text-left' : i === LINE.length - 1 ? 'self-end -mr-[11px] text-right' : 'text-center'
          return (
            <li key={s} className="flex w-0 flex-col items-center">
              <span className={`station shrink-0 ${i < cur ? 'done' : i === cur ? 'now' : ''}`} />
              <span className={`label-mono mt-2 w-16 shrink-0 !text-[.6rem] leading-tight sm:w-auto sm:whitespace-nowrap ${edge} ${i === cur ? 'font-bold text-ink' : 'text-ink-2'}`}>{STATUS_LABEL[s]}</span>
            </li>
          )
        })}
      </ol>
      {dead && <p className="mt-3 text-center"><span className="stamp text-tomato">{STATUS_LABEL[status]}</span></p>}
    </div>
  )
}

/* ---------- mahalle haritası (stilize, konum verisi kullanmaz) ---------- */
const SHAPES: Record<Mahalle, { d: string; x: number; y: number; fill: string }> = {
  'Çınaraltı': { d: 'M20 40 L120 18 L150 70 L118 120 L40 112 Z', x: 82, y: 68, fill: '#b9d3a8' },
  'Gülbahçe': { d: 'M120 18 L232 12 L250 74 L190 96 L150 70 Z', x: 192, y: 52, fill: '#f2b5a7' },
  'Değirmen': { d: 'M232 12 L350 30 L366 96 L282 110 L250 74 Z', x: 304, y: 64, fill: '#a9cbd9' },
  'Kuyubaşı': { d: 'M40 112 L118 120 L136 196 L60 222 L16 168 Z', x: 76, y: 168, fill: '#edb841' },
  'Yeniçeşme': { d: 'M118 120 L150 70 L190 96 L250 74 L282 110 L262 186 L136 196 Z', x: 200, y: 140, fill: '#e7c6e0' },
  'Sarıkaya': { d: 'M282 110 L366 96 L384 190 L300 230 L262 186 Z', x: 322, y: 164, fill: '#f4d9a6' },
}
export function MahalleMap({ value, onChange, counts }: { value: Mahalle | null; onChange: (m: Mahalle | null) => void; counts: Record<string, number> }) {
  return (
    <svg viewBox="0 0 400 240" className="w-full" role="group" aria-label="Mahalle seçici harita">
      <path d="M0 205 C80 190 120 235 200 222 S330 240 400 214" fill="none" stroke="#a9cbd9" strokeWidth="10" strokeLinecap="round" opacity=".8" />
      {MAHALLELER.map((m) => {
        const s = SHAPES[m]
        const on = value === m
        const dim = value && !on
        return (
          <g
            key={m}
            role="button"
            tabIndex={0}
            aria-pressed={on}
            aria-label={`${m}, ${counts[m] ?? 0} ilan`}
            onClick={() => onChange(on ? null : m)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onChange(on ? null : m))}
            className="cursor-pointer outline-none [&:focus-visible>path]:stroke-tomato"
            style={{ transition: 'opacity .2s' }}
            opacity={dim ? 0.35 : 1}
          >
            <path d={s.d} fill={on ? '#e4472a' : s.fill} stroke="#1c1a17" strokeWidth={on ? 3.5 : 2} strokeLinejoin="round" className="transition-colors hover:brightness-95" />
            <text x={s.x} y={s.y} textAnchor="middle" fontFamily="Fraunces, serif" fontWeight="700" fontSize="15" fill={on ? '#fffdf7' : '#1c1a17'} pointerEvents="none">{m}</text>
            <g pointerEvents="none">
              <circle cx={s.x} cy={s.y + 17} r="10" fill="#1c1a17" />
              <text x={s.x} y={s.y + 21} textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="10" fontWeight="700" fill="#fffdf7">{counts[m] ?? 0}</text>
            </g>
          </g>
        )
      })}
    </svg>
  )
}

/* ---------- bildirim (toast) ---------- */
type Toast = { id: number; text: string; kind: 'ok' | 'err' }
const ToastCtx = createContext<(text: string, kind?: Toast['kind']) => void>(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const push = useCallback((text: string, kind: Toast['kind'] = 'ok') => {
    const id = Date.now() + Math.random()
    setItems((x) => [...x, { id, text, kind }])
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 3800)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 left-1/2 z-50 flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`reveal inked rounded-2xl px-4 py-3 font-semibold ${t.kind === 'ok' ? 'bg-moss text-sheet' : 'bg-tomato text-sheet'}`}>
            {t.kind === 'ok' ? '✓ ' : '✕ '}{t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

/** Bir işlemi çalıştır; DomainError'ları kullanıcı dostu bildirime çevir. */
export function useAction() {
  const toast = useToast()
  return useCallback(<T,>(fn: () => T, ok?: string): T | undefined => {
    try {
      const out = fn()
      if (ok) toast(ok)
      return out
    } catch (e) {
      toast(e instanceof DomainError ? e.message : 'Beklenmeyen bir hata oluştu.', 'err')
      if (!(e instanceof DomainError)) console.error(e)
      return undefined
    }
  }, [toast])
}

export function SectionTitle({ kicker, children }: { kicker: string; children: ReactNode }) {
  return (
    <div className="mb-5">
      <p className="label-mono text-tomato">{kicker}</p>
      <h2 className="display text-3xl font-bold sm:text-4xl">{children}</h2>
    </div>
  )
}
