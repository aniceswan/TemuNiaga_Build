# 14 — Mitigasi dari Analisis Kritis Eksternal

> Integrasi dari `kritik/RESPONSE_TO_KRITIK.md`. Semua mitigasi kritis sudah di-incorporate ke dalam spec ini.

---

## Update Database

### Tabel baru: `audit_log`

```sql
CREATE TABLE audit_log (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    table_name      VARCHAR(50) NOT NULL,           -- 'stok', 'po', 'payments'
    record_id       UUID NOT NULL,                  -- ID baris yang diubah
    action          VARCHAR(20) NOT NULL,            -- 'INSERT', 'UPDATE', 'DELETE'
    old_values      JSONB,                          -- nilai sebelum perubahan (null untuk INSERT)
    new_values      JSONB,                          -- nilai setelah perubahan
    changed_by      UUID REFERENCES users(id),       -- siapa yang mengubah
    changed_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_log_table ON audit_log(table_name, record_id);
CREATE INDEX idx_audit_log_time ON audit_log(changed_at DESC);
```

### Kolom baru di tabel existing

| Tabel | Kolom Baru | Tipe | Fungsi |
|---|---|---|---|
| `users` | `operator_reputation_score` | DECIMAL(3,2) DEFAULT 1.00 | Skor operator berdasarkan dispute rate & grading consistency |
| `users` | `payment_type` | VARCHAR(10) DEFAULT 'standard' | 'premium' (escrow) atau 'standard' (net-30) — hanya untuk buyer |
| `stok` | `grade_photo_url` | VARCHAR(500) | Foto bukti grading (geotag + timestamp) |
| `stok` | `max_hold_days` | INTEGER DEFAULT 14 | Batas maksimum stok nunggu MOQ sebelum auto-reassign |
| `stok` | `hold_expires_at` | TIMESTAMPTZ | Kalkulasi dari: graded_at + max_hold_days |
| `po` | `invoice_due_date` | DATE | Jatuh tempo pembayaran buyer (untuk NET-30) |
| `po` | `buyer_type` | VARCHAR(10) | 'premium' atau 'standard' — menentukan ToP |
| `po` | `demurrage_cost` | DECIMAL(15,2) | Biaya truk inap jika loading/unloading > 4 jam |
| `komoditas` | `perishable_hours` | INTEGER | Waktu maksimum di gudang sebelum kualitas turun |

---

## Update Algoritma A: Hold Time + Auto-Reassign

Tambah parameter `max_hold_days` dan `perishable_hours`:

```
ALGORITMA A (revisi dengan hold time):

1. Untuk setiap stok yang masuk (status='in_warehouse'):
   a. Cari RFQ yang cocok (komoditas sama, grade ≥ min, radius OK)
   b. JIKA match ditemukan:
      - Jika MOQ segera terpenuhi → hold
      - Jika hold_expires_at ≤ now → auto-reassign
   c. JIKA tidak ada match setelah hold_expires_at:
      - Opsi 1: Turunkan grade (A→B, B→C), cari buyer grade lebih rendah
      - Opsi 2: Listing ke B2C gerai dengan label "diskon sisa stok"
      - Opsi 3: Partial-fill ke buyer (jika kontrak mengizinkan)

2. Untuk komoditas perishable (perishable_hours > 0):
   - Mode default = BUYER-FIRST: stok tidak masuk hold pool
   - Hanya dikumpulkan setelah ada PO confirmed
```

---

## Update Dashboard Operator: Cashflow Projection & Alert

Tambah ke response `GET /dashboard/operator`:

```json
{
  "cashflow_projection": {
    "cash_out": 680000000,
    "cash_in_expected": 1200000000,
    "cash_in_confirmed": 45000000,
    "ratio": 0.57,
    "alert": false,
    "days_to_breakeven": 18
  },
  "pending_invoices": [
    { "buyer_name": "PT Indofood", "amount": 45000000, "due_date": "2026-08-15", "days_remaining": 30 }
  ],
  "anomalies": [
    { "type": "biaya_opex_tinggi", "value": 0.22, "threshold": 0.20, "message": "Biaya opex 22% dari margin > threshold 20%" }
  ]
}
```

---

## Update Kriteria Buyer

Premium: escrow deposit, diskon fee (1% bukan 2%), ToP = NET-7
Standard: NET-30, fee normal (2%), auto-reminder

```sql
-- Di seed data:
UPDATE users SET payment_type = CASE 
  WHEN name LIKE '%Indofood%' OR name LIKE '%Bulog%' THEN 'premium'
  ELSE 'standard'
END;
```

---

*Mitigasi ini adalah respons terhadap analisis kritis AI independen (../../kritik/kritik_sistem_temuniaga.md). Diimplementasikan di spec TemuNiaga_detailed_4.*
