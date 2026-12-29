/**
 * Demo için yapay test verisi üretir. Tüm kayıtlar isDemo=true olarak etiketlenir
 * ve gerçek etki olarak sunulmaz. Aynı tohum (seed) her zaman aynı veriyi üretir.
 */
import * as E from './engine'
import type { Category, Condition, DB, Mahalle } from './types'
import { MAHALLELER } from './types'

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const PEOPLE: [string, Mahalle][] = [
  ['Ayşe T.', 'Çınaraltı'], ['Mert K.', 'Gülbahçe'], ['Zeynep A.', 'Değirmen'], ['Emre Y.', 'Kuyubaşı'],
  ['Elif S.', 'Yeniçeşme'], ['Can D.', 'Sarıkaya'], ['Selin Ö.', 'Çınaraltı'], ['Burak E.', 'Gülbahçe'],
  ['Deniz Ç.', 'Değirmen'], ['Hatice N.', 'Kuyubaşı'],
]

const ITEMS: [Category, string, string, Condition][] = [
  ['kitap', 'LGS hazırlık seti (6 kitap)', 'Geçen yıl kullanıldı, birkaç sayfada kurşun kalem işaretleri var. Matematik ve fen ağırlıklı.', 'iyi'],
  ['kitap', 'Sabahattin Ali — 4 roman', 'Kürk Mantolu Madonna dahil dört roman. Kapakları sağlam, okunmuş.', 'iyi'],
  ['kitap', 'Üniversite kalkülüs kitabı', 'Thomas Calculus Türkçe baskı, cilt 1. Not alınmamış, temiz.', 'yeni-gibi'],
  ['kitap', 'Çocuk masal kitapları (12 adet)', 'Okul öncesi için resimli masal kitapları. Bir ikisinin köşesi yıpranmış.', 'kullanilabilir'],
  ['kitap', 'İngilizce okuma seti A2', 'Kademeli okuma kitapları, CD’leri yok ama metinler eksiksiz.', 'iyi'],
  ['kitap', 'YKS deneme kitapları', 'Çözülmemiş 3 deneme kitabı, sınava hazırlanan biri için.', 'yeni-gibi'],
  ['kiyafet', 'Kışlık mont (çocuk 8 yaş)', 'Lacivert, kapüşonlu, fermuarı sağlam. Bir kış giyildi.', 'iyi'],
  ['kiyafet', 'Erkek takım elbise 50 beden', 'Mezuniyette bir kez giyildi. Kuru temizlemeden yeni geldi.', 'yeni-gibi'],
  ['kiyafet', 'Bebek tulumları (0-6 ay, 7 adet)', 'Pamuklu, yıkanmış ve katlanmış. Lekesiz.', 'iyi'],
  ['kiyafet', 'Kadın bot 38 numara', 'Kahverengi deri bot, tabanı biraz aşınmış ama su almıyor.', 'kullanilabilir'],
  ['kiyafet', 'Okul forması seti', 'İlkokul forması, 2 tişört ve 1 eşofman altı. 9-10 yaş.', 'iyi'],
  ['ev', 'Çay takımı (6 kişilik)', 'İnce belli bardaklar ve tabakları, hiç kırık yok.', 'yeni-gibi'],
  ['ev', 'Tek kişilik nevresim takımı', 'İki takım, pamuklu. Öğrenci evi için ideal.', 'iyi'],
  ['ev', 'Masa lambası', 'Ayarlanabilir kollu çalışma lambası, LED ampulü takılı.', 'iyi'],
  ['ev', 'Tencere seti (3 parça)', 'Çelik tencereler, kapakları ile. Taşındığımız için fazla geldi.', 'kullanilabilir'],
  ['ev', 'Ütü masası', 'Katlanır ütü masası, kılıfı yeni değiştirildi.', 'iyi'],
  ['ev', 'Elektrikli su ısıtıcısı', 'Çalışıyor, kireç temizliği yapıldı. 1.7 L.', 'kullanilabilir'],
  ['oyuncak', 'Lego kutusu (karışık parçalar)', 'Yaklaşık 2 kg karışık parça, talimatsız. Yaratıcı oyun için.', 'iyi'],
  ['oyuncak', 'Ahşap yapboz seti', '4 farklı ahşap yapboz, parçaları eksiksiz. 3+ yaş.', 'yeni-gibi'],
  ['oyuncak', 'Çocuk bisikleti (16 jant)', 'Yan tekerlekleri var, zinciri yağlandı. Zili çalışıyor.', 'kullanilabilir'],
  ['oyuncak', 'Kutu oyunları (3 adet)', 'Monopoly benzeri, tabu ve bir kart oyunu. Tüm parçalar tam.', 'iyi'],
  ['oyuncak', 'Peluş oyuncaklar', 'Yıkanmış 5 peluş oyuncak. Etiketleri sökülmüş.', 'iyi'],
  ['ekipman', 'Akülü matkap', 'Tek bataryalı, şarj aleti ile. Birkaç uç dahil.', 'iyi'],
  ['ekipman', 'Bebek arabası', 'Katlanır puset, yağmurluğu var. Tekerlekleri sağlam.', 'kullanilabilir'],
  ['ekipman', 'Kamp çadırı (2 kişilik)', 'İki kez kullanıldı, kazıkları ve çantası eksiksiz.', 'yeni-gibi'],
  ['ekipman', 'Yoga matı + direnç bandı', 'Mat 6 mm, bantlar üç farklı sertlikte.', 'iyi'],
  ['ekipman', 'Merdiven (5 basamak)', 'Alüminyum ev merdiveni, sağlam ve hafif.', 'iyi'],
  ['kirtasiye', 'Kullanılmamış defterler (10 adet)', 'Kareli ve çizgili A4 defterler, ambalajında.', 'yeni-gibi'],
  ['kirtasiye', 'Bilimsel hesap makinesi', 'Casio fx-991, pil yeni değişti. Lise/üniversite için.', 'iyi'],
  ['kirtasiye', 'Resim seti ve tuval', 'Akrilik boya seti, fırçalar ve iki boş tuval.', 'iyi'],
  ['kirtasiye', 'Okul çantası', 'Ortopedik sırt çantası, bir dönem kullanıldı.', 'iyi'],
  ['kirtasiye', 'Geometri takımı ve pergel', 'Metal pergel, cetvel seti ve iletki. Kutusunda.', 'yeni-gibi'],
  ['ev', 'Kitaplık (5 raflı)', 'Beyaz sunta kitaplık, sökülmüş halde, vidaları poşette.', 'kullanilabilir'],
  ['kitap', 'Yemek kitabı koleksiyonu', 'Türk mutfağı ve hamur işleri üzerine 3 kitap.', 'iyi'],
]

const NEEDS = [
  'Oğlum bu yıl sınava hazırlanıyor, kaynak almakta zorlanıyoruz.',
  'Yurttan eve çıktım, evi sıfırdan kuruyorum. Çok işime yarar.',
  'Kızım için arıyordum, ihtiyacımız var. Teşekkürler şimdiden.',
  'Mahallemizdeki etüt merkezinde çocuklarla kullanacağız.',
  'Yeni taşındık, eşyalarımızın bir kısmı depremde zarar gördü.',
  'Üniversite öğrencisiyim, burs dışında gelirim yok.',
  'Annem için istiyorum, kendisi yaşlı ve bu çok işini kolaylaştırır.',
  'Kardeşimle paylaşacağız, ikimiz de okuyoruz.',
  'Gönüllü olduğum kütüphane köşesine koymak istiyorum.',
  'Bebeğimiz yolda, ihtiyaç listemizde bu vardı.',
]

const PLACES = ['Muhtarlık önü', 'Cami avlusu yanındaki bank', 'Parkın girişi', 'Semt pazarı çıkışı', 'Kütüphane önü', 'Eczane köşesi']

export function buildDemoDB(seed = 47): DB {
  const r = rng(seed)
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]
  const db = E.emptyDB()
  let clock = Date.now() - 48 * 86400_000
  let n = 0
  const ctx: E.Ctx = {
    now: () => new Date(clock).toISOString(),
    id: (p) => `${p}_demo${(n++).toString(36)}`,
    code: () => String(Math.floor(r() * 1_000_000)).padStart(6, '0'),
  }
  const tick = (hours: number) => (clock += hours * 3600_000 * (0.4 + r()))

  // Yönetici (muhtarlık / öğrenci topluluğu)
  db.users.push({ id: 'u_admin', name: 'Muhtarlık Masası', email: 'yonetici@demo.local', mahalle: 'Çınaraltı', role: 'admin', createdAt: ctx.now(), isDemo: true })
  const users = PEOPLE.map(([name, mahalle], i) => {
    const u = E.registerUser(db, ctx, { name, mahalle, email: `gonullu${i + 1}@demo.local`, consent: true })
    u.isDemo = true
    return u
  })

  // Hedef: listedeki her eşya için ilan, dağınık durumlarla
  const plan = ITEMS.map((_, i) => {
    const x = r()
    return i < 2 ? 'teslim' : x < 0.3 ? 'teslim' : x < 0.42 ? 'planli' : x < 0.52 ? 'eslesti' : x < 0.58 ? 'iptalden-geri' : 'yayinda'
  })

  ITEMS.forEach(([category, title, description, condition], i) => {
    tick(12)
    const owner = users[i % users.length]
    const l = E.createListing(db, ctx, owner.id, {
      title, description, category, condition,
      mahalle: r() < 0.75 ? owner.mahalle : pick(MAHALLELER),
    })
    l.isDemo = true
    const others = users.filter((u) => u.id !== owner.id).sort(() => r() - 0.5)
    const reqCount = plan[i] === 'yayinda' ? Math.floor(r() * 4) : 2 + Math.floor(r() * 3)
    const reqs = others.slice(0, reqCount).map((u) => {
      tick(2)
      return E.requestListing(db, ctx, u.id, l.id, pick(NEEDS))
    })
    if (plan[i] === 'yayinda' || reqs.length === 0) return
    tick(6)
    const m = E.selectRequest(db, ctx, owner.id, pick(reqs).id)
    if (plan[i] === 'iptalden-geri') {
      tick(14)
      E.cancelMatch(db, ctx, m.requesterId, m.id, 'Planlarım değişti')
      return
    }
    if (plan[i] === 'eslesti') return
    tick(6)
    const future = plan[i] === 'planli'
    const when = new Date(future ? Date.now() + (1 + Math.floor(r() * 5)) * 86400_000 : clock + 6 * 3600_000)
    if (future) when.setHours(10 + Math.floor(r() * 8), r() < 0.5 ? 0 : 30, 0, 0)
    else when.setMinutes(60, 0, 0)
    E.scheduleDelivery(db, ctx, owner.id, m.id, pick(PLACES), when.toISOString())
    if (future) return
    tick(14)
    E.confirmDelivery(db, ctx, owner.id, m.id, m.code!)
  })

  return db
}
