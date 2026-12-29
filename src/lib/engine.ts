/**
 * İş kuralları motoru.
 * Tüm durum geçişleri burada, tek bir "işlem" (transaction) içinde uygulanır.
 * Supabase sürümündeki SQL fonksiyonları (supabase/schema.sql) bu kuralların birebir karşılığıdır.
 * Fonksiyonlar verilen taslak (draft) DB nesnesini değiştirir; çağıran taraf
 * hata durumunda taslağı atarak "rollback" yapar.
 */
import type {
  Category, Condition, DB, ItemRequest, Listing, ListingStatus, Mahalle, Match, User,
} from './types'
import { CATEGORIES, CONDITIONS, MAHALLELER } from './types'

export class DomainError extends Error {
  constructor(public code: string, message: string) {
    super(message)
  }
}

export interface Ctx {
  now: () => string
  id: (prefix: string) => string
  code: () => string
}

let counter = 0
export const defaultCtx: Ctx = {
  now: () => new Date().toISOString(),
  id: (p) => `${p}_${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  code: () => {
    const a = new Uint32Array(1)
    crypto.getRandomValues(a)
    return String(a[0] % 1_000_000).padStart(6, '0')
  },
}

export const emptyDB = (): DB => ({ version: 1, users: [], listings: [], requests: [], matches: [], events: [] })

/* ---------- yardımcılar ---------- */

function must<T>(v: T | undefined, msg: string): T {
  if (!v) throw new DomainError('bulunamadi', msg)
  return v
}
const getUser = (db: DB, id: string) => must(db.users.find((u) => u.id === id), 'Kullanıcı bulunamadı.')
const getListing = (db: DB, id: string) => must(db.listings.find((l) => l.id === id), 'İlan bulunamadı.')
const getRequest = (db: DB, id: string) => must(db.requests.find((r) => r.id === id), 'Talep bulunamadı.')
const getMatch = (db: DB, id: string) => must(db.matches.find((m) => m.id === id), 'Eşleşme bulunamadı.')

function deny(msg = 'Bu işlem için yetkiniz yok.'): never {
  throw new DomainError('yetkisiz', msg)
}

function transition(db: DB, ctx: Ctx, listing: Listing, to: ListingStatus, actorId: string, note?: string) {
  db.events.push({ id: ctx.id('ev'), listingId: listing.id, from: listing.status, to, actorId, at: ctx.now(), note })
  listing.status = to
}

export const activeMatch = (db: DB, listingId: string) =>
  db.matches.find((m) => m.listingId === listingId && m.status === 'aktif')

/* ---------- kullanıcı ---------- */

export interface RegisterInput { name: string; email: string; mahalle: Mahalle; consent: boolean }

export function validateRegister(i: RegisterInput): Record<string, string> {
  const e: Record<string, string> = {}
  if (i.name.trim().length < 2) e.name = 'Rumuz en az 2 karakter olmalı.'
  if (i.name.trim().length > 24) e.name = 'Rumuz en fazla 24 karakter olabilir.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(i.email.trim())) e.email = 'Geçerli bir e-posta adresi girin.'
  if (!MAHALLELER.includes(i.mahalle)) e.mahalle = 'Mahalle seçin.'
  if (!i.consent) e.consent = 'Devam etmek için aydınlatma metnini onaylamalısınız.'
  return e
}

export function registerUser(db: DB, ctx: Ctx, i: RegisterInput): User {
  const errs = validateRegister(i)
  if (Object.keys(errs).length) throw new DomainError('gecersiz', Object.values(errs)[0])
  const email = i.email.trim().toLowerCase()
  if (db.users.some((u) => u.email === email)) throw new DomainError('cakisma', 'Bu e-posta ile zaten bir hesap var.')
  const u: User = { id: ctx.id('u'), name: i.name.trim(), email, mahalle: i.mahalle, role: 'user', createdAt: ctx.now() }
  db.users.push(u)
  return u
}

/* ---------- ilan ---------- */

export interface ListingInput {
  title: string
  description: string
  category: Category
  condition: Condition
  mahalle: Mahalle
  photo?: string
}

export function validateListing(i: Partial<ListingInput>): Record<string, string> {
  const e: Record<string, string> = {}
  const t = (i.title ?? '').trim()
  if (t.length < 3) e.title = 'Başlık en az 3 karakter olmalı.'
  else if (t.length > 60) e.title = 'Başlık en fazla 60 karakter olabilir.'
  const d = (i.description ?? '').trim()
  if (d.length < 10) e.description = 'Açıklama en az 10 karakter olmalı.'
  else if (d.length > 500) e.description = 'Açıklama en fazla 500 karakter olabilir.'
  if (/(\+?90)?\s?0?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/.test(d))
    e.description = 'Gizliliğiniz için açıklamaya telefon numarası yazmayın.'
  if (!i.category || !CATEGORIES.includes(i.category)) e.category = 'Kategori seçin.'
  if (!i.condition || !CONDITIONS.includes(i.condition)) e.condition = 'Durum seçin.'
  if (!i.mahalle || !MAHALLELER.includes(i.mahalle)) e.mahalle = 'Mahalle seçin.'
  return e
}

export function createListing(db: DB, ctx: Ctx, actorId: string, i: ListingInput): Listing {
  getUser(db, actorId)
  const errs = validateListing(i)
  if (Object.keys(errs).length) throw new DomainError('gecersiz', Object.values(errs)[0])
  const l: Listing = {
    id: ctx.id('l'), ownerId: actorId, title: i.title.trim(), description: i.description.trim(),
    category: i.category, condition: i.condition, mahalle: i.mahalle, photo: i.photo,
    status: 'yayinda', createdAt: ctx.now(),
  }
  db.listings.push(l)
  db.events.push({ id: ctx.id('ev'), listingId: l.id, from: null, to: 'yayinda', actorId, at: l.createdAt, note: 'İlan oluşturuldu' })
  return l
}

export function updateListing(db: DB, _ctx: Ctx, actorId: string, listingId: string, patch: Partial<ListingInput>) {
  const l = getListing(db, listingId)
  if (l.ownerId !== actorId) deny('Yalnızca kendi ilanınızı düzenleyebilirsiniz.')
  if (l.status !== 'yayinda') throw new DomainError('durum', 'Yalnızca yayındaki ilanlar düzenlenebilir.')
  const merged = { ...l, ...patch }
  const errs = validateListing(merged)
  if (Object.keys(errs).length) throw new DomainError('gecersiz', Object.values(errs)[0])
  Object.assign(l, patch)
  return l
}

export function cancelListing(db: DB, ctx: Ctx, actorId: string, listingId: string) {
  const l = getListing(db, listingId)
  if (l.ownerId !== actorId) deny('Yalnızca kendi ilanınızı iptal edebilirsiniz.')
  if (l.status === 'teslim-edildi' || l.status === 'iptal' || l.status === 'kaldirildi')
    throw new DomainError('durum', 'Bu ilan artık iptal edilemez.')
  const m = activeMatch(db, l.id)
  if (m) m.status = 'iptal'
  closeOpenRequests(db, l.id)
  transition(db, ctx, l, 'iptal', actorId, 'İlan sahibi tarafından iptal edildi')
}

export function adminRemoveListing(db: DB, ctx: Ctx, actorId: string, listingId: string, reason: string) {
  const actor = getUser(db, actorId)
  if (actor.role !== 'admin') deny('Bu işlem yalnızca yöneticilere açıktır.')
  const l = getListing(db, listingId)
  if (l.status === 'kaldirildi') throw new DomainError('durum', 'İlan zaten kaldırılmış.')
  if (reason.trim().length < 5) throw new DomainError('gecersiz', 'Kaldırma gerekçesi yazın.')
  const m = activeMatch(db, l.id)
  if (m) m.status = 'iptal'
  closeOpenRequests(db, l.id)
  transition(db, ctx, l, 'kaldirildi', actorId, `Yönetici: ${reason.trim()}`)
}

function closeOpenRequests(db: DB, listingId: string) {
  for (const r of db.requests)
    if (r.listingId === listingId && (r.status === 'beklemede' || r.status === 'secildi')) r.status = 'kapandi'
}

/* ---------- talep ---------- */

export function requestListing(db: DB, ctx: Ctx, actorId: string, listingId: string, note: string): ItemRequest {
  getUser(db, actorId)
  const l = getListing(db, listingId)
  if (l.ownerId === actorId) throw new DomainError('kendi', 'Kendi ilanınıza talep gönderemezsiniz.')
  if (l.status !== 'yayinda') throw new DomainError('durum', 'Bu ilan şu an talep kabul etmiyor.')
  const n = note.trim()
  if (n.length < 10) throw new DomainError('gecersiz', 'Kısa da olsa ihtiyacınızı anlatın (en az 10 karakter).')
  if (n.length > 280) throw new DomainError('gecersiz', 'İhtiyaç açıklaması en fazla 280 karakter olabilir.')
  if (db.requests.some((r) => r.listingId === listingId && r.requesterId === actorId && r.status === 'beklemede'))
    throw new DomainError('cakisma', 'Bu ilana zaten bekleyen bir talebiniz var.')
  const r: ItemRequest = { id: ctx.id('r'), listingId, requesterId: actorId, note: n, status: 'beklemede', createdAt: ctx.now() }
  db.requests.push(r)
  return r
}

export function withdrawRequest(db: DB, _ctx: Ctx, actorId: string, requestId: string) {
  const r = getRequest(db, requestId)
  if (r.requesterId !== actorId) deny('Yalnızca kendi talebinizi geri çekebilirsiniz.')
  if (r.status !== 'beklemede') throw new DomainError('durum', 'Yalnızca bekleyen talepler geri çekilebilir.')
  r.status = 'geri-cekildi'
}

/* ---------- eşleşme ---------- */

/** Bağışçı, talepler arasından birini seçer. Bir ilan aynı anda yalnızca bir talep sahibiyle eşleşir. */
export function selectRequest(db: DB, ctx: Ctx, actorId: string, requestId: string): Match {
  const r = getRequest(db, requestId)
  const l = getListing(db, r.listingId)
  if (l.ownerId !== actorId) deny('Talep sahibini yalnızca ilan sahibi seçebilir.')
  if (activeMatch(db, l.id) || l.status !== 'yayinda')
    throw new DomainError('cifte-eslesme', 'Bu ilan zaten bir talep sahibiyle eşleşmiş.')
  if (r.status !== 'beklemede') throw new DomainError('durum', 'Bu talep artık seçilemez.')
  r.status = 'secildi'
  const m: Match = {
    id: ctx.id('m'), listingId: l.id, requestId: r.id, donorId: l.ownerId, requesterId: r.requesterId,
    status: 'aktif', createdAt: ctx.now(),
  }
  db.matches.push(m)
  transition(db, ctx, l, 'eslesti', actorId, 'Talep sahibi seçildi')
  return m
}

/** Teslim yeri/saati belirlenir ve tek kullanımlık teslim kodu üretilir. */
export function scheduleDelivery(db: DB, ctx: Ctx, actorId: string, matchId: string, place: string, time: string) {
  const m = getMatch(db, matchId)
  if (m.donorId !== actorId && m.requesterId !== actorId) deny()
  if (m.status !== 'aktif') throw new DomainError('durum', 'Eşleşme aktif değil.')
  const l = getListing(db, m.listingId)
  if (l.status !== 'eslesti' && l.status !== 'teslim-planlandi')
    throw new DomainError('durum', 'Teslim bu aşamada planlanamaz.')
  if (place.trim().length < 3) throw new DomainError('gecersiz', 'Teslim yerini yazın (ör. muhtarlık önü).')
  const t = new Date(time)
  if (!time || Number.isNaN(t.getTime())) throw new DomainError('gecersiz', 'Geçerli bir teslim zamanı seçin.')
  if (t.getTime() < new Date(ctx.now()).getTime() - 60_000) throw new DomainError('gecersiz', 'Teslim zamanı geçmişte olamaz.')
  const first = l.status === 'eslesti'
  m.place = place.trim()
  m.time = t.toISOString()
  if (!m.code) m.code = ctx.code()
  if (first) transition(db, ctx, l, 'teslim-planlandi', actorId, 'Teslim yeri ve saati belirlendi')
  else db.events.push({ id: ctx.id('ev'), listingId: l.id, from: l.status, to: l.status, actorId, at: ctx.now(), note: 'Teslim planı güncellendi' })
  return m
}

/**
 * Teslim onayı: talep sahibi kodu teslim anında bağışçıya söyler, bağışçı kodu girer.
 * Kod yalnızca bir kez kullanılabilir.
 */
export function confirmDelivery(db: DB, ctx: Ctx, actorId: string, matchId: string, code: string) {
  const m = getMatch(db, matchId)
  if (m.donorId !== actorId) deny('Teslim kodunu yalnızca bağışçı girebilir.')
  if (m.codeUsedAt) throw new DomainError('kod-kullanildi', 'Bu teslim kodu zaten kullanıldı.')
  if (m.status !== 'aktif') throw new DomainError('durum', 'Eşleşme aktif değil.')
  const l = getListing(db, m.listingId)
  if (l.status !== 'teslim-planlandi') throw new DomainError('durum', 'Önce teslim yeri ve saatini planlayın.')
  if (!m.code || code.replace(/\D/g, '') !== m.code) throw new DomainError('kod-hatali', 'Teslim kodu hatalı.')
  m.codeUsedAt = ctx.now()
  m.status = 'tamamlandi'
  getRequest(db, m.requestId).status = 'kapandi'
  for (const r of db.requests) if (r.listingId === l.id && r.status === 'beklemede') r.status = 'kapandi'
  transition(db, ctx, l, 'teslim-edildi', actorId, 'Teslim kodu doğrulandı')
}

/** Eşleşme iptal edilirse ilan yeniden yayına alınır; diğer bekleyen talepler korunur. */
export function cancelMatch(db: DB, ctx: Ctx, actorId: string, matchId: string, reason = '') {
  const m = getMatch(db, matchId)
  if (m.donorId !== actorId && m.requesterId !== actorId) deny()
  if (m.status !== 'aktif') throw new DomainError('durum', 'Eşleşme aktif değil.')
  m.status = 'iptal'
  getRequest(db, m.requestId).status = 'iptal-edildi'
  const l = getListing(db, m.listingId)
  const who = actorId === m.donorId ? 'bağışçı' : 'talep sahibi'
  transition(db, ctx, l, 'yayinda', actorId, `Eşleşme ${who} tarafından iptal edildi${reason ? ': ' + reason : ''} — ilan yeniden yayında`)
}

/* ---------- göstergeler ---------- */

export function stats(db: DB, opts: { onlyDemo?: boolean } = {}) {
  const ls = db.listings.filter((l) => (opts.onlyDemo === undefined ? true : !!l.isDemo === opts.onlyDemo))
  const byStage = {
    ilanda: ls.filter((l) => l.status === 'yayinda').length,
    talepli: ls.filter((l) => l.status === 'yayinda' && db.requests.some((r) => r.listingId === l.id && r.status === 'beklemede')).length,
    eslesti: ls.filter((l) => l.status === 'eslesti').length,
    planlandi: ls.filter((l) => l.status === 'teslim-planlandi').length,
    teslim: ls.filter((l) => l.status === 'teslim-edildi').length,
  }
  // "Yeniden kullanılan eşya sayısı" yalnızca kodla tamamlanmış teslimlerden hesaplanır.
  const completed = new Set(db.matches.filter((m) => m.status === 'tamamlandi' && m.codeUsedAt).map((m) => m.listingId))
  const reused: Record<Category, number> = { kitap: 0, kiyafet: 0, ev: 0, oyuncak: 0, ekipman: 0, kirtasiye: 0 }
  for (const l of ls) if (l.status === 'teslim-edildi' && completed.has(l.id)) reused[l.category]++
  const totalReused = Object.values(reused).reduce((a, b) => a + b, 0)
  const requestCount = db.requests.filter((r) => ls.some((l) => l.id === r.listingId)).length
  return { byStage, reused, totalReused, requestCount, listingCount: ls.length }
}
