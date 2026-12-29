import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { store, useStore } from '../lib/store'
import * as E from '../lib/engine'
import type { Category, Condition, Mahalle } from '../lib/types'
import { CATEGORIES, CATEGORY_LABEL, CONDITIONS, CONDITION_LABEL, MAHALLELER } from '../lib/types'
import ItemArt from '../components/ItemArt'
import { useAction, useToast } from '../components/ui'

/** Fotoğrafı tarayıcıda küçültür (en fazla 900px, JPEG). */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url })
    const k = Math.min(1, 900 / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.72)
  } finally { URL.revokeObjectURL(url) }
}

const COND_HINT: Record<Condition, string> = {
  'yeni-gibi': 'Neredeyse hiç kullanılmamış',
  iyi: 'Kullanılmış ama sorunsuz',
  kullanilabilir: 'Kusurları var, iş görür',
}

export default function NewListing() {
  const { id } = useParams()
  const { db, me } = useStore()
  const nav = useNavigate()
  const run = useAction()
  const toast = useToast()
  const editing = id ? db.listings.find((l) => l.id === id) : undefined

  const [title, setTitle] = useState(editing?.title ?? '')
  const [description, setDescription] = useState(editing?.description ?? '')
  const [category, setCategory] = useState<Category | ''>(editing?.category ?? '')
  const [condition, setCondition] = useState<Condition | ''>(editing?.condition ?? '')
  const [mahalle, setMahalle] = useState<Mahalle | ''>(editing?.mahalle ?? me?.mahalle ?? '')
  const [photo, setPhoto] = useState<string | undefined>(editing?.photo)
  const [touched, setTouched] = useState(false)
  const [photoOk, setPhotoOk] = useState(false)

  if (id && (!editing || editing.ownerId !== me?.id))
    return <p className="py-20 text-center text-xl">Bu ilanı düzenleme yetkiniz yok. <Link className="underline" to="/">Panoya dön</Link></p>

  const input = { title, description, category: category as Category, condition: condition as Condition, mahalle: mahalle as Mahalle, photo }
  const errs = E.validateListing(input)
  const err = (k: string) => (touched ? errs[k] : undefined)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (Object.keys(errs).length) { toast('Formdaki işaretli alanları düzeltin.', 'err'); return }
    if (photo && !photoOk && photo !== editing?.photo) { toast('Fotoğraf için gizlilik onayını işaretleyin.', 'err'); return }
    const out = editing
      ? run(() => store.run((d, c) => E.updateListing(d, c, me!.id, editing.id, input)), 'İlan güncellendi.')
      : run(() => store.run((d, c) => E.createListing(d, c, me!.id, input)), 'İlanın panoya asıldı!')
    if (out) nav(`/ilan/${out.id}`)
  }

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.2fr_.8fr]">
      <form onSubmit={submit} noValidate className="space-y-7">
        <div>
          <p className="label-mono text-tomato">{editing ? 'İlanı düzenle' : 'Yeni ilan'}</p>
          <h2 className="display text-5xl font-black">Panoya ne asıyoruz?</h2>
        </div>

        <Field label="1 · Kategori" error={err('category')}>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {CATEGORIES.map((c) => (
              <button
                type="button" key={c} aria-pressed={category === c} onClick={() => setCategory(c)}
                className={`overflow-hidden rounded-xl border-2 border-ink text-xs font-bold transition ${category === c ? 'shadow-[3px_3px_0_var(--color-ink)] -translate-y-0.5' : 'opacity-70 hover:opacity-100'}`}
              >
                <ItemArt category={c} seed={c + 'x'} className="aspect-square w-full" />
                <span className={`block py-1 ${category === c ? 'bg-ink text-sheet' : 'bg-sheet'}`}>{CATEGORY_LABEL[c]}</span>
              </button>
            ))}
          </div>
        </Field>

        <Field label="2 · Başlık" error={err('title')} hint={`${title.trim().length}/60`}>
          <input className="field text-lg" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder="Ör. Bilimsel hesap makinesi" aria-invalid={!!err('title')} />
        </Field>

        <Field label="3 · Açıklama" error={err('description')} hint={`${description.trim().length}/500`}>
          <textarea className="field min-h-[120px]" value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} placeholder="Nasıl bir durumda, eksik parçası var mı, kimin işine yarar?" aria-invalid={!!err('description')} />
        </Field>

        <Field label="4 · Durumu" error={err('condition')}>
          <div className="grid gap-2 sm:grid-cols-3">
            {CONDITIONS.map((c) => (
              <label key={c} className={`cursor-pointer rounded-xl border-2 border-ink p-3 transition ${condition === c ? 'bg-ink text-sheet' : 'bg-sheet hover:bg-paper-2'}`}>
                <input type="radio" name="cond" className="sr-only" checked={condition === c} onChange={() => setCondition(c)} />
                <span className="block font-bold">{CONDITION_LABEL[c]}</span>
                <span className="text-xs opacity-75">{COND_HINT[c]}</span>
              </label>
            ))}
          </div>
        </Field>

        <Field label="5 · Mahalle" error={err('mahalle')} hint="Açık adres istemiyoruz">
          <div className="flex flex-wrap gap-2">
            {MAHALLELER.map((m) => <button type="button" key={m} className="chip" aria-pressed={mahalle === m} onClick={() => setMahalle(m)}>{m}</button>)}
          </div>
        </Field>

        <Field label="6 · Fotoğraf (isteğe bağlı)">
          <div className="flex flex-wrap items-center gap-4">
            <label className="btn btn-ghost cursor-pointer">
              📷 {photo ? 'Değiştir' : 'Fotoğraf seç'}
              <input
                type="file" accept="image/*" className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  if (!f.type.startsWith('image/')) return toast('Yalnızca görsel dosyaları yükleyin.', 'err')
                  if (f.size > 8 * 1024 * 1024) return toast('Fotoğraf 8 MB’den küçük olmalı.', 'err')
                  try { setPhoto(await shrink(f)); setPhotoOk(false) } catch { toast('Fotoğraf okunamadı.', 'err') }
                }}
              />
            </label>
            {photo && <button type="button" className="text-sm underline" onClick={() => setPhoto(undefined)}>Fotoğrafı kaldır</button>}
          </div>
          {photo && (
            <label className="mt-3 flex items-start gap-2 rounded-xl border-2 border-dashed border-tomato bg-rose/30 p-3 text-sm">
              <input type="checkbox" className="mt-1 accent-tomato" checked={photoOk} onChange={(e) => setPhotoOk(e.target.checked)} />
              <span>Fotoğrafta <b>yüz, ev adresi, kapı numarası, plaka</b> gibi kişisel bilgi bulunmadığını kontrol ettim.</span>
            </label>
          )}
          {!photo && <p className="mt-2 text-sm text-ink-2">Fotoğraf eklemezsen kategoriye uygun bir çizim kullanılır.</p>}
        </Field>

        <div className="flex flex-wrap gap-3 border-t-2 border-ink pt-6">
          <button className="btn btn-primary text-lg">{editing ? 'Kaydet' : 'Panoya as 📌'}</button>
          <button type="button" className="btn btn-ghost" onClick={() => nav(-1)}>Vazgeç</button>
        </div>
      </form>

      {/* Canlı önizleme */}
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <p className="label-mono mb-4 text-ink-2">Canlı önizleme</p>
        <div className="flyer rotate-[1.5deg] rounded-[3px]">
          <span className="tape" />
          <div className="p-3">
            <div className="aspect-[200/150] overflow-hidden border-[1.5px] border-ink">
              {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : category ? <ItemArt category={category} seed={title || 'onizleme'} className="h-full w-full" /> : <div className="flex h-full items-center justify-center bg-paper-2 text-ink-2">Kategori seç</div>}
            </div>
            <div className="mt-3 flex justify-between">
              <span className="label-mono text-ink-2">{category ? CATEGORY_LABEL[category] : '—'}</span>
              <span className="label-mono text-ink-2">{condition ? CONDITION_LABEL[condition] : '—'}</span>
            </div>
            <h3 className="display mt-1 text-2xl font-semibold leading-tight">{title || 'Başlığın burada'}</h3>
            <p className="mt-1 line-clamp-3 text-sm text-ink-2">{description || 'Açıklaman burada görünecek.'}</p>
            <p className="mt-2 text-sm text-ink-2">{me?.name} · 📍 {mahalle || '—'}</p>
          </div>
          <div className="tabs">{Array.from({ length: 6 }).map((_, i) => <span key={i}>TALEP ET</span>)}</div>
        </div>
        <div className="mt-8 rounded-2xl border-2 border-ink bg-sheet p-4 text-sm">
          <p className="font-bold">🔒 Gizlilik hatırlatması</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-2">
            <li>İlanda yalnızca rumuzun ve mahallen görünür.</li>
            <li>Telefon numarası yazma; teslim yeri eşleşince ikinize özel paylaşılır.</li>
            <li>Platform yalnızca <b>ücretsiz</b> paylaşım içindir — satış, kargo yok.</li>
          </ul>
        </div>
      </aside>
    </div>
  )
}

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="display text-xl font-bold">{label}</span>
        {hint && <span className="font-mono text-xs text-ink-2">{hint}</span>}
      </div>
      {children}
      {error && <p className="mt-2 text-sm font-semibold text-tomato" role="alert">↳ {error}</p>}
    </div>
  )
}
