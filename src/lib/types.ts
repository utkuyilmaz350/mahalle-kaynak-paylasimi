export type Role = 'user' | 'admin'

export const CATEGORIES = ['kitap', 'kiyafet', 'ev', 'oyuncak', 'ekipman', 'kirtasiye'] as const
export type Category = (typeof CATEGORIES)[number]

export const CATEGORY_LABEL: Record<Category, string> = {
  kitap: 'Kitap',
  kiyafet: 'Kıyafet',
  ev: 'Ev Eşyası',
  oyuncak: 'Oyuncak',
  ekipman: 'Ekipman',
  kirtasiye: 'Kırtasiye',
}

export const CONDITIONS = ['yeni-gibi', 'iyi', 'kullanilabilir'] as const
export type Condition = (typeof CONDITIONS)[number]
export const CONDITION_LABEL: Record<Condition, string> = {
  'yeni-gibi': 'Yeni gibi',
  iyi: 'İyi',
  kullanilabilir: 'Kullanılabilir',
}

export const MAHALLELER = ['Çınaraltı', 'Gülbahçe', 'Değirmen', 'Kuyubaşı', 'Yeniçeşme', 'Sarıkaya'] as const
export type Mahalle = (typeof MAHALLELER)[number]
export const ILCE = 'Yeşilvadi'

export type ListingStatus = 'yayinda' | 'eslesti' | 'teslim-planlandi' | 'teslim-edildi' | 'iptal' | 'kaldirildi'
export const STATUS_LABEL: Record<ListingStatus, string> = {
  yayinda: 'Yayında',
  eslesti: 'Eşleşti',
  'teslim-planlandi': 'Teslim planlandı',
  'teslim-edildi': 'Teslim edildi',
  iptal: 'İptal',
  kaldirildi: 'Kaldırıldı',
}

export type RequestStatus = 'beklemede' | 'secildi' | 'iptal-edildi' | 'geri-cekildi' | 'kapandi'

export interface User {
  id: string
  name: string // rumuz
  email: string
  mahalle: Mahalle
  role: Role
  createdAt: string
  isDemo?: boolean
}

export interface Listing {
  id: string
  ownerId: string
  title: string
  description: string
  category: Category
  condition: Condition
  mahalle: Mahalle
  photo?: string
  status: ListingStatus
  createdAt: string
  isDemo?: boolean
}

export interface ItemRequest {
  id: string
  listingId: string
  requesterId: string
  note: string
  status: RequestStatus
  createdAt: string
}

export interface Match {
  id: string
  listingId: string
  requestId: string
  donorId: string
  requesterId: string
  status: 'aktif' | 'iptal' | 'tamamlandi'
  place?: string
  time?: string
  code?: string
  codeUsedAt?: string
  createdAt: string
}

export interface StatusEvent {
  id: string
  listingId: string
  from: ListingStatus | null
  to: ListingStatus
  actorId: string
  at: string
  note?: string
}

export interface DB {
  version: 1
  users: User[]
  listings: Listing[]
  requests: ItemRequest[]
  matches: Match[]
  events: StatusEvent[]
}
