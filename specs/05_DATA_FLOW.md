# 05 — Data Flow End-to-End

> Diagram aliran data dari petani melapor sampai SHU kembali. Setiap langkah mencatat: aktor, input, output, modul yang terlibat.

---

## Flow 1: Petani → Lapor Pasokan → Dibayar

```
Aktor: Farmer (via WA bot / web)
Input: "200 kg kopi ceri, grade A, siap 3 hari lagi"
Modules: whatsapp → ai → stok

Step 1: Farmer kirim pesan WA "Lapor Pasokan"
Step 2: whatsapp module terima → forward ke ai module
Step 3: ai module → intent = 'lapor_pasokan' (confidence 0.95)
Step 4: ai module → extract entity: komoditas=Kopi Ceri, estimated_kg=200, grade=A
Step 5: ai module → query price_cache: harga kopi terbaru di region farmer
Step 6: ai module → generate reply: "Tercatat. Estimasi: 200 kg kopi grade A. Harga acuan: Rp6.900/kg. Silakan setor ke Kopdes."
Step 7: whatsapp module → kirim reply ke farmer
Step 8: stok module → INSERT stok (status='reported', farmer_id, komoditas_id, estimated_kg, grade_estimate)

Data flow: [WA message] → [intent classifier] → [entity extraction] → [price lookup] → [stok INSERT] → [WA reply]
```

```
Aktor: Operator Kopdes (via dashboard web)
Input: grade actual = 'A', actual_kg=195.5, unit_price=6900, notes='Kadar air 12%'

Step 9: Operator buka dashboard → lihat antrean stok status='reported'
Step 10: Petani setor fisik → operator periksa: timbang, cek kadar air, grade
Step 11: Operator input: grade, actual_kg, unit_price, notes, photo_url
Step 12: stok module → UPDATE stok SET grade=A, actual_kg=195.5, unit_price=6900, status='graded'
Step 13: whatsapp module → kirim notif ke farmer: "Kopi Anda di-grade A, 195.5 kg. Harga: Rp6.900/kg. Total: Rp1.348.950."
Step 14: Farmer buka WA → lihat harga → klik tombol [YA, SAYA SETUJU]
Step 15: stok module → UPDATE stok status='paid'
Step 16: payment module → INSERT payment (type='farmer_payout', amount=1348950, status='pending')
Step 17: Operator bayar tunai/transfer → payment module → UPDATE status='completed'
Step 18: stok module → UPDATE status='in_warehouse'

Data flow: [dashboard input] → [stok UPDATE] → [WA notif] → [farmer YA] → [payment INSERT] → [stok paid]
```

---

## Flow 2: Buyer → Pasang RFQ → Matching → PO

```
Aktor: Buyer (via portal web)
Input: komoditas=Kopi Ceri Arabica, grade_min=A, moq_kg=5000, price=9000, deadline=2026-07-15, delivery='Surabaya', radius=100

Step 1: Buyer akses portal → klik [PASANG RFQ]
Step 2: rfq module → INSERT rfq (status='open')
Step 3: Setiap kali stok baru masuk (status='in_warehouse'), Algoritma A berjalan:
Step 4: po module → query stok aggregate: komoditas=Kopi Ceri, grade≥A, dalam radius 100km
Step 5: po module → total_kg = SUM(stok.actual_kg) = 5300 kg
Step 6: po module → if total_kg ≥ moq_kg (5300 ≥ 5000): match!
Step 7: po module → generate PO draft (status='draft')
Step 8: po module → INSERT po_items (lot stok mana yang dialokasikan)
Step 9: stok module → UPDATE stok status='allocated' untuk semua item di PO
Step 10: rfq module → UPDATE rfq status='matched'

Data flow: [RFQ INSERT] → [Algoritma A: SELECT stok aggregate] → [match check] → [PO draft] → [notifikasi ke buyer]
```

---

## Flow 3: PO → Kirim → QC → Selesai

```
Step 11: Buyer lihat PO draft → verifikasi lot → klik [KONFIRMASI PESANAN]
Step 12: po module → UPDATE po SET status='confirmed', confirmed_at=now()
Step 13: whatsapp module → kirim notif ke Kopdes: "PO-0042 confirmed untuk 5.000 kg kopi grade A"

Step 14: Kopdes siapkan barang → klik [SIAPKAN KIRIMAN]
Step 15: po module → UPDATE status='in_preparation', prepared_at=now()

Step 16: Kopdes atur pengiriman → isi: logistics_option='kopdes_deliver', driver='Ahmad'
Step 17: Kopdes klik [KIRIM]
Step 18: po module → UPDATE status='shipped', shipped_at=now(), logistics_detail
Step 19: stok module → UPDATE stok status='shipped_out'

Step 20: Barang sampai → Buyer buka dashboard → lihat PO 'shipped'
Step 21: Buyer periksa kualitas fisik → grade sesuai → klik [TERIMA]
Step 22: po module → UPDATE status='delivered', delivered_at=now()

Step 23: System auto: escrow release (simulasi)
Step 24: payment module → INSERT payment (type='buyer_escrow_release', amount=total_price)
Step 25: payment module → INSERT payment (type='temuniaga_fee', amount=total_price × fee_rate)
Step 26: po module → UPDATE status='completed', completed_at=now()

Data flow: [PO confirm] → [prepare] → [ship] → [deliver] → [complete + payment records]
```

---

## Flow 4: Dispute (Jalur 1 — Penyesuaian Harga)

```
Step 21b: Buyer terima barang → kualitas tidak sesuai → klik [TOLAK]
Step 22b: Buyer isi: reason='Grade A hanya 60%, seharusnya 80%.', suggested_price=7500
Step 23b: dispute module → INSERT dispute (status='opened')
Step 24b: po module → UPDATE status='disputed', dispute_at=now()
Step 25b: whatsapp module → kirim notif ke Kopdes: "PO-0042 disengketakan. Buyer tawar Rp7.500/kg."

Step 26b: Kopdes lihat dashboard → lihat dispute → evaluasi → klik [SETUJU HARGA BARU]
Step 27b: dispute module → UPDATE status='resolved', resolution='price_adjusted', final_price=7500
Step 28b: po module → UPDATE unit_price=7500, total_price=quantity×7500
Step 29b: po module → UPDATE status='delivered' → system auto → 'completed'

Data flow: [TOLAK + alasan] → [dispute INSERT] → [notifikasi Kopdes] → [Kopdes SETUJU] → [PO update harga] → [completed]
```

---

## Flow 5: SHU Periodik

```
Step 1: Cron job setiap awal bulan → shuCalculate
Step 2: shu module → query semua PO completed dalam periode
Step 3: shu module → kalkulasi:
  - Total margin = SUM(po.total_price) - SUM(payment.farmer_payout) - SUM(logistics_cost) - SUM(temuniaga_fee)
  - Surplus = total_margin - bunga_6% - opex
  - SHU = surplus × 85%
  - Reserve = surplus × 15%
Step 4: shu module → untuk setiap farmer:
  - total_transaksi = SUM(stok.quantity_kg × stok.unit_price_buy) untuk farmer ini
  - proporsi = total_transaksi / SUM(semua farmer total_transaksi)
  - shu_farmer = SHU × proporsi
Step 5: shu module → INSERT shu untuk setiap farmer
Step 6: whatsapp module → kirim notif: "SHU Anda periode Jan-Jun 2026: Rp2.392.000."

Data flow: [cron trigger] → [query PO completed] → [kalkulasi margin] → [SHU pro-rata] → [INSERT shu] → [notifikasi WA]
```

---

## Flow 6: AI RAG Q&A

```
Step 1: Farmer kirim WA: "berapa harga kopi saya hari ini?"
Step 2: whatsapp → forward ke ai module
Step 3: ai intent classifier → intent = 'cek_harga', confidence = 0.97
Step 4: ai entity extraction → komoditas=Kopi, farmer_id=uuid
Step 5: ai RAG engine:
  - query price_cache: komoditas=Kopi, region=farmer.kopdes.province → price_per_unit=6900
  - query stok: farmer_id, status='paid' → latest stok items
Step 6: ai format prompt: "Jawab pertanyaan berikut berdasarkan data: [pertanyaan]. Data: harga=6900, sumber=BPS, tanggal=30 Jun 2026."
Step 7: LLM response → validasi: apakah angka di response = 6900? → ya → kirim ke WA
Step 8: whatsapp → kirim reply: "Harga kopi ceri grade A di Solok hari ini Rp6.900/kg. Sumber: BPS, 30 Jun 2026."
Step 9: chat_logs → INSERT log (direction=incoming, intent=cek_harga, resolved=true)

Data flow: [WA message] → [intent] → [entity] → [RAG: query price+stok] → [LLM] → [validation] → [WA reply] → [log]
```

---

*Setiap flow di atas adalah single source of truth untuk implementasi. Backend developer wajib mengikuti urutan yang persis.*
