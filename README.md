# TemuNiaga — Aplikasi Dagang Koperasi Desa Merah Putih

TemuNiaga adalah aplikasi dagang untuk Koperasi Desa/Kelurahan Merah Putih yang menghubungkan petani langsung ke pembeli besar dengan harga adil dari data resmi. Tema 2: Optimalisasi Potensi Desa Melalui Koperasi. Dibangun untuk Hackathon Digital Cooperatives Expo 2026.

---

## Quick Start

### Prasyarat

- **Node.js** 20.x LTS (`node -v`)
- **PostgreSQL** 16.x (`psql --version`)
- **npm** 10.x (`npm -v`)

### Instalasi

```bash
# 1. Clone
git clone https://github.com/aniceswan/TemuNiaga.git
cd TemuNiaga

# 2. Setup environment
cp .env.example .env
# Edit .env: isi GEMINI_API_KEY (opsional, fitur AI tanpa ini menggunakan template response)

# 3. Install dependencies
npm install

# 4. Buat database
createdb temuniaga
# atau: psql -c "CREATE DATABASE temuniaga;"

# 5. Jalankan migrasi + seed data demo
npm run migrate
npm run seed

# 6. Start development server
npm run dev

# Server berjalan di http://localhost:3000
```

### Kredensial Demo

| Role | Phone | Password |
|---|---|---|
| Operator Kopdes | `6281234567890` | `demo123` |
| Petani 1 (Surya) | `6281234567001` | — (login via WA OTP) |
| PT Indofood (Buyer) | `6281234568001` | `demo123` |
| Perum Bulog (Buyer) | `6281234568002` | `demo123` |
| Admin | `6281234569001` | `demo123` |

### API Endpoints

Base URL: `http://localhost:3000/api/v1`

| Method | Endpoint | Role |
|---|---|---|
| POST | /auth/login | Public |
| POST | /auth/register | Public |
| GET | /auth/me | All |
| POST | /stok/report | Farmer, Operator |
| GET | /stok | Operator, Farmer |
| PUT | /stok/:id/grade | Operator |
| PUT | /stok/:id/pay | Operator |
| POST | /rfq | Buyer |
| GET | /rfq | Buyer, Operator |
| GET | /rfq/:id/matches | Buyer, Operator |
| POST | /po | Operator, Admin |
| GET | /po/:id | Operator, Buyer |
| PUT | /po/:id/confirm | Buyer |
| PUT | /po/:id/ship | Operator |
| PUT | /po/:id/deliver | Buyer |
| PUT | /po/:id/dispute | Buyer |
| PUT | /po/:id/cancel | Buyer, Operator |
| GET | /dashboard/operator | Operator |
| GET | /dashboard/buyer | Buyer |
| GET | /dashboard/farmer | Farmer |
| GET | /kopdes | All |

---

## Arsitektur

- **Backend:** Node.js 20 + Express + TypeScript
- **Database:** PostgreSQL 16 (15 tabel, lihat `migrations/`)
- **Auth:** JWT (24 jam expiry) + bcrypt (10 rounds)
- **WhatsApp bot:** Baileys (unofficial API, pairing QR)
- **AI:** Gemini API (opsional — template response tanpa API key)
- **Frontend:** React 18 + Vite + Tailwind (deploy terpisah ke Vercel)

### Struktur Proyek

```
src/
├── config/          # env, database, knex
├── middleware/       # auth, errorHandler
├── modules/          # auth, stok, rfq, po, dispute, payment, shu, price, dashboard, whatsapp, voice, ai, notification, cashflow, admin
├── lib/              # errors, constants, logger
├── jobs/             # cron jobs (SHU calc, price refresh)
├── routes/           # Express route registration
└── index.ts          # Entry point
migrations/           # Knex migrations
seeds/                # Demo data seed
specs/                # Technical specifications
assets/               # SVG diagrams
```

---

## Dokumentasi Lengkap

- `specs/01_DATABASE_SCHEMA.md` — Skema database lengkap (14 tabel + audit_log)
- `specs/02_API_SPECIFICATION.md` — 35+ endpoint dengan request/response
- `specs/03_STATE_MACHINES.md` — 7 state machine dengan validasi transisi
- `specs/04_MODULE_BREAKDOWN.md` — Struktur modul + dependency injection
- `specs/05_DATA_FLOW.md` — 6 data flow end-to-end
- `specs/12_MVP_CUTS.md` — Apa yang di MVP vs Roadmap
- `specs/15_DEEP_LOGIC_HARDENING.md` — Deep logic response + tamper-proof mechanisms
- `ENHANCED_ALUR.md` — Blueprint state machine transaksi B2B
- `DISCLOSURE.md` — Deklarasi penggunaan AI (TOR J)
- `ROI_ANALYSIS.md` — Analisis ekonomi + SROI + proyeksi skala

---

## Demo Flow (untuk juri)

1. Login sebagai operator (`6281234567890` / `demo123`)
2. Lihat antrean stok — ada 3 stok kopi siap matching
3. Login sebagai buyer PT Indofood (`6281234568001` / `demo123`)
4. Lihat RFQ-001 open (5.000 kg kopi grade A, Rp9.000/kg)
5. Klik "Cek Kecocokan" — sistem menampilkan 3 Kopdes dengan stok match
6. Generate PO draft → Buyer konfirmasi → Kopdes kirim → Buyer terima → PO completed

---

## Lisensi & AI Disclosure

Lihat `DISCLOSURE.md` untuk deklarasi penggunaan AI sesuai TOR. TemuNiaga menggunakan AI (Gemini) sebagai alat bantu teknis, bukan untuk ideasi.

*TemuNiaga — Tema 2: Optimalisasi Potensi Desa Melalui Koperasi — Hackathon DCE 2026*
