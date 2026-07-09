# 01 — Skema Database TemuNiaga

> **Target:** PostgreSQL 16+. Multi-tenant per Kopdes. Semua timestamp pakai ISO 8601 UTC.
> **Konvensi:** snake_case, primary key = `uuid` (UUID v4), foreign key = `{table}_id`.

---

## Tabel: `users`

Semua pengguna sistem: petani, operator Kopdes, pembeli, admin.

```sql
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone           VARCHAR(20) NOT NULL UNIQUE,       -- nomor WA, format: 6281234567890
    name            VARCHAR(200) NOT NULL,
    nik             VARCHAR(16) UNIQUE,                -- optional untuk buyer
    role            VARCHAR(20) NOT NULL,              -- 'farmer' | 'operator' | 'buyer' | 'admin'
    kopdes_id       UUID REFERENCES kopdes(id),        -- null untuk buyer/admin
    password_hash   VARCHAR(255),
    verification_status VARCHAR(20) DEFAULT 'pending',  -- pending | verified | suspended
    whatsapp_verified BOOLEAN DEFAULT false,
    operator_reputation_score DECIMAL(3,2) DEFAULT 1.00,
    payment_type    VARCHAR(10) DEFAULT 'standard',
    offline_since   TIMESTAMPTZ,                        -- null = online
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_kopdes ON users(kopdes_id);
```

## Tabel: `kopdes`

Setiap Koperasi Desa.

```sql
CREATE TABLE kopdes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(300) NOT NULL,
    village         VARCHAR(200) NOT NULL,
    district        VARCHAR(200),
    province        VARCHAR(200) NOT NULL,
    lat             DECIMAL(10,7),
    lng             DECIMAL(10,7),
    registered_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    status          VARCHAR(20) NOT NULL DEFAULT 'active',  -- active | suspended
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

## Tabel: `komoditas`

Komoditas yang diperdagangkan.

```sql
CREATE TABLE komoditas (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(200) NOT NULL UNIQUE,       -- 'Kopi Ceri Arabica', 'Tembakau Rajangan', dll
    category        VARCHAR(50) NOT NULL,               -- 'pertanian' | 'perkebunan' | 'umkm'
    unit            VARCHAR(20) NOT NULL DEFAULT 'kg',  -- kg | ton | liter | pcs
    price_source    VARCHAR(10) NOT NULL DEFAULT 'bps', -- bps | bapanas | fallback
    perishable_hours INTEGER DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

## Tabel: `grades`

Standar mutu per komoditas.

```sql
CREATE TABLE grades (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    komoditas_id    UUID NOT NULL REFERENCES komoditas(id),
    code            VARCHAR(5) NOT NULL,                -- 'A', 'B', 'C'
    description     TEXT,
    price_multiplier DECIMAL(3,2) NOT NULL DEFAULT 1.00, -- relatif terhadap harga dasar
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(komoditas_id, code)
);
```

## Tabel: `stok`

Stok di gudang Kopdes.

```sql
CREATE TABLE stok (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kopdes_id       UUID NOT NULL REFERENCES kopdes(id),
    farmer_id       UUID NOT NULL REFERENCES users(id),
    komoditas_id    UUID NOT NULL REFERENCES komoditas(id),
    grade           VARCHAR(5) NOT NULL,                -- 'A', 'B', 'C' (dari grading manual)
    quantity_kg     DECIMAL(12,2) NOT NULL,
    unit_price_buy  DECIMAL(12,2) NOT NULL,             -- harga beli dari petani (Rp/kg)
    unit_price_ref  DECIMAL(12,2),                       -- harga acuan BPS/Bapanas saat grading
    status          VARCHAR(20) NOT NULL DEFAULT 'reported',
    -- reported → graded → paid → in_warehouse → allocated → shipped_out
    estimated_kg    DECIMAL(12,2),
    grade_estimate  VARCHAR(5),
    reported_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    graded_at       TIMESTAMPTZ,
    paid_at         TIMESTAMPTZ,
    notes           TEXT,
    grade_photo_url VARCHAR(500),
    max_hold_days   INTEGER DEFAULT 14,
    hold_expires_at TIMESTAMPTZ,                                -- catatan operator saat grading
    photo_url       VARCHAR(500),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enumerasi status stok:
-- 'reported'    : petani lapor via WA/web, belum setor fisik
-- 'received'    : petani sudah setor fisik ke gudang, grading pending
-- 'graded'      : sudah di-grading manual, harga ditentukan
-- 'paid'        : petani sudah dibayar (talangan/penuh)
-- 'in_warehouse': stok fisik di gudang Kopdes, siap dijual
-- 'allocated'   : sudah dicocokkan dan dialokasikan ke PO tertentu
-- 'shipped_out' : sudah dikirim ke buyer
-- 'expired'      : hold time habis, kualitas turun, auto-reassign

CREATE INDEX idx_stok_kopdes ON stok(kopdes_id);
CREATE INDEX idx_stok_status ON stok(status);
CREATE INDEX idx_stok_komoditas ON stok(komoditas_id);
CREATE INDEX idx_stok_grade ON stok(grade);
```

## Tabel: `rfq` (Request for Quotation)

Permintaan dari buyer.

```sql
CREATE TABLE rfq (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    buyer_id        UUID NOT NULL REFERENCES users(id),
    komoditas_id    UUID NOT NULL REFERENCES komoditas(id),
    grade_min       VARCHAR(5) NOT NULL DEFAULT 'B',    -- minimal grade yang diminta
    moq_kg          DECIMAL(12,2) NOT NULL,              -- minimum order quantity (kg)
    unit_price_offer DECIMAL(12,2) NOT NULL,             -- harga tawaran buyer (Rp/kg)
    deadline        DATE NOT NULL,                       -- tenggat pengiriman
    delivery_point  VARCHAR(300) NOT NULL,               -- alamat/titik kirim
    radius_km       INTEGER DEFAULT 100,                 -- radius logistik dari Kopdes
    status          VARCHAR(20) NOT NULL DEFAULT 'open',
    -- open → matched → closed → cancelled
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    closed_at       TIMESTAMPTZ
);

CREATE INDEX idx_rfq_status ON rfq(status);
CREATE INDEX idx_rfq_buyer ON rfq(buyer_id);
CREATE INDEX idx_rfq_komoditas ON rfq(komoditas_id);
```

## Tabel: `po` (Purchase Order)

Transaksi antara Kopdes dan buyer.

```sql
CREATE TABLE po (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rfq_id          UUID REFERENCES rfq(id),             -- RFQ yang memicu PO ini
    buyer_id        UUID NOT NULL REFERENCES users(id),
    kopdes_id       UUID NOT NULL REFERENCES kopdes(id),
    komoditas_id    UUID NOT NULL REFERENCES komoditas(id),
    grade           VARCHAR(5) NOT NULL,
    quantity_kg     DECIMAL(12,2) NOT NULL,
    unit_price      DECIMAL(12,2) NOT NULL,              -- harga final per kg
    total_price     DECIMAL(15,2) NOT NULL,              -- quantity × unit_price
    tolerance      VARCHAR(100),                         -- 'min 80% grade A, sisanya grade B, potongan 10%'
    
    -- State machine PO
    status          VARCHAR(20) NOT NULL DEFAULT 'draft',
    -- draft → confirmed → in_preparation → shipped → delivered → completed
    --                                                          → disputed
    
    -- Logistics
    logistics_option VARCHAR(20),                         -- 'kopdes_deliver' | 'buyer_pickup' | 'courier'
    logistics_detail TEXT,                                -- 'driver: Ahmad, tgl: 2026-07-15' atau 'resi: JNE-123'
    
    -- Timestamps per state
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    confirmed_at    TIMESTAMPTZ,
    prepared_at     TIMESTAMPTZ,
    shipped_at      TIMESTAMPTZ,
    delivered_at    TIMESTAMPTZ,
    completed_at    TIMESTAMPTZ,
    
    -- Dispute
    dispute_reason  TEXT,
    dispute_at      TIMESTAMPTZ,
    invoice_due_date DATE,
    buyer_type      VARCHAR(10) DEFAULT 'standard',
    demurrage_cost  DECIMAL(15,2),
    logistics_cost  DECIMAL(15,2),
    is_pooling      BOOLEAN DEFAULT false
);

CREATE INDEX idx_po_status ON po(status);
CREATE INDEX idx_po_buyer ON po(buyer_id);
CREATE INDEX idx_po_kopdes ON po(kopdes_id);
```

## Tabel: `po_items`

Relasi many-to-many: lot stok mana yang masuk ke PO.

```sql
CREATE TABLE po_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_id           UUID NOT NULL REFERENCES po(id) ON DELETE CASCADE,
    stok_id         UUID NOT NULL REFERENCES stok(id),
    quantity_kg     DECIMAL(12,2) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_po_items_po ON po_items(po_id);
```

## Tabel: `disputes`

Sengketa kualitas antara buyer dan Kopdes.

```sql
CREATE TABLE disputes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_id           UUID NOT NULL REFERENCES po(id),
    opened_by       UUID NOT NULL REFERENCES users(id),   -- siapa yang buka dispute (biasanya buyer)
    reason          TEXT NOT NULL,
    evidence_photo  VARCHAR(500),                         -- URL foto buyer
    suggested_price DECIMAL(12,2),                        -- harga baru yang diusulkan buyer
    status          VARCHAR(20) NOT NULL DEFAULT 'opened',
    -- opened → negotiating → resolved
    resolution      VARCHAR(20),                           -- 'price_adjusted' | 'returned' | 'arbitrated'
    resolved_by     UUID REFERENCES users(id),            -- siapa yang resolve (buyer/kopdes/admin)
    resolved_at     TIMESTAMPTZ,
    final_price     DECIMAL(12,2),                        -- harga final setelah resolusi
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_disputes_po ON disputes(po_id);
```

## Tabel: `payments`

Semua pembayaran: ke petani (talangan/penuh), dari buyer (escrow), fee TemuNiaga.

```sql
CREATE TABLE payments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type            VARCHAR(30) NOT NULL,
    -- 'farmer_payout' | 'farmer_talangan' | 'buyer_deposit' | 'buyer_escrow_release' | 'temuniaga_fee' | 'kopdes_margin'
    from_user_id    UUID REFERENCES users(id),
    to_user_id      UUID REFERENCES users(id),
    kopdes_id       UUID REFERENCES kopdes(id),
    po_id           UUID REFERENCES po(id),
    stok_id         UUID REFERENCES stok(id),
    amount          DECIMAL(15,2) NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'pending',
    -- pending → completed → failed
    payment_method  VARCHAR(30),                          -- 'wa_notif' | 'bank_transfer' | 'cash' | 'escrow'
    reference_id    VARCHAR(100),                         -- nomor referensi eksternal
    completed_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_po ON payments(po_id);

-- Unique constraint: mencegah double-payment untuk stok yang sama
CREATE UNIQUE INDEX idx_payments_stok_unique ON payments(stok_id) WHERE type IN ('farmer_payout', 'farmer_talangan');

CREATE INDEX idx_stok_farmer_status ON stok(farmer_id, status);
CREATE INDEX idx_disputes_status ON disputes(status);
CREATE INDEX idx_payments_user ON payments(to_user_id, type, status);
```

## Tabel: `shu` (Sisa Hasil Usaha)

Perhitungan SHU per petani per periode.

```sql
CREATE TABLE shu (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kopdes_id       UUID NOT NULL REFERENCES kopdes(id),
    farmer_id       UUID NOT NULL REFERENCES users(id),
    periode_start   DATE NOT NULL,
    periode_end     DATE NOT NULL,
    total_transaksi DECIMAL(15,2) NOT NULL DEFAULT 0,    -- total nilai transaksi petani di periode ini
    total_shu       DECIMAL(15,2) NOT NULL DEFAULT 0,    -- SHU yang diterima petani
    status          VARCHAR(20) NOT NULL DEFAULT 'calculated',
    -- calculated → distributed
    distributed_at  TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_shu_kopdes ON shu(kopdes_id);
CREATE INDEX idx_shu_farmer ON shu(farmer_id);
```

## Tabel: `price_cache`

Cache harga acuan dari BPS/Bapanas. Refresh harian.

```sql
CREATE TABLE price_cache (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    komoditas_id    UUID NOT NULL REFERENCES komoditas(id),
    region          VARCHAR(200) NOT NULL,               -- 'Jawa Timur', 'Sumatera Barat', dll
    source          VARCHAR(10) NOT NULL,                -- 'bps' | 'bapanas' | 'pihps' | 'fallback'
    price_per_unit  DECIMAL(12,2) NOT NULL,
    price_range_low DECIMAL(12,2),
    price_range_high DECIMAL(12,2),
    is_estimate     BOOLEAN DEFAULT false,               -- true jika harga fallback (estimasi)
    data_date       DATE NOT NULL,                       -- tanggal data asli (penanda kebasian)
    fetched_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    
    UNIQUE(komoditas_id, region, source, data_date)
);

CREATE INDEX idx_price_cache_komoditas ON price_cache(komoditas_id);
CREATE INDEX idx_price_cache_date ON price_cache(data_date DESC);
```

## Tabel: `whatsapp_sessions`

Session WhatsApp Baileys per Kopdes.

```sql
CREATE TABLE whatsapp_sessions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kopdes_id       UUID NOT NULL REFERENCES kopdes(id) UNIQUE,
    session_data    JSONB,                               -- credentials Baileys
    phone_number    VARCHAR(20) NOT NULL,                -- nomor WA bot Kopdes
    status          VARCHAR(20) NOT NULL DEFAULT 'disconnected',
    -- disconnected → connecting → connected → disconnected
    last_qr         TEXT,                                -- QR code terakhir untuk pairing
    qr_expires_at   TIMESTAMPTZ,
    connected_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

## Tabel: `chat_logs`

Log percakapan WhatsApp (untuk AI training + audit).

```sql
CREATE TABLE chat_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID REFERENCES users(id),
    kopdes_id       UUID REFERENCES kopdes(id),
    direction       VARCHAR(10) NOT NULL,               -- 'incoming' | 'outgoing'
    message_type    VARCHAR(20) NOT NULL,                -- 'text' | 'voice' | 'button_response' | 'audio'
    content         TEXT,
    intent          VARCHAR(50),                         -- hasil klasifikasi intent oleh AI
    confidence      DECIMAL(3,2),                        -- confidence score intent (0.00-1.00)
    resolved        BOOLEAN DEFAULT false,               -- apakah dijawab oleh AI (true) atau eskalasi (false)
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_chat_logs_user ON chat_logs(user_id);
CREATE INDEX idx_chat_logs_created ON chat_logs(created_at DESC);
```

---

## Relasi Diagram (konseptual)

```
users ──< stok ──< po_items >── po ──< disputes
  │         │                    │
  │         └── payments         ├── rfq
  │                              │
kopdes ────<─────────────────────┤
  │                              │
  ├── whatsapp_sessions          ├── payments
  └── shu                        │
                                 │
komoditas ──< stok               │
  │         rfq                  │
  └── grades                     │
                                 │
price_cache ── komoditas         │
                                 │
chat_logs ── users               │
          ── kopdes              │
```


## Tabel: `audit_log` (Immutable — append only, no delete/update)

```sql
CREATE TABLE audit_log (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    table_name      VARCHAR(50) NOT NULL,
    record_id       UUID NOT NULL,
    action          VARCHAR(20) NOT NULL CHECK (action IN ('INSERT','UPDATE','DELETE')),
    old_values      JSONB,
    new_values      JSONB,
    changed_by      UUID NOT NULL REFERENCES users(id),
    changed_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_log_table ON audit_log(table_name, record_id);
CREATE INDEX idx_audit_log_time ON audit_log(changed_at DESC);
```

> **Aturan:** Audit log bersifat append-only. Tidak ada UPDATE/DELETE pada tabel ini. Setiap perubahan pada tabel sensitif (stok, po, payments, disputes) wajib mencatat ke audit_log.


## Index Strategy

| Tabel | Index | Alasan |
|---|---|---|
| users | phone | Login WA lookup |
| users | role | Filter operator/buyer |
| stok | status | Query stok siap jual |
| stok | kopdes+komoditas+grade | Algoritma A matching |
| rfq | status | List RFQ aktif |
| po | status | Dashboard filter |
| price_cache | (komoditas, region, data_date) | Cek harga terbaru |
| chat_logs | created_at DESC | Riwayat percakapan |

## Enumerasi Lengkap

```sql
-- user.role ∈ {'farmer', 'operator', 'buyer', 'admin'}
-- stok.status ∈ {'reported', 'received', 'graded', 'paid', 'in_warehouse', 'allocated', 'shipped_out', 'expired'}
-- rfq.status ∈ {'open', 'matched', 'closed', 'cancelled'}
-- po.status ∈ {'draft', 'confirmed', 'cancelled', 'in_preparation', 'shipped', 'delivered', 'completed', 'disputed'}
-- disputes.status ∈ {'opened', 'negotiating', 'resolved'}
-- disputes.resolution ∈ {'price_adjusted', 'returned', 'arbitrated'}
-- payments.type ∈ {'farmer_payout', 'farmer_talangan', 'buyer_deposit', 'buyer_escrow_release', 'temuniaga_fee', 'kopdes_margin'}
-- payments.status ∈ {'pending', 'completed', 'failed'}
-- shu.status ∈ {'calculated', 'distributed'}
-- price_cache.source ∈ {'bps', 'bapanas', 'pihps', 'fallback'}
-- whatsapp_sessions.status ∈ {'disconnected', 'connecting', 'connected'}
-- chat_logs.direction ∈ {'incoming', 'outgoing'}
-- chat_logs.message_type ∈ {'text', 'voice', 'button_response'}
```

---

*File ini adalah single source of truth untuk skema database. Setiap perubahan struktur harus diupdate di sini.*
