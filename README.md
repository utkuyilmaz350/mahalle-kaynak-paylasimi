# Mahalle Kaynak Paylaşımı

Kullanılmayan eşyaların mahalledeki ihtiyaç sahipleriyle **ücretsiz** eşleştirildiği web prototipi.
Sosyal Sorumluluk dersi kapsamında geliştirildi (SKA 12.5, 11, 4, 10).

**Canlı demo:** https://utkuyilmaz350.github.io/mahalle-kaynak-paylasimi/

![Ana sayfa ve mahalle seçimi](docs/ekran/ana-sayfa.jpg)

## İki dakikada deneyin

Kurulum ve şifre gerekmez. Kişiler ve ilanlar yapaydır; veriler yalnızca sizin tarayıcınızda tutulur.

1. **Giriş yap** sayfasından **Selin Ö.** hesabını seçin (bağışçı).
2. **Panom**'da "Kışlık mont" ilanını açın, talepleri okuyup **Burak E.** için **Bu kişiyi seç** deyin.
3. Teslim yerini ve saatini belirleyip **Teslimi planla**'ya basın.
4. **Çıkış** yapıp **Burak E.** olarak girin; aynı ilanda tek kullanımlık teslim kodunu görün.
5. Yeniden **Selin Ö.** olarak girip kodu yazın. İlan "Teslim edildi" olur, **Etki** sayfasındaki sayı artar.

Baştan başlamak için sayfanın altındaki **Demo verisini sıfırla** bağlantısını kullanın.

| İlan panosu | Gelen talepler |
|---|---|
| ![İlan panosu](docs/ekran/pano.jpg) | ![Gelen talepler](docs/ekran/talepler.jpg) |

| Teslim kodu | Etki panosu |
|---|---|
| ![Teslim kodu](docs/ekran/teslim-kodu.jpg) | ![Etki panosu](docs/ekran/etki.jpg) |

## Projenin durumu

| Çalışma | Durum |
|---|---|
| İlan, talep, eşleşme ve teslim akışı | Tamamlandı |
| Birim testleri (15 test) | Tamamlandı |
| Supabase şeması (`supabase/schema.sql`) | Yazıldı, henüz canlı veritabanında çalıştırılmadı |
| Supabase bağlantısı | Yapılacak |
| Gönüllülerle kullanılabilirlik testi | Yapılacak |
| Playwright testleri, ER ve UML diyagramları | Yapılacak |

## Bilgisayarda çalıştırma

[Node.js](https://nodejs.org) 22 gerekir.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest birim testleri
npm run build    # üretim derlemesi (dist/)
```

Uygulama ilk açılışta **yapay demo verisi** üretir (10 gönüllü + 1 yönetici hesabı, 34 ilan).
Tüm demo kayıtları `isDemo` ile etiketlenir ve Etki panosunda "Demo verisi" olarak işaretlenir.

## Akış

1. **İlan** — fotoğraf (isteğe bağlı, tarayıcıda küçültülür), kategori, durum, mahalle. Açıklamada telefon numarası reddedilir.
2. **Talep** — kısa ihtiyaç açıklamasıyla (10–280 karakter). Kişi başına ilan başına tek bekleyen talep.
3. **Eşleşme** — bağışçı talepleri okuyup birini seçer. Bir ilan aynı anda yalnızca bir kişiyle eşleşir.
4. **Teslim planı** — yer + saat; yalnızca iki tarafa görünür. Tek kullanımlık 6 haneli kod üretilir.
5. **Teslim onayı** — talep eden kodu söyler, bağışçı girer. Kod bir kez kullanılabilir.
6. Eşleşme iptal edilirse ilan otomatik olarak yeniden yayına alınır. Her geçiş durum geçmişine yazılır.

Durumlar: `yayinda → eslesti → teslim-planlandi → teslim-edildi` (+ `iptal`, `kaldirildi`).

## Mimari

React 18, TypeScript, Vite ve Tailwind CSS.

| Katman | Dosya |
|---|---|
| İş kuralları (durum makinesi, yetki, doğrulama) | `src/lib/engine.ts` |
| Birim testleri | `src/lib/engine.test.ts` |
| Yerel depo (tek işlem / rollback) | `src/lib/store.ts` |
| Yapay demo verisi (tohumlu, tekrarlanabilir) | `src/lib/seed.ts` |
| Supabase şeması, RLS ve RPC fonksiyonları | `supabase/schema.sql` |
| Sayfalar | `src/pages/*` |
| Test ve GitHub Pages yayını | `.github/workflows/yayin.yml` |

Prototip, tüm kuralları `engine.ts` içinde saf fonksiyonlar olarak uygular ve veriyi tarayıcıda (localStorage) tutar;
böylece sunucu kurulumu olmadan demo yapılabilir. `supabase/schema.sql` aynı kuralların veritabanı karşılığı olarak tasarlanmıştır:

- **Çifte eşleşme engeli:** `one_active_match` kısmi benzersiz indeksi + `select ... for update` satır kilidi.
- **Tek kullanımlık kod:** `matches.code_hash` (bcrypt) + `code_used_at`; düz kod yalnızca talep sahibinin okuyabildiği `delivery_codes` tablosunda.
- **RLS:** kullanıcı yalnızca kendi ilanını/talebini değiştirir; eşleşme ve teslim durumları yalnızca `security definer` fonksiyonlarla değişir.

### Supabase'e geçiş (planlanan)

1. Supabase projesi oluşturun, `supabase/schema.sql` dosyasını SQL Editor'da çalıştırın.
2. `listing-photos` adlı Storage bucket'ı oluşturun (dosyadaki politika notuna bakın).
3. `.env` dosyasına `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` ekleyin.
4. `store.ts` içindeki `store.run(...)` çağrılarını karşılık gelen RPC'lere (`select_request`, `schedule_delivery`, `confirm_delivery`, `cancel_match`, …) bağlayın.

## Gizlilik (KVKK)

- Yalnızca asgari veri: rumuz, e-posta, mahalle. Açık adres ve telefon istenmez/gösterilmez.
- Teslim yeri yalnızca eşleşen iki tarafa görünür.
- Fotoğraf yüklerken kişisel bilgi (yüz, adres, plaka) kontrol onayı istenir; yönetici uygunsuz ilanı gerekçeyle kaldırabilir.
- Kayıt sırasında aydınlatma metni (m.10) özeti gösterilir.

## Lisanslar

React, React Router, Vite, Tailwind CSS, Vitest — MIT. Fontlar (Fraunces, Instrument Sans, JetBrains Mono) — SIL Open Font License.
Eşya çizimleri bu proje için SVG olarak hazırlanmıştır.
