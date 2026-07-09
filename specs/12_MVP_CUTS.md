# 12 — MVP Scope Cuts

> Rekomendasi dari audit teknis. Apa yang HARUS didefer untuk membuat MVP feasible dalam 24-36 jam.

## Items DEFERRED (roadmap post-hackathon)

| Item | Alasan | Disimpan ke |
|---|---|---|
| Voice bot (07_VOICE_BOT.md) | 3-4 jam, Whisper API mahal, kompleks | Roadmap |
| Bapanas web scraping | Tidak ada API resmi, fragile | Roadmap |
| Multi-Kopdes pooling (Algoritma A branch `other_kopdes_stok`) | Kompleks ekstra, single-Kopdes cukup demo | Roadmap |
| RAG engine + anti-hallucination validation | Template response lebih reliable | Roadmap |
| BullMQ background jobs | setInterval cukup | Roadmap |
| Redis caching layer | PostgreSQL cukup | Roadmap |
| WA session di PostgreSQL | File-based Baileys auth cukup | Roadmap |
| Admin panel + WA pairing page | Terminal QR + seed users | Roadmap |
| Dispute jalur 2-4 (return, arbitrase) | Hanya jalur 1 (price_adjusted) di MVP | Roadmap |
| SHU calculation engine | Simulasi angka saja | Roadmap |

## Items KEPT (MVP)

| Item | Why |
|---|---|
| Stok procurement flow | Value proposition inti |
| Algoritma A: single-Kopdes matching | Demonstrasi transaksi B2B |
| PO state machine (6 state: draft→completed) | Alur transaksi lengkap |
| Harga acuan (seed data, bukan fetch API) | Transparansi harga |
| Dashboard operator + buyer | Interaksi 2 aktor utama |
| WA bot: pairing + quick-reply menu + template response | Interface petani |
| PO demo: 1 RFQ matched → PO completed | Demo hero flow |

## Estimasi Waktu Setelah Cuts (REVISI)

| Task | Estimasi |
|---|---|
| DB + migrations + seeds | 2 jam |
| Auth + core CRUD | 4 jam |
| Stok procurement | 4 jam |
| PO state machine + matching | 6 jam |
| Dashboard (2 halaman) | 4 jam |
| WA bot (Baileys + template) | 4 jam |
| Frontend (4 halaman) | 6 jam |
| Testing + deploy | 2 jam |
| **Total** | **40 jam** |

Feasible untuk 2 dev dalam 2 hari.
