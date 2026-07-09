# 09 — Seed Data untuk MVP Demo

> Data dummy yang harus di-populate sebelum demo. Menggambarkan 1 Kopdes (Solok Raya) dengan 3 komoditas.

## Kopdes

```sql
INSERT INTO kopdes (id, name, village, district, province, lat, lng) VALUES
  ('kopdes-01', 'Kopdes Solok Raya', 'Desa Tanjung Alam', 'Kec. Lembah Gumanti', 'Sumatera Barat', -1.05, 100.85),
  ('kopdes-02', 'Kopdes Tanjung Harapan', 'Desa Batang Hari', 'Kec. Lembah Gumanti', 'Sumatera Barat', -1.08, 100.82);
```

## Users

```sql
-- Password: "demo123" (bcrypt hash)
-- Operator
INSERT INTO users (id, phone, name, role, kopdes_id, password_hash) VALUES
  ('op-01', '6281234567890', 'Ahmad Fauzi', 'operator', 'kopdes-01', '$2b$10$xxxx'),
  ('op-02', '6281234567891', 'Dewi Sartika', 'operator', 'kopdes-02', '$2b$10$xxxx');

-- Petani
INSERT INTO users (id, phone, name, role, kopdes_id) VALUES
  ('farmer-01', '6281234567001', 'Surya Darma', 'farmer', 'kopdes-01'),
  ('farmer-02', '6281234567002', 'Wayan Suparta', 'farmer', 'kopdes-01'),
  ('farmer-03', '6281234567003', 'Ni Luh Putu', 'farmer', 'kopdes-01'),
  ('farmer-04', '6281234567004', 'Agus Salim', 'farmer', 'kopdes-01'),
  ('farmer-05', '6281234567005', 'Budi Santoso', 'farmer', 'kopdes-01'),
  ('farmer-11', '6281234567011', 'Rudi Hartono', 'farmer', 'kopdes-02'),
  ('farmer-12', '6281234567012', 'Siti Aminah', 'farmer', 'kopdes-02');

-- Buyer
INSERT INTO users (id, phone, name, role, password_hash) VALUES
  ('buyer-01', '6281234568001', 'PT Indofood CBP', 'buyer', '$2b$10$xxxx'),
  ('buyer-02', '6281234568002', 'Perum Bulog', 'buyer', '$2b$10$xxxx');

-- Admin
INSERT INTO users (id, phone, name, role, password_hash) VALUES
  ('admin-01', '6281234569001', 'Admin TemuNiaga', 'admin', '$2b$10$xxxx');
```

## Komoditas & Grades

```sql
INSERT INTO komoditas (id, name, category, unit, price_source) VALUES
  ('kom-01', 'Kopi Ceri Arabica', 'perkebunan', 'kg', 'bapanas'),
  ('kom-02', 'Singkong Mentah', 'pertanian', 'kg', 'bps'),
  ('kom-03', 'Gabah Kering Panen', 'pertanian', 'kg', 'bps');

INSERT INTO grades (komoditas_id, code, description, price_multiplier) VALUES
  ('kom-01', 'A', 'Biji merah, kadar air <13%, tanpa cacat', 1.00),
  ('kom-01', 'B', 'Biji merah campur, kadar air 13-15%', 0.85),
  ('kom-01', 'C', 'Biji campur, kadar air >15%', 0.70),
  ('kom-02', 'A', 'Segar, bebas hama, diameter >5cm', 1.00),
  ('kom-02', 'B', 'Diameter 3-5cm', 0.80),
  ('kom-03', 'A', 'Kadar air <14%, bersih', 1.00);
```

## Stok (untuk demo — alur matching berjalan)

```sql
-- Stok sudah graded & paid, siap matching
INSERT INTO stok (id, kopdes_id, farmer_id, komoditas_id, grade, quantity_kg, unit_price_buy, unit_price_ref, status, reported_at, graded_at, paid_at) VALUES
  -- Kopdes 01, Kopi A
  ('stok-01', 'kopdes-01', 'farmer-01', 'kom-01', 'A', 195.5, 6900, 6900, 'in_warehouse', '2026-07-01', '2026-07-02', '2026-07-02'),
  ('stok-02', 'kopdes-01', 'farmer-02', 'kom-01', 'A', 210.0, 6900, 6900, 'in_warehouse', '2026-07-01', '2026-07-02', '2026-07-02'),
  ('stok-03', 'kopdes-01', 'farmer-03', 'kom-01', 'A', 180.0, 6800, 6900, 'in_warehouse', '2026-07-01', '2026-07-02', '2026-07-02'),
  ('stok-04', 'kopdes-01', 'farmer-04', 'kom-01', 'B', 150.0, 5800, 5865, 'in_warehouse', '2026-07-03', '2026-07-03', '2026-07-03'),
  ('stok-05', 'kopdes-01', 'farmer-05', 'kom-01', 'B', 220.0, 5800, 5865, 'in_warehouse', '2026-07-03', '2026-07-03', '2026-07-03'),
  -- Kopdes 02, Kopi A
  ('stok-06', 'kopdes-02', 'farmer-11', 'kom-01', 'A', 300.0, 6900, 6900, 'in_warehouse', '2026-07-01', '2026-07-02', '2026-07-02'),
  ('stok-07', 'kopdes-02', 'farmer-12', 'kom-01', 'B', 180.0, 5800, 5865, 'in_warehouse', '2026-07-02', '2026-07-03', '2026-07-03'),
  -- Singkong
  ('stok-08', 'kopdes-01', 'farmer-01', 'kom-02', 'A', 500.0, 1500, 1500, 'in_warehouse', '2026-07-04', '2026-07-04', '2026-07-04');
```

## RFQ (untuk demo — matching berjalan)

```sql
INSERT INTO rfq (id, buyer_id, komoditas_id, grade_min, moq_kg, unit_price_offer, deadline, delivery_point, radius_km, status) VALUES
  ('rfq-01', 'buyer-01', 'kom-01', 'A', 5000, 9000, '2026-07-15', 'Jl. Raya Padang KM 12, Solok', 100, 'open'),
  ('rfq-02', 'buyer-02', 'kom-03', 'A', 50000, 7000, '2026-07-20', 'Gudang Bulog Padang', 200, 'open');
```

## PO (untuk demo — 1 alur lengkap)

```sql
-- PO yang sudah berjalan dari draft ke completed
INSERT INTO po (id, rfq_id, buyer_id, kopdes_id, komoditas_id, grade, quantity_kg, unit_price, total_price, tolerance, status, created_at, confirmed_at, prepared_at, shipped_at, delivered_at, completed_at) VALUES
  ('po-demo-01', 'rfq-01', 'buyer-01', 'kopdes-01', 'kom-01', 'A', 5000, 9000, 45000000, 'min 80% grade A, sisanya B, potongan 10%', 'completed', 
   '2026-07-05 08:00', '2026-07-05 09:00', '2026-07-05 14:00', '2026-07-06 08:00', '2026-07-06 18:00', '2026-07-06 18:30');

INSERT INTO po_items (po_id, stok_id, quantity_kg) VALUES
  ('po-demo-01', 'stok-01', 195.5),
  ('po-demo-01', 'stok-02', 210.0),
  ('po-demo-01', 'stok-03', 180.0),
  ('po-demo-01', 'stok-06', 300.0);
```

## Price Cache (untuk demo — data harga)

```sql
INSERT INTO price_cache (id, komoditas_id, region, source, price_per_unit, price_range_low, price_range_high, is_estimate, data_date) VALUES
  ('price-01', 'kom-01', 'Sumatera Barat', 'bapanas', 6900, 6500, 7200, false, '2026-06-30'),
  ('price-02', 'kom-01', 'Sumatera Barat', 'bps', 6800, null, null, false, '2026-05-31'),
  ('price-03', 'kom-02', 'Nasional', 'bps', 1350, null, null, false, '2025-09-09'),
  ('price-04', 'kom-03', 'Nasional', 'bps', 6925, null, null, false, '2026-05-31');
```

## Kredensial Demo untuk Juri

> **Login menggunakan phone (format: 6281234567890) dan password `demo123`.** Semua akun di bawah menggunakan password yang sama.
> Untuk demo MVP: username field diisi dengan phone number.

| Akun | Username | Password | Halaman |
|---|---|---|---|
| Operator Kopdes Solok Raya | `6281234567890` | `demo123` | /operator |
| PT Indofood (Buyer) | `6281234568001` | `demo123` | /buyer |
| Perum Bulog (Buyer) | `6281234568002` | `demo123` | /buyer |
| Admin | `6281234569001` | `demo123` | /admin |

---

*Seed data menggambarkan 1 transaksi kopi yang sukses (draft → completed) + 1 transaksi yang sedang berjalan (RFQ open, stok siap matching). Cukup untuk demo 10 menit.*
