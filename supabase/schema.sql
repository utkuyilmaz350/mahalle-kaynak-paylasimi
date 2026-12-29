-- =====================================================================
-- Mahalle Kaynak Paylaşımı — Supabase (PostgreSQL) şeması
-- Tablolar, satır düzeyinde yetkilendirme (RLS) ve durum geçişlerini
-- tek işlemde uygulayan kontrollü fonksiyonlar.
-- Kurallar src/lib/engine.ts ile birebir aynıdır.
-- Supabase SQL Editor'da bir kez çalıştırın.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- tipler ----------
create type category       as enum ('kitap','kiyafet','ev','oyuncak','ekipman','kirtasiye');
create type item_condition as enum ('yeni-gibi','iyi','kullanilabilir');
create type mahalle        as enum ('Çınaraltı','Gülbahçe','Değirmen','Kuyubaşı','Yeniçeşme','Sarıkaya');
create type listing_status as enum ('yayinda','eslesti','teslim-planlandi','teslim-edildi','iptal','kaldirildi');
create type request_status as enum ('beklemede','secildi','iptal-edildi','geri-cekildi','kapandi');
create type match_status   as enum ('aktif','iptal','tamamlandi');

-- ---------- tablolar ----------
create table profiles (
  id         uuid primary key references auth.users on delete cascade,
  name       text not null check (char_length(name) between 2 and 24),
  mahalle    mahalle not null,
  role       text not null default 'user' check (role in ('user','admin')),
  is_demo    boolean not null default false,
  created_at timestamptz not null default now()
);

create table listings (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references profiles on delete cascade,
  title       text not null check (char_length(title) between 3 and 60),
  description text not null check (char_length(description) between 10 and 500),
  category    category not null,
  condition   item_condition not null,
  mahalle     mahalle not null,
  photo_path  text,                         -- Supabase Storage: listing-photos/<owner_id>/<file>
  status      listing_status not null default 'yayinda',
  is_demo     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index on listings (status, mahalle, category);

create table requests (
  id           uuid primary key default gen_random_uuid(),
  listing_id   uuid not null references listings on delete cascade,
  requester_id uuid not null references profiles on delete cascade,
  note         text not null check (char_length(note) between 10 and 280),
  status       request_status not null default 'beklemede',
  created_at   timestamptz not null default now()
);
-- Aynı kişinin aynı ilana birden fazla bekleyen talebi olamaz
create unique index one_pending_request on requests (listing_id, requester_id) where status = 'beklemede';

create table matches (
  id           uuid primary key default gen_random_uuid(),
  listing_id   uuid not null references listings on delete cascade,
  request_id   uuid not null references requests on delete cascade,
  donor_id     uuid not null references profiles,
  requester_id uuid not null references profiles,
  status       match_status not null default 'aktif',
  place        text,
  time         timestamptz,
  code_hash    text,          -- teslim kodu düz metin saklanmaz
  code_used_at timestamptz,
  created_at   timestamptz not null default now()
);
-- ÇİFTE EŞLEŞME ENGELİ: bir ilanın aynı anda yalnızca bir aktif eşleşmesi olabilir
create unique index one_active_match on matches (listing_id) where status = 'aktif';

create table status_events (
  id         bigint generated always as identity primary key,
  listing_id uuid not null references listings on delete cascade,
  from_status listing_status,
  to_status  listing_status not null,
  actor_id   uuid references profiles,
  note       text,
  at         timestamptz not null default now()
);

-- ---------- RLS ----------
alter table profiles      enable row level security;
alter table listings      enable row level security;
alter table requests      enable row level security;
alter table matches       enable row level security;
alter table status_events enable row level security;

create or replace function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

-- profiller: rumuz ve mahalle herkese görünür (e-posta auth.users'ta kalır)
create policy "profil okuma"   on profiles for select using (true);
create policy "profil olustur" on profiles for insert with check (id = auth.uid() and role = 'user');
create policy "profil guncelle" on profiles for update using (id = auth.uid()) with check (id = auth.uid() and role = 'user');

-- ilanlar: kaldırılanlar yalnızca sahibine ve yöneticiye görünür
create policy "ilan okuma" on listings for select using (status <> 'kaldirildi' or owner_id = auth.uid() or is_admin());
create policy "ilan olustur" on listings for insert with check (owner_id = auth.uid() and status = 'yayinda');
-- kullanıcı yalnızca kendi yayındaki ilanının içeriğini düzenleyebilir; durum alanı yalnızca fonksiyonlarla değişir
create policy "ilan duzenle" on listings for update using (owner_id = auth.uid() and status = 'yayinda') with check (owner_id = auth.uid() and status = 'yayinda');

-- talepler: talep sahibi ve ilan sahibi görür
create policy "talep okuma" on requests for select using (
  requester_id = auth.uid() or is_admin()
  or exists (select 1 from listings l where l.id = listing_id and l.owner_id = auth.uid()));
create policy "talep olustur" on requests for insert with check (
  requester_id = auth.uid() and status = 'beklemede'
  and exists (select 1 from listings l where l.id = listing_id and l.status = 'yayinda' and l.owner_id <> auth.uid()));

-- eşleşmeler: yalnızca iki taraf görür (teslim yeri gizliliği). Yazma yalnızca fonksiyonlarla.
create policy "eslesme okuma" on matches for select using (donor_id = auth.uid() or requester_id = auth.uid() or is_admin());

create policy "gecmis okuma" on status_events for select using (true);

-- ---------- yardımcı ----------
create or replace function _transition(p_listing uuid, p_to listing_status, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare v_from listing_status;
begin
  select status into v_from from listings where id = p_listing;
  update listings set status = p_to where id = p_listing;
  insert into status_events (listing_id, from_status, to_status, actor_id, note) values (p_listing, v_from, p_to, auth.uid(), p_note);
end $$;

-- ---------- kontrollü fonksiyonlar (RPC) ----------

-- Talep geri çek
create or replace function withdraw_request(p_request uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update requests set status = 'geri-cekildi'
   where id = p_request and requester_id = auth.uid() and status = 'beklemede';
  if not found then raise exception 'Yalnızca kendi bekleyen talebinizi geri çekebilirsiniz.' using errcode = '42501'; end if;
end $$;

-- Bağışçı talep sahibini seçer
create or replace function select_request(p_request uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare r requests; l listings; v_match uuid;
begin
  select * into r from requests where id = p_request;
  if not found then raise exception 'Talep bulunamadı.'; end if;
  select * into l from listings where id = r.listing_id for update;   -- satır kilidi: eşzamanlı seçimleri sıraya sokar
  if l.owner_id <> auth.uid() then raise exception 'Talep sahibini yalnızca ilan sahibi seçebilir.' using errcode = '42501'; end if;
  if l.status <> 'yayinda' then raise exception 'Bu ilan zaten bir talep sahibiyle eşleşmiş.'; end if;
  if r.status <> 'beklemede' then raise exception 'Bu talep artık seçilemez.'; end if;
  update requests set status = 'secildi' where id = r.id;
  insert into matches (listing_id, request_id, donor_id, requester_id)
       values (l.id, r.id, l.owner_id, r.requester_id) returning id into v_match;  -- one_active_match ikinci bir güvence
  perform _transition(l.id, 'eslesti', 'Talep sahibi seçildi');
  return v_match;
end $$;

-- Düz teslim kodu yalnızca talep sahibinin okuyabildiği ayrı tabloda tutulur;
-- matches tablosunda yalnızca bcrypt özeti (code_hash) saklanır.
create table delivery_codes (
  match_id     uuid primary key references matches on delete cascade,
  requester_id uuid not null references profiles,
  code         text not null
);
alter table delivery_codes enable row level security;
create policy "kod yalnizca talep sahibine" on delivery_codes for select using (requester_id = auth.uid());

-- Teslim planı + tek kullanımlık kod üretimi
create or replace function schedule_delivery(p_match uuid, p_place text, p_time timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare m matches; l listings; v_code text;
begin
  select * into m from matches where id = p_match for update;
  if not found or auth.uid() not in (m.donor_id, m.requester_id) then raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501'; end if;
  if m.status <> 'aktif' then raise exception 'Eşleşme aktif değil.'; end if;
  if char_length(trim(p_place)) < 3 then raise exception 'Teslim yerini yazın.'; end if;
  if p_time < now() - interval '1 minute' then raise exception 'Teslim zamanı geçmişte olamaz.'; end if;
  select * into l from listings where id = m.listing_id for update;
  if l.status not in ('eslesti','teslim-planlandi') then raise exception 'Teslim bu aşamada planlanamaz.'; end if;
  update matches set place = trim(p_place), time = p_time where id = m.id;
  if m.code_hash is null then
    v_code := lpad((('x' || encode(gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
    insert into delivery_codes values (m.id, m.requester_id, v_code);
    update matches set code_hash = crypt(v_code, gen_salt('bf')) where id = m.id;
  end if;
  if l.status = 'eslesti' then perform _transition(l.id, 'teslim-planlandi', 'Teslim yeri ve saati belirlendi'); end if;
end $$;

-- Teslim onayı: yalnızca bağışçı, kod yalnızca bir kez
create or replace function confirm_delivery(p_match uuid, p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare m matches; l listings;
begin
  select * into m from matches where id = p_match for update;
  if not found or m.donor_id <> auth.uid() then raise exception 'Teslim kodunu yalnızca bağışçı girebilir.' using errcode = '42501'; end if;
  if m.code_used_at is not null then raise exception 'Bu teslim kodu zaten kullanıldı.'; end if;
  if m.status <> 'aktif' then raise exception 'Eşleşme aktif değil.'; end if;
  select * into l from listings where id = m.listing_id for update;
  if l.status <> 'teslim-planlandi' then raise exception 'Önce teslim yeri ve saatini planlayın.'; end if;
  if m.code_hash is null or crypt(p_code, m.code_hash) <> m.code_hash then raise exception 'Teslim kodu hatalı.'; end if;
  update matches set code_used_at = now(), status = 'tamamlandi' where id = m.id;
  update requests set status = 'kapandi' where listing_id = l.id and status in ('beklemede','secildi');
  delete from delivery_codes where match_id = m.id;
  perform _transition(l.id, 'teslim-edildi', 'Teslim kodu doğrulandı');
end $$;

-- Eşleşme iptali: ilan yeniden yayına alınır
create or replace function cancel_match(p_match uuid, p_reason text default '') returns void
language plpgsql security definer set search_path = public as $$
declare m matches;
begin
  select * into m from matches where id = p_match for update;
  if not found or auth.uid() not in (m.donor_id, m.requester_id) then raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501'; end if;
  if m.status <> 'aktif' then raise exception 'Eşleşme aktif değil.'; end if;
  update matches set status = 'iptal' where id = m.id;
  update requests set status = 'iptal-edildi' where id = m.request_id;
  delete from delivery_codes where match_id = m.id;
  perform _transition(m.listing_id, 'yayinda', 'Eşleşme iptal edildi — ilan yeniden yayında' || coalesce(': ' || nullif(p_reason, ''), ''));
end $$;

-- İlan sahibinin iptali
create or replace function cancel_listing(p_listing uuid) returns void
language plpgsql security definer set search_path = public as $$
declare l listings;
begin
  select * into l from listings where id = p_listing for update;
  if l.owner_id <> auth.uid() then raise exception 'Yalnızca kendi ilanınızı iptal edebilirsiniz.' using errcode = '42501'; end if;
  if l.status in ('teslim-edildi','iptal','kaldirildi') then raise exception 'Bu ilan artık iptal edilemez.'; end if;
  update matches set status = 'iptal' where listing_id = l.id and status = 'aktif';
  update requests set status = 'kapandi' where listing_id = l.id and status in ('beklemede','secildi');
  perform _transition(l.id, 'iptal', 'İlan sahibi tarafından iptal edildi');
end $$;

-- Yönetici: uygunsuz ilanı kaldır
create or replace function admin_remove_listing(p_listing uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Bu işlem yalnızca yöneticilere açıktır.' using errcode = '42501'; end if;
  if char_length(trim(p_reason)) < 5 then raise exception 'Kaldırma gerekçesi yazın.'; end if;
  update matches set status = 'iptal' where listing_id = p_listing and status = 'aktif';
  update requests set status = 'kapandi' where listing_id = p_listing and status in ('beklemede','secildi');
  perform _transition(p_listing, 'kaldirildi', 'Yönetici: ' || trim(p_reason));
end $$;

-- Gösterge: yalnızca kodla tamamlanmış teslimler
create or replace view reused_by_category as
  select l.category, count(*) as reused, bool_or(l.is_demo) as includes_demo
    from listings l join matches m on m.listing_id = l.id
   where m.status = 'tamamlandi' and m.code_used_at is not null
   group by l.category;

-- ---------- Storage ----------
-- Supabase panelinden "listing-photos" adlı public bucket oluşturun, sonra:
-- create policy "kendi klasorune yukle" on storage.objects for insert
--   with check (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
