# 15 — Deep Logic Response & Design Hardening

> Response terhadap audit deep logic oleh AI independen.
> Setiap temuan dijawab dengan: (A) akui sebagai batasan jujur, atau (B) mitigasi desain, atau (C) perbaikan spesifikasi.

---

## 1. Asumsi Tidak Realistis

### 1a. Buyer B2B besar tidak akan pakai portal web
**Response:** Akui. Target buyer bukan Indofood/Bulog secara langsung. Target adalah: **koperasi sekunder**, **offtaker tingkat provinsi**, **pabrik pengolahan menengah**, dan **ritel regional**. Nama-nama besar (Indofood, Bulog) adalah KATEGORI, bukan target akun. Di dalam spec, buyer onboarding [E] menggunakan 2 tipe: Premium (escrow) dan Standar (NET-30). Yang Standar tidak perlu login portal — mereka berinteraksi via jalur kontrak/BD manual (ENHANCED_ALUR §6.6 jalur 2).

### 1b. "Bayar tunai" tidak feasible dari pinjaman bank
**Response:** Akui. Ini bukan mekanisme tunai harian. Mekanisme sebenarnya: (1) pencairan pinjaman PMK dilakukan per bulan sebagai working capital lump sum, (2) dari lump sum itu, Kopdes membayar petani dalam batch harian. "Cash cepat" yang dimaksud adalah: dibayar di hari yang sama saat setor fisik, BUKAN menunggu buyer bayar dulu. Bandingkan dengan menjual ke buyer langsung yang bisa 30-60 hari. Ini PERBEDAAN TIMING, bukan perbedaan sumber dana.

### 1c. Baileys tidak untuk 80.000 Kopdes
**Response:** Akui. Baileys adalah solusi MVP untuk 10-50 Kopdes pilot. Untuk skala nasional, migrasi ke WhatsApp Cloud API atau multi-channel (SMS fallback, USSD). Ini sudah disebut di `13_KNOWN_LIMITATIONS.md` dan `12_MVP_CUTS.md`.

### 1d. Bapanas scraping tidak bisa diandalkan
**Response:** Akui. Untuk MVP, seed data harga digunakan. Untuk production: (1) BPS WebAPI sebagai anchor, (2) integrasi resmi dengan Bapanas (bukan scraping) saat API tersedia, (3) PIHPS Bank Indonesia sebagai cross-check. Algoritma B revised: tier 1 = BPS (API resmi), tier 2 = seed data + periodic manual update, tier 3 = fallback formula.

### 1e. "Near-zero halusinasi" terlalu absolut
**Response:** Sudah diperbaiki di iterasi sebelumnya — teks diubah dari "nol halusinasi" menjadi "near-zero halusinasi". Validasi tambahan: AI response selalu disertai source reference dan confidence score. Jika confidence < 0.8, eskalasi ke operator.

---

## 2. Fitur yang Saling Bertentangan

### 2a. Side-selling vs MOQ → Structural Contradiction
**Response:** Akui. Ini adalah TRADEOFF yang disengaja, bukan bug. Design TemuNiaga memilih: **kopdes tidak memonopoli pembelian**. Konsekuensinya, MOQ tidak selalu terpenuhi. Mitigasi: (1) forward contract mengunci komitmen sebelum panen, (2) insentif harga + SHU menarik petani kembali, (3) pooling antar-Kopdes untuk volume. Jika petani tetap side-sell, itu hak mereka — Kopdes tetap ada sebagai yardstick yang memaksa tengkulak menaikkan harga.

### 2b. Cash cepat vs Buyer-First
**Response:** Akui. "Cash cepat" yang dijanjikan adalah RELATIF terhadap alternatif: dibayar 30-60 hari oleh buyer B2B. Mode Talangan (a) memberi DP di hari yang sama, Mode Forward (c) memberi pembayaran penuh saat serah. Bedakan dengan "cash spekulatif" (beli putus tanpa buyer) yang berbahaya. Klarifikasi ini akan ditambahkan ke narasi pitch.

### 2c. Countervailing power vs Tengkulak dibiarkan
**Response:** Ini BUKAN kontradiksi. Teori countervailing power (Galbraith) bekerja lewat YARDSTICK EFFECT: kehadiran Kopdes memaksa tengkulak menaikkan harga beli mereka. Tengkulak tetap eksis sebagai competitor — justru itu yang membuat sistem bekerja. Kopdes tidak perlu mengalahkan tengkulak, Kopdes perlu memberi alternatif yang adil.

### 2d. Fee dari margin = fee dari SHU → membebani petani
**Response:** Akui. Secara akuntansi, benar. Tapi ini soal FRAMING: fee dipotong DARI DEAL VALUE (sebelum margin Kopdes dihitung), bukan dari SHU setelah kalkulasi. Filosofinya: fee adalah biaya layanan B2B matching, sama seperti komisi marketplace. Direvisi: fee = 1-2% dari deal_value_total, dicatat sebagai cost of sales Kopdes.

---

## 3. Tiga Pasak — Narasi vs Enforcement

### Pasak 1: SHU Pro-Rata
**Status:** Narasi di pitch. Enforcement lemah.
**Fix:** Tambahkan di MVP: (1) endpoint `GET /shu/verify/:farmer_id` yang return formula + data input untuk verifikasi independen, (2) WA bot command "SHU DETAIL" yang mengirim breakdown perhitungan. Smart contract blockchain untuk roadmap.

### Pasak 2: Exit Murah
**Status:** Hanya deklarasi.
**Fix:** Tambahkan: (1) endpoint `POST /membership/exit` dengan settlement kalkulasi otomatis, (2) status petani bisa "active" / "exited", (3) histori transaksi tetap accessible setelah exit. Ini masuk MVP karena fundamental.

### Pasak 3: Transparansi Ledger
**Status:** Parsial — audit_log ada tapi tidak expose ke petani.
**Fix:** (1) endpoint `GET /ledger/:farmer_id` dengan semua transaksi lengkap (harga beli + harga jual + potongan + SHU), (2) WA bot command "RIWAYAT" yang mengirim ringkasan transaksi. Ini masuk MVP.

---

## 4. State Machine Deadlocks

### 4a. Dispute stuck di `negotiating`
**Fix:** State machine di-update: `negotiating → escalated` (otomatis setelah 72 jam tanpa respons dari Kopdes). Admin diberi notifikasi.

### 4b. Stok `allocated` ke PO `draft` tanpa timeout
**Fix:** PO `draft` auto-expire setelah 24 jam. Stok kembali ke `in_warehouse`.

### 4c. PO `confirmed` tidak bisa dicancel
**Fix:** Buyer bisa cancel dengan konsekuensi: biaya cancel = 2% dari total_price sebagai kompensasi ke Kopdes.

### 4d. Stok `in_warehouse` tidak ada path ke `expired`
**Fix:** State baru: `expired`. Transisi: `in_warehouse → expired` (auto saat `hold_expires_at` tercapai).

### 4e. RFQ `matched` tidak bisa ditutup untuk partial
**Fix:** `matched → closed` dengan parameter `fulfilled_percent`. System mencatat berapa persen yang terpenuhi.

### 4f. Gap antara setor fisik dan grading
**Fix:** State baru: `received` (antara `reported` dan `graded`). Barang fisik sudah di gudang, tapi grading belum dilakukan.

State machine stok revised:
```
reported → received → graded → paid → in_warehouse → allocated → shipped_out
                                                    → expired
```

---

## 5. Insentif Aktor

### 5a. Petani: Insentif lemah vs tengkulak
**Akui.** Ini adalah REALITA pasar. TemuNiaga tidak bisa mengalahkan tengkulak dalam segala aspek. Tapi TemuNiaga menawarkan: (1) harga yang bisa dibuktikan (transparan), (2) SHU jangka panjang, (3) tidak ada kecurangan timbangan, (4) akses ke pembeli besar yang tidak mungkin dijangkau sendiri. Petani yang TIDAK terdesak kebutuhan cash hari ini akan memilih Kopdes.

### 5b. Buyer: Value prop tidak jelas
**Akui.** Untuk buyer Standar (NET-30), value prop-nya: akses ke pasokan teragregasi dari banyak Kopdes tanpa harus membangun jaringan sendiri. ONE invoice untuk 5.000 kg dari 3 Kopdes. Untuk buyer Premium (escrow): tambahan diskon fee TemuNiaga.

### 5c. Operator: Fraud incentive
**Akui.** Tidak bisa diselesaikan software sepenuhnya. Mekanisme software: (1) audit_log immutable, (2) anomali threshold (biaya >20% alert), (3) transparansi ledger ke petani. Mekanisme non-software: (1) Pengawas Kopdes (mandat juknis), (2) rotasi operator, (3) sampling QC berkala.

### 5d. TemuNiaga cashflow
**Akui.** Untuk 10 Kopdes pilot, revenue ~Rp940jt/th — cukup untuk tim kecil 3-4 orang + infra. Break-even bisnis di 50+ Kopdes.

---

## 6. Race Conditions

| # | Race | Fix |
|---|---|---|
| 6a | Double-allocation | Algoritma A implementasi `SELECT ... FOR UPDATE SKIP LOCKED` |
| 6b | Double payment | Check `stok.status = 'graded'` sebelum insert payment. Gunakan unique constraint (stok_id, type='farmer_payout') |
| 6c | Cron SHU race | Watermark: `last_shu_calculated_at`. Hanya proses PO completed SETELAH watermark |
| 6d | Stale price | Lock harga di kolom `unit_price_ref` saat grading. Ini harga yang dipakai, tidak berubah |

---

## 7. Timeline Revision

**Revisi estimasi: 50-60 jam untuk 1 developer, 30-40 jam untuk 2 developer.**

Dengan prioritas: Stok + PO + Dashboard + WA bot dulu, sisanya jika waktu cukup.

---

## Bonus Fixes

| # | Temuan | Fix |
|---|---|---|
| B1 | Petani meninggal/pindah | State baru: `user.status = 'inactive'`. Semua stok + SHU tetap accessible untuk klaim |
| B2 | Dispute butuh inspeksi fisik | Catat di spec dispute: foto wajib, opsional video call. Arbitrase admin untuk sengketa besar |
| B3 | Perpajakan PPN 11% | Catat di spec: TemuNiaga tidak memungut PPN (Kopdes yang bertanggung jawab). Platform menyediakan laporan untuk pelaporan pajak |
| B4 | Multi-tenant isolation | Middleware: `requireKopdesOwnership` — setiap query difilter WHERE kopdes_id = user.kopdes_id |



## 8. Tamper-Proof Mechanisms for 3 Pasak

### Pasak 1: SHU Pro-Rata — Tamper-Proof
- **Done**: `GET /shu/verify/:farmer_id` menampilkan formula + input data
- **New**: Setiap kalkulasi SHU menghasilkan **hash commitment** (SHA-256 dari (periode, farmer_id, total_transaksi, total_shu)) yang disimpan di `audit_log`. Petani bisa verifikasi hash via WA command "VERIFIKASI SHU [periode]".
- **New**: SHU amount yang dikirim via WA notification selalu disertai hash. Petani bisa cross-check: hitung manual, bandingkan hash.

### Pasak 2: Exit Murah — Tamper-Proof
- **Done**: `POST /membership/exit` dengan settlement otomatis
- **New**: Exit request menghasilkan `settlement_id` unik. Semua stok + SHU yang masih outstanding dihitung otomatis. Kopdes tidak bisa menahan exit — timeout 72 jam, auto-approve.
- **New**: Exit history immutable di `audit_log`. Petani tetap bisa akses `GET /ledger/:farmer_id` setelah exit.

### Pasak 3: Transparansi Ledger — Tamper-Proof
- **Done**: `GET /ledger/:farmer_id`, `audit_log` immutable
- **New**: Setiap transaksi (stok, po, payment, shu) menghasilkan `transaction_hash` = SHA-256(record_id + action + timestamp + prev_hash). Hash chain membentuk blockchain-style audit trail. Modifikasi data = hash tidak valid = terdeteksi.
- **New**: `GET /ledger/:farmer_id` response menyertakan hash chain. Petani (atau auditor) bisa verifikasi integritas data dengan kalkulasi ulang hash.

### Escrow Integration Plan (Post-MVP)
- Q3 2027: Integrasi dengan API Bank Himbara untuk rekening escrow bersama
- Untuk MVP demo: simulasi escrow dengan status tracking di `payments` table
- Dashboard buyer dan Kopdes menampilkan status escrow: pending → deposited → released
- Demo menunjukkan flow: buyer deposit → QC OK → escrow release → Kopdes terima

---

*Dokumen ini adalah hardening response. Semua fix state machine, enforcement mekanisme, dan race condition resolution diintegrasikan ke spesifikasi di iter_6.*
