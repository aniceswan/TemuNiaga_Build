# 03 — State Machines TemuNiaga

Setiap entitas bisnis memiliki state machine dengan valid transitions. Backend wajib memvalidasi setiap transisi.

---

## 1. Stok (Procurement)

```
 reported ──→ received ──→ graded ──→ paid ──→ in_warehouse ──→ allocated ──→ shipped_out
│                                                                           │
└───────────────────────── expired ←───────────────────────────────────────┘
```

| Dari | Ke | Trigger | Validasi |
|---|---|---|---|
| -- (new) | `reported` | Farmer lapor via WA/web | Komoditas valid, user terdaftar |
| `reported` | `received` | Petani setor fisik ke gudang | Barang sudah di gudang tapi belum di-grade |
| `received` | `graded` | Operator grading di titik terima | Grade valid, actual_kg > 0, unit_price ada |
| `graded` | `paid` | Petani tekan YA → operator bayar | Farmer_id match, amount = unit_price × actual_kg |
| `paid` | `in_warehouse` | Barang disimpan di gudang Kopdes | Otomatis setelah payment completed |
| `in_warehouse` | `allocated` | Algoritma A mengalokasikan stok ke PO | PO status ≥ draft, stok belum allocated |
| `allocated` | `shipped_out` | PO dikirim (status PO = shipped) | PO status = shipped, logistics option terisi |
| `in_warehouse` | `expired` | Auto saat hold_expires_at tercapai | Sistem: cron atau trigger |
| `shipped_out` | (final) | Tidak ada transisi lebih lanjut | |

**Invalid transitions:**
- `reported` → `paid` (harus lewat grading)
- `in_warehouse` → `reported` (tidak bisa mundur setelah dibayar)

---

## 2. RFQ (Request for Quotation)

```
 open ──→ matched ──→ closed
   │                   
   └──→ cancelled
```

| Dari | Ke | Trigger |
|---|---|---|
| -- (new) | `open` | Buyer posting RFQ |
| `open` | `matched` | Algoritma A menemukan total stok ≥ MOQ (otomatis) |
| `matched` | `closed` | PO completed (tidak ada lagi stok yang dicari) |
| `open` | `cancelled` | Buyer membatalkan RFQ |
| `matched` | `cancelled` | Buyer membatalkan (jika belum ada PO confirmed) |

---

## 3. PO (Purchase Order)

```
 draft  →  confirmed  →  in_preparation  →  shipped  →  delivered  →  completed
                                                                        ↑
                          disputed ──→ negotiating ──→ resolved ────────┘
```

| # | Dari | Ke | Aktor | Tombol/Trigger |
|---|---|---|---|---|
| 1 | -- (new) | `draft` | System | Algoritma A generate PO |
| 1b | `draft` | `cancelled` | **System** | AUTO setelah 24 jam tanpa konfirmasi. Stok kembali ke in_warehouse |
| 2 | `draft` | `confirmed` | **Buyer** | Klik [KONFIRMASI PESAN] |
| 2b | `confirmed` | `cancelled` | **Buyer** | Klik [BATALKAN]. Biaya cancel = 2% total_price ke Kopdes |
| 3 | `confirmed` | `in_preparation` | **Kopdes** | Klik [SIAPKAN KIRIMAN] |
| 4 | `in_preparation` | `shipped` | **Kopdes** | Klik [KIRIM] + isi logistics detail |
| 5 | `shipped` | `delivered` | **Buyer** | Klik [TERIMA] — QC passed |
| 6 | `delivered` | `completed` | System | Otomatis setelah escrow release |
| 7 | `shipped` | `disputed` | **Buyer** | Klik [TOLAK] + isi alasan |
| 8 | `disputed` | `negotiating` | **Kopdes** | Merespons dispute (tawar harga baru) |
| 9 | `negotiating` | `resolved` | System | Harga disepakati → PO diupdate |
| 10 | `resolved` | `completed` | System | Otomatis setelah escrow release |

**Invalid transitions:**
- `draft` → `shipped` (harus confirmed dulu)
- `shipped` → `draft` (tidak bisa mundur)
- `completed` → state apapun (final state)

**Status yang memblokir fitur lain:**
- PO `disputed`: escrow ditahan, tidak bisa release
- PO `draft`: stok masih `allocated`, belum bisa dialokasikan ke PO lain

---

## 4. Dispute

```
 opened  →  negotiating  →  resolved
```

| Dari | Ke | Trigger |
|---|---|---|
| -- (new) | `opened` | Buyer TOLAK barang → PO status = disputed |
| `opened` | `negotiating` | Kopdes merespons (isi suggested_price) |
| `negotiating` | `resolved` | Kesepakatan: harga baru disetujui |

**Jalur resolusi:**
| Jalur | Deskripsi | Kode |
|---|---|---|
| 1 | Penyesuaian harga | `price_adjusted` |
| 2 | Return + cari buyer lain | `returned` (roadmap) |
| 3 | Return + refund escrow | `returned` (roadmap) |
| 4 | Arbitrase admin | `arbitrated` (roadmap) |

---

## 5. Payment

```
 pending  →  completed
          →  failed
```

| Dari | Ke | Trigger |
|---|---|---|
| -- (new) | `pending` | Payment record dibuat |
| `pending` | `completed` | Konfirmasi pembayaran (manual/system) |
| `pending` | `failed` | Gagal (timeout, insufficient funds) |

---

## 6. WhatsApp Session

```
 disconnected  →  connecting  →  connected  →  disconnected
```

| Dari | Ke | Trigger |
|---|---|---|
| -- | `disconnected` | Initial state |
| `disconnected` | `connecting` | Generate QR / pairing code |
| `connecting` | `connected` | Pairing sukses (Baileys event: 'open') |
| `connected` | `disconnected` | Koneksi putus (Baileys event: 'close') |

---

## 7. User Verification

```
 pending  →  verified  →  suspended
```

| Dari | Ke | Trigger |
|---|---|---|
| -- (new) | `pending` | User registrasi (verification_status='pending') |
| `pending` | `verified` | Admin PUT /admin/users/:id/verify (set verification_status='verified') |
| `verified` | `suspended` | Admin suspend (pelanggaran, fraud) |

---

## Aturan Umum State Machine

1. **Backend wajib memvalidasi setiap transisi** — tidak boleh ada state yang dilompati.
2. **Rollback hanya via manual admin intervention** — tidak ada transisi mundur otomatis.
3. **Setiap transisi dicatat** di kolom `{state}_at` (timestamp) untuk audit trail.
4. **Race condition dicegah** via PostgreSQL row-level lock (`SELECT ... FOR UPDATE`).
5. **Concurrent access** ke PO yang sama dicegah via `status` check di WHERE clause UPDATE.

```typescript
// Pseudocode validasi transisi (untuk implementasi backend)
const VALID_TRANSITIONS: Record<string, string[]> = {
  'draft':       ['confirmed'],
  'confirmed':   ['in_preparation'],
  'in_preparation': ['shipped'],
  'shipped':     ['delivered', 'disputed'],
  'delivered':   ['completed'],
  'disputed':    ['negotiating'],
  'negotiating': ['resolved'],
  'resolved':    ['completed'],
};

function validateTransition(currentStatus: string, newStatus: string): boolean {
  const allowed = VALID_TRANSITIONS[currentStatus] || [];
  return allowed.includes(newStatus);
}
```

---

*Backend wajib mengimplementasikan semua state machine di atas. Setiap transisi state yang tidak valid harus throw error 422 Unprocessable Entity.*
