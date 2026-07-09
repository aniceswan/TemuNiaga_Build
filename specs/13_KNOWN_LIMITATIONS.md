# 13 — Known MVP Limitations

> MVP adalah versi paling sederhana yang sudah bisa dipakai & dibuktikan, bukan produk lengkap. Juri TIDAK mengharapkan solusi production-ready.
> Setiap limitation di bawah adalah KEPUTUSAN DESAIN, bukan cacat.



## Kepatuhan UU Perlindungan Data Pribadi (UU No. 27/2022)

TemuNiaga mengumpulkan data pribadi (NIK, NPWP, nomor HP, data transaksi). Untuk MVP hackathon:
- Data disimpan di PostgreSQL dengan enkripsi at-rest (TDE/disk encryption VM)
- Password di-hash dengan bcrypt (10 rounds)
- Data tidak dibagikan ke pihak ketiga
- Data akan dihapus setelah hackathon selesai
- Production: wajib compliance penuh (DPO, consent management, data retention policy, right to erasure)

**Status MVP:** Basic compliance (encryption + hashing). Full compliance post-MVP.

## Dengan sengaja tidak di-handle di MVP

### Edge Cases — Akan ditangani post-MVP

| # | Edge Case | Alasan defer | Mitigasi demo |
|---|---|---|---|
| 1 | Petani ganti nomor HP | Tidak ada endpoint update phone | Gunakan nomor yang sama untuk demo |
| 2 | Concurrent matching deadlock | Hanya terjadi dengan >10 RFQ bersamaan | Demo hanya punya 2 RFQ, 1 Kopdes |
| 3 | OpenAI API down | Cloud service, di luar kontrol | Template response statis sebagai fallback |
| 4 | Bapanas scraping fragile | Tidak ada API resmi | Gunakan seed data; sebut sebagai roadmap |
| 5 | Multi-Kopdes pooling | Kompleksitas 2× | Demo single-Kopdes matching |
| 6 | Dispute timeout 30 hari | Tidak relevan untuk demo 10 menit | Dispute di-resolve manual |
| 7 | Petani dual SIM / ambiguous phone | Edge case rare | Satu nomor per petani |
| 8 | Bot WA banned/blocked | Risiko Baileys | Gunakan nomor khusus demo, traffic rendah |
| 9 | Stale price data | Cron job deferred | Seed data segar (Juni 2026) |
| 10 | Soft-delete / archiving | MVP tidak perlu data retention policy | Hard delete OK untuk demo |

### Input Validation — Cakupan MVP

Pada MVP, validasi input dilakukan di level:
1. **Database constraints** (NOT NULL, UNIQUE, CHECK)
2. **State machine validasi** (tidak bisa lompati transisi)
3. **Validasi minimal di middleware** (type check, required fields)

Zod schema per endpoint akan ditambahkan post-MVP. Untuk demo, input sudah terkontrol (operator/buyer menggunakan seed data).

### Foreign Key ON DELETE

Hanya 1 FK yang pakai CASCADE (`po_items.po_id`). Sisanya RESTRICT (default PostgreSQL). Ini keputusan desain: **tidak boleh ada cascade delete untuk data bisnis**. Kopdes tidak bisa dihapus tanpa menyelesaikan semua stok/PO terlebih dahulu. Admin harus eksplisit cleanup.

### State Machine Validation Maps

Hanya PO yang punya `VALID_TRANSITIONS` map di spesifikasi. Stok, RFQ, Dispute menggunakan validasi manual di service layer. Ini cukup untuk MVP; post-MVP semua state machine akan punya centralized validator.

---

*Dokumen ini harus disertakan saat presentasi untuk menunjukkan awareness tim terhadap batasan MVP.*
