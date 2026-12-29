import { beforeEach, describe, expect, it } from 'vitest'
import * as E from './engine'
import { buildDemoDB } from './seed'
import type { DB } from './types'

let db: DB
let n = 0
const ctx: E.Ctx = { now: () => '2026-11-01T10:00:00.000Z', id: (p) => `${p}${n++}`, code: () => '123456' }
const later = '2026-11-03T12:00:00.000Z'

function setup() {
  db = E.emptyDB()
  const reg = (name: string, email: string) => E.registerUser(db, ctx, { name, email, mahalle: 'Gülbahçe', consent: true })
  const donor = reg('Bağışçı', 'a@x.com')
  const alice = reg('Alice', 'b@x.com')
  const bob = reg('Bob', 'c@x.com')
  const listing = E.createListing(db, ctx, donor.id, {
    title: 'Masa lambası', description: 'Çalışır durumda masa lambası.', category: 'ev', condition: 'iyi', mahalle: 'Gülbahçe',
  })
  const ra = E.requestListing(db, ctx, alice.id, listing.id, 'Ders çalışmak için ihtiyacım var.')
  const rb = E.requestListing(db, ctx, bob.id, listing.id, 'Odamda hiç ışık yok, çok işime yarar.')
  return { donor, alice, bob, listing, ra, rb }
}

describe('ilan → talep → eşleşme → teslim akışı', () => {
  let s: ReturnType<typeof setup>
  beforeEach(() => { s = setup() })

  it('tam akış tamamlanır ve durum geçmişi tutulur', () => {
    const m = E.selectRequest(db, ctx, s.donor.id, s.ra.id)
    E.scheduleDelivery(db, ctx, s.donor.id, m.id, 'Muhtarlık önü', later)
    E.confirmDelivery(db, ctx, s.donor.id, m.id, '123456')
    expect(s.listing.status).toBe('teslim-edildi')
    expect(db.events.filter((e) => e.listingId === s.listing.id).map((e) => e.to))
      .toEqual(['yayinda', 'eslesti', 'teslim-planlandi', 'teslim-edildi'])
    expect(db.requests.every((r) => r.status === 'kapandi')).toBe(true)
  })

  it('bir ilan iki kişiyle aynı anda eşleşemez', () => {
    E.selectRequest(db, ctx, s.donor.id, s.ra.id)
    expect(() => E.selectRequest(db, ctx, s.donor.id, s.rb.id)).toThrowError(/zaten bir talep sahibiyle/)
    expect(db.matches.filter((m) => m.status === 'aktif')).toHaveLength(1)
  })

  it('teslim kodu yalnızca bir kez kullanılabilir', () => {
    const m = E.selectRequest(db, ctx, s.donor.id, s.ra.id)
    E.scheduleDelivery(db, ctx, s.donor.id, m.id, 'Park girişi', later)
    E.confirmDelivery(db, ctx, s.donor.id, m.id, '123456')
    expect(() => E.confirmDelivery(db, ctx, s.donor.id, m.id, '123456')).toThrowError(/zaten kullanıldı/)
  })

  it('hatalı kod teslimi tamamlamaz', () => {
    const m = E.selectRequest(db, ctx, s.donor.id, s.ra.id)
    E.scheduleDelivery(db, ctx, s.donor.id, m.id, 'Park girişi', later)
    expect(() => E.confirmDelivery(db, ctx, s.donor.id, m.id, '000000')).toThrowError(/hatalı/)
    expect(s.listing.status).toBe('teslim-planlandi')
  })

  it('eşleşme iptal edilirse ilan yeniden yayına alınır, diğer talep seçilebilir', () => {
    const m = E.selectRequest(db, ctx, s.donor.id, s.ra.id)
    E.cancelMatch(db, ctx, s.alice.id, m.id)
    expect(s.listing.status).toBe('yayinda')
    expect(s.ra.status).toBe('iptal-edildi')
    const m2 = E.selectRequest(db, ctx, s.donor.id, s.rb.id)
    expect(m2.requesterId).toBe(s.bob.id)
  })
})

describe('yetkisiz istekler reddedilir', () => {
  let s: ReturnType<typeof setup>
  beforeEach(() => { s = setup() })

  it('başkasının ilanı düzenlenemez', () => {
    expect(() => E.updateListing(db, ctx, s.alice.id, s.listing.id, { title: 'Ele geçirildi' })).toThrowError(E.DomainError)
    expect(s.listing.title).toBe('Masa lambası')
  })
  it('talep sahibini yalnızca ilan sahibi seçebilir', () => {
    expect(() => E.selectRequest(db, ctx, s.alice.id, s.ra.id)).toThrowError(/yalnızca ilan sahibi/)
  })
  it('teslim kodunu talep sahibi giremez', () => {
    const m = E.selectRequest(db, ctx, s.donor.id, s.ra.id)
    E.scheduleDelivery(db, ctx, s.donor.id, m.id, 'Park', later)
    expect(() => E.confirmDelivery(db, ctx, s.alice.id, m.id, '123456')).toThrowError(/yalnızca bağışçı/)
  })
  it('eşleşmeye dahil olmayan kişi iptal edemez', () => {
    const m = E.selectRequest(db, ctx, s.donor.id, s.ra.id)
    expect(() => E.cancelMatch(db, ctx, s.bob.id, m.id)).toThrowError(/yetkiniz yok/)
  })
  it('başkasının talebi geri çekilemez', () => {
    expect(() => E.withdrawRequest(db, ctx, s.bob.id, s.ra.id)).toThrowError(E.DomainError)
  })
  it('yönetici olmayan ilan kaldıramaz', () => {
    expect(() => E.adminRemoveListing(db, ctx, s.alice.id, s.listing.id, 'Uygunsuz içerik')).toThrowError(/yöneticilere/)
  })
  it('kendi ilanına talep gönderilemez', () => {
    expect(() => E.requestListing(db, ctx, s.donor.id, s.listing.id, 'Kendime talep gönderiyorum')).toThrowError(/Kendi ilanınıza/)
  })
})

describe('doğrulama ve göstergeler', () => {
  it('açıklamada telefon numarası reddedilir', () => {
    expect(E.validateListing({ title: 'Kitap', description: 'Arayın: 0532 123 45 67', category: 'kitap', condition: 'iyi', mahalle: 'Değirmen' }).description)
      .toMatch(/telefon/)
  })
  it('yeniden kullanılan eşya sayısı yalnızca tamamlanan teslimlerden hesaplanır', () => {
    const s = setup()
    const m = E.selectRequest(db, ctx, s.donor.id, s.ra.id)
    E.scheduleDelivery(db, ctx, s.donor.id, m.id, 'Park', later)
    expect(E.stats(db).totalReused).toBe(0)
    E.confirmDelivery(db, ctx, s.donor.id, m.id, '123456')
    expect(E.stats(db).totalReused).toBe(1)
    expect(E.stats(db).reused.ev).toBe(1)
  })
  it('demo verisi en az 30 ilan ve 10 gönüllü içerir, hepsi etiketlidir', () => {
    const d = buildDemoDB()
    expect(d.listings.length).toBeGreaterThanOrEqual(30)
    expect(d.users.filter((u) => u.role === 'user').length).toBeGreaterThanOrEqual(10)
    expect(d.listings.every((l) => l.isDemo)).toBe(true)
    expect(E.stats(d).totalReused).toBeGreaterThan(0)
  })
})
