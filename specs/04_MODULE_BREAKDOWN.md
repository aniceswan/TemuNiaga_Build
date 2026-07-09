# 04 — Module Breakdown

> **Tech stack:** Node.js 20+, Express.js, PostgreSQL 16+, Redis 7+, Baileys (WhatsApp Web), OpenAI/Claude API (RAG).
> **Folder structure:** Monorepo dengan service modular. MVP: semua dalam 1 repo.

## Struktur Proyek

```
TemuNiaga/
├── src/
│   ├── config/           # env vars, DB connection, Redis connection
│   │   ├── database.ts
│   │   ├── redis.ts
│   │   └── env.ts
│   ├── middleware/        # Express middlewares
│   │   ├── auth.ts           # JWT validation + role check
│   │   ├── validate.ts       # Request body validation (Zod)
│   │   └── rateLimit.ts      # Rate limiting
│   ├── modules/           # Business logic modules
│   │   ├── auth/             # Login, JWT, WA OTP
│   │   ├── users/            # CRUD users, farmer/operator/buyer
│   │   ├── kopdes/           # CRUD kopdes
│   │   ├── stok/             # Stok procurement (lapor, grading, bayar)
│   │   ├── rfq/              # RFQ management
│   │   ├── po/               # PO state machine + matching
│   │   ├── dispute/          # Dispute handling
│   │   ├── payment/          # Payment tracking
│   │   ├── shu/              # SHU calculation
│   │   ├── price/            # Price cache + BPS/Bapanas fetcher
│   │   ├── whatsapp/         # Baileys bot + message handler
│   │   ├── voice/            # Voice bot (STT → RAG → TTS)
│   │   ├── ai/               # RAG engine + intent classifier
│   │   └── dashboard/        # Dashboard aggregations
│   ├── lib/              # Shared utilities
│   │   ├── db.ts             # Knex/Prisma query builder
│   │   ├── errors.ts         # Custom error classes
│   │   ├── logger.ts         # Winston logger
│   │   └── constants.ts      # Enums, magic numbers
│   ├── jobs/             # Background/cron jobs
│   │   ├── priceRefresh.ts   # Fetch BPS/Bapanas daily
│   │   ├── shuCalculate.ts   # Monthly SHU calculation
│   │   └── staleCleanup.ts   # Clean old/stale data
│   ├── routes/           # Express route registration
│   │   └── index.ts
│   └── index.ts          # App entry point
├── migrations/           # Knex migrations
├── seeds/                # Seed data (MVP demo)
├── assets/               # SVG diagrams (concept)
├── docs/                 # ROI & analysis docs
├── specs/                # Technical specs (file ini)
├── .env.example
├── package.json
├── tsconfig.json
└── README.md
```

## Deskripsi Module

### `auth`
- Login via password (operator, buyer, admin)
- Login via WA OTP (farmer)
- JWT token generation (expire 24h)
- Password hashing (bcrypt)

### `users`
- CRUD semua user
- Registrasi farmer (via WA bot atau web)
- Registrasi buyer (dengan dokumen NPWP/SIUP)
- Verifikasi user oleh admin
- Edit profil, suspend

### `stok`
- **Menerima laporan pasokan** dari farmer (WA bot/web form)
- **Operator grading**: update grade, actual_kg, unit_price setelah pemeriksaan fisik
- **Pembayaran ke petani**: mencatat payment type `farmer_payout` atau `farmer_talangan`
- **Pooling stok**: agregasi stok per komoditas+grade untuk matching
- **Alokasi stok ke PO**: saat PO dibuat, stok di-mark `allocated`

### `rfq`
- Buyer posting RFQ (komoditas, grade, MOQ, harga, deadline, delivery)
- List/filter RFQ (open, matched, closed)
- Cancel RFQ

### `po`
- **Algoritma A matching**: cocokkan stok agregat dengan RFQ terbuka
- **Generate PO draft**: dari hasil matching
- **State machine**: validasi setiap transisi (lihat spec 03)
- **PO items**: relasi many-to-many stok ke PO
- **Logistik**: catat logistics_option + logistics_detail

### `dispute`
- Buka dispute saat buyer tolak barang
- Negosiasi harga baru
- Resolusi (price_adjusted / returned / arbitrated)
- Update PO final_price setelah resolusi

### `payment`
- Mencatat semua pembayaran (ke petani, dari buyer, fee TemuNiaga)
- Status tracking: pending → completed/failed
- Tidak memproses transfer bank langsung (untuk MVP: simulasi)

### `shu`
- Kalkulasi SHU per periode (bulanan/tahunan)
- Rumus: total margin Kopdes - bunga - opex = surplus. SHU = surplus × 85%
- Distribusi pro-rata berdasarkan total_transaksi per petani
- Generate laporan SHU per petani

### `price`
- **Price cache**: simpan harga BPS/Bapanas di Redis + PostgreSQL
- **Fetch scheduler**: cron job harian fetch BPS API + scrape Bapanas
- **Fallback logic**: jika harga produsen tidak tersedia → formula "harga grosir - biaya"
- **Anti-stale**: selalu tampilkan `data_date` sebagai penanda kebasian

### `whatsapp`
- **Baileys initialization**: pairing QR, auto-reconnect
- **Message handler**: incoming text → intent classifier → RAG → outgoing reply
- **Button templates**: quick-reply menu (Lapor Pasokan, Cek Harga, Status Bayar)
- **Session persistence**: simpan session_data di DB untuk survive restart

### `voice`
- **STT**: Whisper API (atau Vosk offline) → transkripsi audio
- **Intent classification**: sama dengan WA module
- **RAG**: query price_cache & stok & payments → konteks
- **LLM**: format jawaban natural
- **TTS**: ElevenLabs / Google TTS → audio file → kirim via WA voice note

### `ai` (shared service)
- **Intent classifier**: klasifikasi pesan user → 'cek_harga', 'lapor_pasokan', 'status_bayar', 'shu', 'unknown'
- **RAG engine**: retrieve data dari price_cache, stok, payments, shu → konteks untuk LLM
- **Scope guard**: jika intent di luar scope → balas "Maaf, saya hanya bisa menjawab tentang harga, status setoran, dan pembayaran. Hubungi operator Kopdes untuk bantuan lebih lanjut."
- **Anti-halusinasi**: setiap jawaban LLM harus menyertakan reference ke data source. Validasi: jika angka di jawaban ≠ angka di DB → reject & retry.

### `dashboard`
- **Operator**: stok summary, pending count, active POs, kas talangan, SHU
- **Buyer**: active RFQs, pending POs, recent orders, spending
- **Farmer**: total terjual, total pendapatan, pending payment, SHU, recent transactions

## Dependency Injection Pattern

```typescript
// Setiap module export class/function yang terima dependencies via constructor/parameter
class StokService {
  constructor(
    private db: Knex,
    private paymentService: PaymentService,
    private notifService: NotificationService
  ) {}
  
  async grade(operatorId: string, stokId: string, data: GradeInput): Promise<Stok> {
    // validasi → update DB → kirim notif WA ke farmer
  }
}
```

## Background Jobs (BullMQ)

| Job | Schedule | Deskripsi |
|---|---|---|
| `priceRefresh` | Cron: setiap jam 6 pagi | Fetch BPS/Bapanas → update price_cache |
| `shuCalculate` | Cron: setiap awal bulan | Kalkulasi SHU periode sebelumnya |
| `staleRfqCleanup` | Cron: setiap hari | Close RFQ yang deadline sudah lewat tanpa match |
| `sessionHealthCheck` | Cron: setiap 5 menit | Cek status WA session → reconnect jika putus |

## Module Dependencies

```
whatsapp ──→ ai ──→ price, stok, payment, shu
voice ────→ ai ──→ price, stok, payment, shu
po ──────→ stok, rfq, dispute, payment
stok ────→ payment
dispute ─→ po, payment
shu ─────→ stok, payment
dashboard → stok, po, shu, payment
price ───→ (external: BPS API, Bapanas scrape)
```

---

*Setiap module independen. Interface antar module via dependency injection. MVP tidak menggunakan microservices — semua dalam satu Express app.*
