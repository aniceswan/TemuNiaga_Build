# 02 — API Specification TemuNiaga

> **Base URL:** `http://localhost:3000/api/v1`
> **Content-Type:** `application/json` (kecuali upload: `multipart/form-data`)
> **Auth:** Bearer token (JWT) di header `Authorization: Bearer <token>`
> **Rate limit:** 60 req/menit per IP (MVP). Production: Redis-based.

---

## Missing Endpoints (added after audit)

### POST /users/register
Registrasi farmer/buyer baru.
```json
// Request
{ "phone": "6281234567890", "name": "Surya Darma", "role": "farmer", "kopdes_id": "uuid" }
// Response 201
{ "user_id": "uuid", "status": "pending" }
```

### GET /kopdes
List semua Kopdes.
```json
// Response 200
{ "data": [{ "id": "uuid", "name": "Kopdes Solok Raya", "province": "Sumatera Barat" }] }
```

### GET /kopdes/:id
Detail Kopdes.
```json
// Response 200
{ "id": "uuid", "name": "Kopdes Solok Raya", "lat": -1.05, "lng": 100.85, "total_farmers": 100 }
```

### PUT /rfq/:id/cancel
Buyer membatalkan RFQ.
```json
// Response 200
{ "rfq_id": "uuid", "status": "cancelled" }
```

### PUT /po/:id/status  (admin only)
Admin intervensi untuk rollback state.
```json
// Request
{ "status": "draft" }
// Response 200
{ "po_id": "uuid", "status": "draft", "note": "Admin rollback" }
```

## Edge Case Handling (MVP)

Error codes untuk validasi input:

| HTTP Code | Meaning | Contoh |
|---|---|---|
| 400 | Bad Request | Input kosong/null, format salah |
| 401 | Unauthorized | Token JWT invalid/expired |
| 403 | Forbidden | Role tidak punya akses (buyer akses operator endpoint) |
| 404 | Not Found | Resource tidak ditemukan (UUID invalid) |
| 409 | Conflict | State transition invalid (PO status != 'draft' saat confirm) |
| 422 | Unprocessable | Validasi bisnis gagal (estimated_kg ≤ 0) |
| 429 | Too Many Requests | Rate limit exceeded |

## Middleware Validation MVP

1. **`requireAuth`**: setiap request harus ada JWT token
2. **`requireRole(role)`**: role-based access (farmer/operator/buyer/admin)
3. **`validateBody(schema)`**: Zod schema minimal per endpoint (required fields + types)
4. **`requireKopdesForFarmer`**: farmer hanya bisa akses stok di Kopdes-nya sendiri
5. **`requirePoOwnership`**: buyer/Kopdes hanya bisa akses PO miliknya

Cross-Kopdes access control: operator Kopdes A TIDAK bisa grading stok Kopdes B.

---

### GET /cashflow/projection
Proyeksi arus kas Kopdes 30 hari ke depan.
```json
// Response 200
{
  "cash_out": 680000000,
  "cash_in_expected": 1200000000,
  "cash_in_confirmed": 45000000,
  "ratio": 0.57,
  "alert": false,
  "pending_invoices": [
    { "buyer_name": "PT Indofood", "amount": 45000000, "due_date": "2026-08-15", "days_remaining": 30 }
  ],
  "anomalies": [
    { "type": "opex_tinggi", "value": 0.22, "threshold": 0.20 }
  ]
}
```

### POST /po/:id/partial-accept
Buyer menerima sebagian lot (tidak semua). Untuk komoditas perishable.
```json
// Request: { "accepted_kg": 3500, "rejected_kg": 1500, "reject_reason": "1500 kg kadar air >15%" }
// Response 200: { "po_id": "uuid", "status": "delivered", "partial": true }
```

---


### GET /ledger/:farmer_id
Riwayat transaksi lengkap petani (Pasak 3 enforcement).
```json
// Response 200
{ "transactions": [
  { "date": "2026-07-01", "komoditas": "Kopi Ceri", "kg": 200, "buy_price": 6900, "sell_price": 9000, "deductions": 460, "shu_share": 2392 }
]}
```

### POST /membership/exit
Petani keluar dari Kopdes (Pasak 2 enforcement).
```json
// Request: { "reason": "pindah desa" }
// Response 200: { "status": "exited", "settled_shu": 2392000, "final_payout": 2392000 }
```

---

## Authentication

### POST /auth/login
```json
// Request
{ "phone": "6281234567890", "password": "****" }

// Response 200
{ "token": "eyJhbGciOiJI...", "user": { "id": "uuid", "name": "...", "role": "operator" } }

// Response 401
{ "error": "Invalid credentials" }
```

### POST /auth/wa-otp  (untuk farmer login via WA)
```json
// Request: { "phone": "6281234567890" }
// Response 200: { "message": "OTP sent via WhatsApp" }
// Farmer verifikasi OTP via WA → backend validasi → return token
```

### GET /auth/me
```json
// Response 200
{ "user": { "id": "uuid", "name": "...", "role": "...", "kopdes_id": "uuid|null" } }
```

---

## Stok & Penerimaan (Procurement)

### POST /stok/report
Farmer melaporkan rencana pasokan via WA bot atau web form.
```json
// Request
{ 
  "komoditas_id": "uuid",
  "estimated_kg": 200.0,
  "grade_estimate": "A",
  "ready_date": "2026-07-15"
}
// Response 201
{ "stok_id": "uuid", "status": "reported" }
```

### PUT /stok/:id/grade
Operator Kopdes mengisi hasil grading manual di titik terima.
```json
// Request
{
  "grade": "A",
  "actual_kg": 195.5,
  "unit_price_buy": 6900.00,
  "unit_price_ref": 6900.00,
  "notes": "Kadar air 12%, bersih",
  "photo_url": "https://..."
}
// Response 200
{ "stok_id": "uuid", "status": "graded" }
```

### PUT /stok/:id/pay
Operator konfirmasi pembayaran ke petani.
```json
// Request
{
  "amount": 1348950.00,
  "payment_method": "cash",  // cash | bank_transfer
  "mode": "full"             // full | talangan
}
// Response 200
{ "stok_id": "uuid", "status": "paid", "payment_id": "uuid" }
```

### GET /stok
List stok di Kopdes. Filter by status, komoditas, grade.
```json
// Query: ?status=in_warehouse&komoditas_id=uuid&grade=A&page=1&limit=20
// Response 200
{
  "data": [{ "id": "uuid", "komoditas_name": "Kopi Ceri Arabica", "grade": "A", ... }],
  "pagination": { "page": 1, "limit": 20, "total": 156 }
}
```

### GET /stok/aggregate
Agregasi stok per komoditas+grade (untuk matching).
```json
// Response 200
[
  { "komoditas_id": "uuid", "komoditas_name": "Kopi Ceri Arabica", "grade": "A", "total_kg": 3200.0 },
  { "komoditas_id": "uuid", "komoditas_name": "Kopi Ceri Arabica", "grade": "B", "total_kg": 2100.0 }
]
```

---

## RFQ (Request for Quotation)

### POST /rfq
Buyer memasang RFQ.
```json
// Request
{
  "komoditas_id": "uuid",
  "grade_min": "A",
  "moq_kg": 5000,
  "unit_price_offer": 9000,
  "deadline": "2026-07-15",
  "delivery_point": "Jl. Raya Surabaya No. 10",
  "radius_km": 100
}
// Response 201
{ "rfq_id": "uuid", "status": "open" }
```

### GET /rfq
List RFQ. Filter by status, komoditas.
```json
// Query: ?status=open&komoditas_id=uuid
```

### GET /rfq/:id/matches
Lihat hasil matching untuk RFQ tertentu.
```json
// Response 200
{
  "rfq": { "id": "uuid", "moq_kg": 5000, ... },
  "matches": [
    {
      "kopdes_name": "Kopdes Solok Raya",
      "total_kg": 3200,
      "grade": "A",
      "match_percent": 64,
      "stok_items": [{ "stok_id": "uuid", "kg": 1500 }, ...]
    }
  ],
  "total_matched_kg": 5300,
  "can_fulfill": true
}
```

---

## PO (Purchase Order)

### POST /po
System generate PO dari hasil matching (dipanggil oleh Algoritma A atau manual).
```json
// Request
{
  "rfq_id": "uuid",
  "kopdes_id": "uuid",
  "komoditas_id": "uuid",
  "grade": "A",
  "quantity_kg": 5000,
  "unit_price": 9000,
  "total_price": 45000000,
  "tolerance": "min 80% grade A, sisanya grade B, potongan 10%",
  "stok_ids": ["uuid1", "uuid2"]
}
// Response 201
{ "po_id": "uuid", "status": "draft" }
```

### PUT /po/:id/confirm
Buyer mengkonfirmasi PO.
```json
// Response 200
{ "po_id": "uuid", "status": "confirmed", "confirmed_at": "..." }
```

### PUT /po/:id/prepare
Kopdes menandai sedang menyiapkan kiriman.
```json
// Response 200
{ "po_id": "uuid", "status": "in_preparation", "prepared_at": "..." }
```

### PUT /po/:id/ship
Kopdes mengirim barang.
```json
// Request
{
  "logistics_option": "kopdes_deliver",
  "logistics_detail": "driver: Ahmad Supriyanto, tgl kirim: 2026-07-15, estimasi sampai: 2026-07-16"
}
// Response 200
{ "po_id": "uuid", "status": "shipped", "shipped_at": "..." }
```

### PUT /po/:id/deliver
Buyer menerima barang (QC passed).
```json
// Response 200
{ "po_id": "uuid", "status": "delivered", "delivered_at": "..." }
```

### PUT /po/:id/complete
System auto setelah escrow release + QC OK.
```json
// Response 200
{ "po_id": "uuid", "status": "completed", "completed_at": "..." }
```

### PUT /po/:id/dispute
Buyer menolak barang (QC failed). Membuka dispute.
```json
// Request
{
  "reason": "Grade tidak sesuai. Yang diterima 60% grade A, 40% grade B. Kontrak minimal 80% grade A.",
  "evidence_photo": "https://...",
  "suggested_price": 7500
}
// Response 200
{ "po_id": "uuid", "status": "disputed", "dispute_id": "uuid" }
```

### GET /po/:id
Detail PO dengan semua items dan status history.
```json
// Response 200
{
  "po": { "id": "uuid", "status": "shipped", ... },
  "items": [{ "stok_id": "uuid", "kg": 3200, "farmer_name": "Surya" }, ...],
  "history": [
    { "status": "draft", "timestamp": "..." },
    { "status": "confirmed", "timestamp": "...", "actor": "buyer" },
    { "status": "shipped", "timestamp": "...", "actor": "kopdes" }
  ]
}
```

### GET /po
List PO. Filter by status, kopdes, buyer.
```json
// Query: ?status=confirmed&kopdes_id=uuid&page=1
```

---

## Dispute

### PUT /disputes/:id/negotiate
Kopdes merespons dispute dengan penyesuaian harga (Jalur 1).
```json
// Request
{
  "accepted": true,
  "final_price": 8000
}
// Response 200
{ "dispute_id": "uuid", "status": "resolved", "resolution": "price_adjusted" }
```

### GET /disputes/:id
Detail dispute.
```json
// Response 200
{ "id": "uuid", "reason": "...", "status": "negotiating", "suggested_price": 7500 }
```

---

## Pembayaran

### POST /payments
Mencatat pembayaran.
```json
// Request
{
  "type": "farmer_payout",
  "from_user_id": null,
  "to_user_id": "uuid",
  "kopdes_id": "uuid",
  "stok_id": "uuid",
  "amount": 1348950.00,
  "payment_method": "cash"
}
// Response 201
{ "payment_id": "uuid", "status": "pending" }
```

### PUT /payments/:id/complete
Tandai pembayaran selesai.
```json
// Response 200
{ "payment_id": "uuid", "status": "completed" }
```

### GET /payments
List payments. Filter by type, status, user.
```json
// Query: ?to_user_id=uuid&status=completed&page=1
```

---

## Harga Acuan

### GET /prices
Harga acuan terbaru untuk komoditas di region tertentu.
```json
// Query: ?komoditas_id=uuid&region=Sumatera%20Barat
// Response 200
{
  "komoditas": "Kopi Ceri Arabica",
  "region": "Sumatera Barat",
  "data_date": "2026-06-30",
  "price_per_unit": 6900.00,
  "price_range": { "low": 6500, "high": 7200 },
  "source": "bapanas",
  "is_estimate": false,
  "sources": [
    { "source": "bps", "price": 6800, "data_date": "2026-05-31", "note": "bulanan, provinsi" },
    { "source": "bapanas", "price": 6900, "data_date": "2026-06-30", "note": "harian, kab/kota" }
  ]
}
```

### POST /prices/refresh
Admin trigger refresh cache harga. (Background job via message queue)

---

## Dashboard

### GET /dashboard/operator
Dashboard operator Kopdes.
```json
// Response 200
{
  "stok_summary": { "total_kg": 860000, "total_value": 5800000000 },
  "pending_count": { "reported": 7, "graded_unpaid": 3, "in_warehouse": 12 },
  "active_pos": 5,
  "recent_transactions": [ ... ],
  "kas_talangan": 12000000,
  "shu_current_period": 449000000
}
```

### GET /dashboard/buyer
Dashboard buyer.
```json
// Response 200
{
  "active_rfqs": 3,
  "pending_pos": 2,
  "recent_orders": [ ... ],
  "total_spent_this_month": 45000000
}
```

### GET /dashboard/farmer
Dashboard petani (via WA bot atau web).
```json
// Response 200
{
  "name": "Surya",
  "total_stok_sold": 800,
  "total_earned": 5520000,
  "pending_payment": 0,
  "shu_this_period": 2392000,
  "recent_transactions": [
    { "date": "2026-07-01", "komoditas": "Kopi Ceri", "kg": 200, "price": 6900, "total": 1380000 }
  ]
}
```

---

## SHU (Sisa Hasil Usaha)

### GET /shu
List SHU untuk petani (atau semua petani jika operator/admin).
```json
// Query: ?periode_start=2026-01-01&periode_end=2026-06-30
// Response 200
{
  "periode": "2026-01-01 s/d 2026-06-30",
  "total_shu_kopdes": 449000000,
  "total_dibagikan": 420000000,
  "details": [
    { "farmer_name": "Surya", "total_transaksi": 5520000, "total_shu": 2392000 },
    ...
  ]
}
```

### POST /shu/calculate
Admin trigger kalkulasi SHU periode. (Background job)

---

## WhatsApp Bot

### POST /wa/webhook
Webhook incoming message dari Baileys.
```json
// Request
{
  "from": "6281234567890",
  "body": "Berapa harga kopi hari ini?",
  "type": "text",
  "timestamp": "..."
}
// Response 200 — diproses oleh AI intent classifier → RAG → balas via Baileys
```

### POST /wa/send
Kirim pesan WhatsApp (dipanggil internal oleh services).
```json
// Request
{
  "to": "6281234567890",
  "message": "Harga kopi ceri grade A di Solok hari ini Rp6.900/kg. Sumber: BPS, 30 Jun 2026.",
  "type": "text"
}
```

### GET /wa/qr
Generate QR code untuk pairing Baileys.
```json
// Response 200
{ "qr": "data:image/png;base64,...", "expires_at": "..." }
```

### GET /wa/status
Status koneksi WA bot.
```json
// Response 200
{ "status": "connected", "phone": "6281234567890", "connected_at": "..." }
```

---

## Voice Bot

### POST /voice/transcribe
STT: speech-to-text dari voice note.
```json
// Request (multipart/form-data)
// audio_file: binary audio (ogg/mp3)
// Response 200
{ "text": "Berapa harga kopi saya hari ini?", "confidence": 0.92 }
```

### POST /voice/ask
End-to-end voice Q&A: STT → Intent → RAG → LLM → TTS.
```json
// Request (multipart/form-data)
// audio_file: binary audio
// user_id diambil dari JWT token
// Response 200
{ "answer_text": "Harga kopi ceri grade A di Solok Rp6.900/kg.", "answer_audio_url": "https://...", "sources": ["bps: 2026-05-31"] }
```

---

## Admin

### GET /admin/users
List semua users. (Admin only)
```json
// Query: ?role=farmer&kopdes_id=uuid&page=1
```

### PUT /admin/users/:id/verify
Verifikasi user (buyer onboarding).
```json
// Request: { "status": "verified" }
// Response 200
```

### POST /admin/prices/refresh
Manual trigger refresh cache harga dari BPS/Bapanas.

### GET /admin/metrics
System metrics untuk monitoring.
```json
// Response 200
{
  "total_users": 1200,
  "total_kopdes": 10,
  "total_pos": 45,
  "total_revenue_temuniaga": 940000,
  "uptime_hours": 720
}
```

---

## Error Response Format

Semua error mengikuti format:
```json
{
  "error": "Not Found",
  "message": "PO dengan ID tersebut tidak ditemukan",
  "status_code": 404
}
```

Buyer menerima sebagian lot (tidak semua). Untuk komoditas perishable.
```json
// Request: { "accepted_kg": 3500, "rejected_kg": 1500, "reject_reason": "1500 kg kadar air >15%" }
// Response 200: { "po_id": "uuid", "status": "delivered", "partial": true }
```

---


### GET /ledger/:farmer_id
Riwayat transaksi lengkap petani (Pasak 3 enforcement).
```json
// Response 200
{ "transactions": [
  { "date": "2026-07-01", "komoditas": "Kopi Ceri", "kg": 200, "buy_price": 6900, "sell_price": 9000, "deductions": 460, "shu_share": 2392 }
]}
```

### POST /membership/exit
Petani keluar dari Kopdes (Pasak 2 enforcement).
```json
// Request: { "reason": "pindah desa" }
// Response 200: { "status": "exited", "settled_shu": 2392000, "final_payout": 2392000 }
```

---

## Authentication Flow

```
1. User login → dapat JWT token (expire 24 jam)
2. Semua request sertakan header: Authorization: Bearer <token>
3. Middleware auth memvalidasi token + role
4. Role-based access:
   - farmer: GET stok (milik sendiri), GET shu (milik sendiri), GET dashboard/farmer
   - operator: GET/POST/PUT stok, GET/PUT po, GET dashboard/operator, GET shu
   - buyer: POST rfq, GET rfq, PUT po/confirm, PUT po/deliver, PUT po/dispute
   - admin: semua endpoint
```

---

*Total endpoints: ~35. Semua request/response di atas adalah kontrak API. Backend wajib mengimplementasikan sesuai spesifikasi ini.*
