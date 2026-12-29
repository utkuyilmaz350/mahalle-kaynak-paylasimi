import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { store, useStore } from '../lib/store'
import * as E from '../lib/engine'
import type { Mahalle } from '../lib/types'
import { MAHALLELER } from '../lib/types'
import { Avatar, useAction } from '../components/ui'

export default function Login() {
  const { db } = useStore()
  const nav = useNavigate()
  const loc = useLocation()
  const run = useAction()
  const from = (loc.state as { from?: string } | null)?.from ?? '/panom'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [mahalle, setMahalle] = useState<Mahalle | ''>('')
  const [consent, setConsent] = useState(false)
  const [touched, setTouched] = useState(false)
  const [kvkk, setKvkk] = useState(false)

  const errs = E.validateRegister({ name, email, mahalle: mahalle as Mahalle, consent })
  const e = (k: string) => (touched ? errs[k] : undefined)
  const enter = (id: string) => { store.login(id); nav(from, { replace: true }) }

  const demoUsers = db.users.filter((u) => u.isDemo)

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
      <section>
        <p className="label-mono text-tomato">Hızlı demo</p>
        <h2 className="display text-4xl font-black">Bir komşunun yerine geç</h2>
        <p className="mt-2 text-ink-2">Değerlendirme ve kullanılabilirlik testi için yapay hesaplar. Bir hesap seçin; akışı bağışçı ve talep eden olarak deneyin.</p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {demoUsers.map((u, i) => {
            const listings = db.listings.filter((l) => l.ownerId === u.id).length
            return (
              <li key={u.id}>
                <button
                  onClick={() => enter(u.id)}
                  className="reveal flex w-full items-center gap-3 rounded-2xl border-2 border-ink bg-sheet p-3 text-left transition hover:-translate-y-0.5 hover:shadow-[4px_4px_0_var(--color-ink)]"
                  style={{ animationDelay: `${i * 30}ms` }}
                >
                  <Avatar user={u} size={42} />
                  <span className="min-w-0">
                    <span className="block font-bold">{u.name}{u.role === 'admin' && <span className="ml-1 rounded bg-tomato px-1 text-xs text-sheet">yönetici</span>}</span>
                    <span className="block text-xs text-ink-2">{u.mahalle} · {listings} ilan</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="inked h-fit rounded-3xl bg-sheet p-6 sm:p-8">
        <p className="label-mono text-tomato">Yeni hesap</p>
        <h2 className="display text-4xl font-black">Mahalleye katıl</h2>
        <p className="mt-1 text-sm text-ink-2">Yalnızca gereken en az bilgiyi istiyoruz. Açık adres ve telefon <b>istenmez</b>.</p>
        <form
          className="mt-6 space-y-4"
          noValidate
          onSubmit={(ev) => {
            ev.preventDefault()
            setTouched(true)
            if (Object.keys(errs).length) return
            const u = run(() => store.run((d, c) => E.registerUser(d, c, { name, email, mahalle: mahalle as Mahalle, consent })), 'Hoş geldin, komşu!')
            if (u) enter(u.id)
          }}
        >
          <label className="block">
            <span className="text-sm font-semibold">Ad veya rumuz</span>
            <input className="field mt-1" value={name} onChange={(x) => setName(x.target.value)} placeholder="Ör. Ayşe T." aria-invalid={!!e('name')} />
            {e('name') && <span className="text-sm font-semibold text-tomato">{e('name')}</span>}
          </label>
          <label className="block">
            <span className="text-sm font-semibold">E-posta</span>
            <input className="field mt-1" type="email" value={email} onChange={(x) => setEmail(x.target.value)} placeholder="ornek@posta.com" aria-invalid={!!e('email')} />
            {e('email') && <span className="text-sm font-semibold text-tomato">{e('email')}</span>}
          </label>
          <div>
            <span className="text-sm font-semibold">Mahalle</span>
            <div className="mt-1 flex flex-wrap gap-2">
              {MAHALLELER.map((m) => <button type="button" key={m} className="chip" aria-pressed={mahalle === m} onClick={() => setMahalle(m)}>{m}</button>)}
            </div>
            {e('mahalle') && <span className="text-sm font-semibold text-tomato">{e('mahalle')}</span>}
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1 accent-tomato" checked={consent} onChange={(x) => setConsent(x.target.checked)} />
            <span>
              <button type="button" className="font-semibold underline" onClick={() => setKvkk((v) => !v)}>KVKK aydınlatma metnini</button> okudum; verilerimin yalnızca paylaşım sürecini yürütmek için işlenmesini kabul ediyorum.
            </span>
          </label>
          {e('consent') && <span className="text-sm font-semibold text-tomato">{e('consent')}</span>}
          {kvkk && (
            <div className="reveal rounded-xl border-2 border-dashed border-ink bg-paper p-4 text-xs leading-relaxed text-ink-2">
              <b className="text-ink">Aydınlatma Metni (6698 sayılı KVKK m.10) — özet</b><br />
              <b>İşlenen veriler:</b> ad/rumuz, e-posta, mahalle; ilan ve talep içerikleri. <b>Amaç:</b> ücretsiz eşya paylaşımı için eşleştirme ve teslim sürecinin yürütülmesi.
              <b> Görünürlük:</b> ilanlarda yalnızca rumuz ve mahalle görünür; teslim yeri yalnızca eşleşen iki tarafa gösterilir.
              <b> Saklama:</b> hesap silinene kadar; test kayıtları değerlendirme sonrası en geç 30 gün içinde silinir.
              <b> Haklarınız:</b> KVKK m.11 kapsamındaki erişim, düzeltme ve silme talepleri için yöneticiye başvurabilirsiniz.
              <br /><i>Bu demo sürümünde veriler yalnızca bu tarayıcıda saklanır.</i>
            </div>
          )}
          <button className="btn btn-primary w-full text-lg">Katıl ve başla</button>
        </form>
      </section>
    </div>
  )
}
