/**
 * Yerel demo deposu. Supabase yapılandırılmadığında tüm veri tarayıcıda (localStorage)
 * tutulur. Her işlem DB'nin bir kopyası üzerinde çalışır; hata olursa kopya atılır
 * (tek işlem / rollback davranışı).
 */
import { useSyncExternalStore } from 'react'
import { defaultCtx, DomainError, type Ctx } from './engine'
import { buildDemoDB } from './seed'
import type { DB, User } from './types'

const KEY = 'mkp-db-v1'
const SESSION = 'mkp-session-v1'

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as DB
  } catch { /* bozuk kayıt: yeniden üret */ }
  const db = buildDemoDB()
  persist(db)
  return db
}

function persist(db: DB) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    throw new DomainError('depolama', 'Tarayıcı depolama alanı doldu. Daha küçük bir fotoğraf deneyin.')
  }
}

let db: DB = load()
let sessionId: string | null = (() => { try { return localStorage.getItem(SESSION) } catch { return null } })()
const listeners = new Set<() => void>()
let snapshot = { db, sessionId }
const emit = () => { snapshot = { db, sessionId }; listeners.forEach((l) => l()) }

export const store = {
  subscribe(l: () => void) { listeners.add(l); return () => listeners.delete(l) },
  get: () => snapshot,
  /** Bir motor fonksiyonunu tek işlem olarak uygula. */
  run<T>(fn: (draft: DB, ctx: Ctx) => T): T {
    const draft = structuredClone(db)
    const out = fn(draft, defaultCtx)
    persist(draft)
    db = draft
    emit()
    return out
  },
  login(userId: string | null) {
    sessionId = userId
    try { userId ? localStorage.setItem(SESSION, userId) : localStorage.removeItem(SESSION) } catch { /* yoksay */ }
    emit()
  },
  resetDemo() {
    db = buildDemoDB() // sabit tohum: README'deki deneme adımları sıfırlamadan sonra da geçerli
    persist(db)
    sessionId = null
    try { localStorage.removeItem(SESSION) } catch { /* yoksay */ }
    emit()
  },
}

window.addEventListener('storage', (e) => {
  if (e.key === KEY && e.newValue) { db = JSON.parse(e.newValue); emit() }
})

export function useStore() {
  const s = useSyncExternalStore(store.subscribe, store.get)
  const me: User | undefined = s.db.users.find((u) => u.id === s.sessionId)
  return { db: s.db, me }
}
