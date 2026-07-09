# 11 — Algoritma Detail: Pseudocode

> Dua algoritma inti. Implementasi wajib mengikuti pseudocode ini persis.

---

## Algoritma A: Pencocokan Stok ↔ RFQ (Greedy Matching MVP)

**Tujuan:** Mencocokkan stok yang tersedia di Kopdes dengan RFQ buyer, termasuk pooling lintas-Kopdes.

**Input:**
- `stok[]`: array stok `in_warehouse` — setiap item: `{ stok_id, kopdes_id, komoditas_id, grade, quantity_kg, graded_at }`
- `rfq[]`: array RFQ `open` — setiap item: `{ rfq_id, buyer_id, komoditas_id, grade_min, moq_kg, unit_price_offer, deadline, delivery_point_lat, delivery_point_lng, radius_km }`

**Output:**
- `matches[]`: setiap item: `{ rfq_id, kopdes_id, total_matched_kg, percentage, stok_ids[] }`

```
ALGORITMA A (greedy, MVP):

1. Untuk setiap RFQ (rfq) dalam daftar RFQ:
   
   a. Filter stok:
      - komoditas sama dengan rfq.komoditas_id
      - grade >= rfq.grade_min (A > B > C)
      - stok belum allocated (status = 'in_warehouse')
      - jarak Kopdes ke delivery_point ≤ rfq.radius_km
         (hitung jarak via Haversine: lat/lng Kopdes vs delivery_point)
   
   b. Urutkan stok hasil filter:
      - PRIORITAS 1: grade tertinggi ke terendah (A dulu, baru B, baru C)
      - PRIORITAS 2: tanggal masuk paling awal (FIFO) — graded_at ascending
      - PRIORITAS 3: quantity terbesar (untuk meminimalkan jumlah lot)
   
   c. Proses matching greedy:
      total = 0
      selected_stok = []
      
      UNTUK setiap stok dalam daftar terurut:
         JIKA total + stok.quantity_kg ≥ rfq.moq_kg:
            // Cukup, gunakan sebagian stok terakhir
            needed = rfq.moq_kg - total
            selected_stok.append({stok_id, allocated_kg: needed})
            total = rfq.moq_kg
            BREAK
         JIKA TIDAK:
            // Ambil semua
            selected_stok.append({stok_id, allocated_kg: stok.quantity_kg})
            total += stok.quantity_kg
      
      JIKA total ≥ rfq.moq_kg:
         // MATCH!
         matches.append({
           rfq_id: rfq.rfq_id,
           kopdes_id: stok[0].kopdes_id,  // Kopdes dengan stok terbanyak
           total_matched_kg: total,
           percentage: (total / rfq.moq_kg × 100),
           stok_ids: selected_stok
         })
      
      JIKA TIDAK (total < moq_kg, perlu pooling):
         // Pooling: gabung stok dari Kopdes lain
         // Query stok dari Kopdes lain dalam radius yang sama
         other_kopdes_stok = query stok dengan:
           - komoditas sama, grade ≥ spec
           - kopdes_id berbeda dari kopdes yang sudah dicoba
           - jarak Kopdes ke delivery_point ≤ rfq.radius_km
         
         JIKA other_kopdes_stok ada:
            // Tambahkan stok dari Kopdes lain
            UNTUK setiap stok_other dalam other_kopdes_stok:
               JIKA total + stok_other.quantity_kg ≥ rfq.moq_kg:
                  needed = rfq.moq_kg - total
                  selected_stok.append({stok_other.stok_id, allocated_kg: needed})
                  total = rfq.moq_kg
                  BREAK
               JIKA TIDAK:
                  selected_stok.append({stok_other.stok_id, allocated_kg: stok_other.quantity_kg})
                  total += stok_other.stok_other.quantity_kg
            
            JIKA total ≥ rfq.moq_kg:
               // MATCH dengan pooling!
               matches.append({
                 rfq_id: rfq.rfq_id,
                 kopdes_id: [stok[0].kopdes_id, stok_other[0].kopdes_id],  // multi-Kopdes
                 total_matched_kg: total,
                 percentage: (total / rfq.moq_kg × 100),
                 stok_ids: selected_stok
               })
         
         JIKA TIDAK (tetap kurang):
            // Tidak ada match untuk RFQ ini
            // Biarkan RFQ tetap 'open', coba lagi besok
            // ATAU tawarkan partial-fill ke buyer (opsi tambahan)
   
   d. Setelah semua RFQ diproses:
      COMMIT;
   RETURN matches[]
```

**Kompleksitas:** O(R × S × log S) — R = jumlah RFQ, S = jumlah stok. Untuk MVP dengan < 1000 stok dan < 100 RFQ, greedy sudah cukup.

**Catatan implementasi:**
- Pooling: buat flag `is_pooling` pada PO untuk menandai multi-Kopdes
- Jika pooling, split payment & logistik antar Kopdes
- Untuk MVP: cukup pooling 2 Kopdes. Multilateral pooling (>2) untuk roadmap.

---

## Algoritma B: Mesin Harga Acuan Transparan (Producer-Price-First)

**Tujuan:** Menampilkan harga acuan yang bisa dipertanggungjawabkan ke petani.

**Input:**
- `komoditas_id`: komoditas yang dicari harganya
- `region`: provinsi/kabupaten petani
- `date`: tanggal query (default: hari ini)

**Output:**
- Harga per unit (Rp/kg)
- Rentang harga (low, high)
- Sumber data (BPS/Bapanas/PIHPS/Fallback)
- Tanggal data (penanda kebasian)
- Label estimasi (jika fallback)

```
ALGORITMA B:

FUNGSI getPrice(komoditas_id, region, date):

   // STEP 1: Cek cache (Redis dulu, lalu PostgreSQL)
   cached = REDIS.GET(`price:${komoditas_id}:${region}:${date}`)
   JIKA cached ≠ null:
      RETURN JSON.parse(cached)
   
   db_result = DB.query(
     'SELECT * FROM price_cache WHERE komoditas_id = $1 AND region = $2 ORDER BY data_date DESC LIMIT 1',
     [komoditas_id, region]
   )
   
   JIKA db_result ≠ null AND db_result.data_date dalam 7 hari terakhir:
      // STEP 1a: Cache hit — data masih segar
      result = {
        price: db_result.price_per_unit,
        range: { low: db_result.price_range_low, high: db_result.price_range_high },
        source: db_result.source,
        data_date: db_result.data_date,
        is_estimate: db_result.is_estimate
      }
      REDIS.SET(`price:${komoditas_id}:${region}:${date}`, JSON.stringify(result), 'EX', 3600)
      RETURN result
   
   // STEP 2: Cache miss — fetch dari sumber eksternal (PRODUCER-PRICE-FIRST)
   TRY:
      // 2a. Coba BPS (anchor utama — tapi terbatas ke gabah/padi)
      JIKA komoditas = 'gabah' OR 'padi':
         bps_data = FETCH(`https://webapi.bps.go.id/v1/data?komoditas=${komoditas_id}&region=${region}`)
         JIKA bps_data valid:
            result = {
              price: bps_data.price_producer,
              range: null,  // BPS tidak menyediakan range
              source: 'bps',
              data_date: bps_data.data_date,
              is_estimate: false
            }
            SAVE_TO_CACHE(result)
            RETURN result
      
      // 2b. Coba Bapanas (lapisan harian — multi-komoditas)
      bapanas_data = SCRAPE('https://panelharga.badanpangan.go.id/...')
      // Note: Bapanas tidak punya API resmi. Scrape dashboard.
      JIKA bapanas_data valid:
         result = {
           price: bapanas_data.price_producer,
           range: { low: bapanas_data.price_low, high: bapanas_data.price_high },
           source: 'bapanas',
           data_date: bapanas_data.data_date,
           is_estimate: false
         }
         SAVE_TO_CACHE(result)
         RETURN result
   
   // STEP 3: Fallback — harga produsen tidak tersedia
   CATCH:
      // 3a. Cek harga grosir dari PIHPS
      grosir_data = getGrosirPrice(komoditas_id, region)
      JIKA grosir_data valid:
         // Formula: harga_grosir - (logistik + sortir + margin_kopdes)
         estimated_price = grosir_data.price - estimateLogisticsCost(komoditas_id, region, 100) // per kg
         result = {
           price: estimated_price,
           range: { low: estimated_price * 0.9, high: estimated_price * 1.1 },
           source: 'fallback',
           data_date: grosir_data.data_date,
           is_estimate: true,  // TANDAI SEBAGAI ESTIMASI!
           fallback_formula: `harga_grosir(${grosir_data.price}) - logistik(est)`
         }
         SAVE_TO_CACHE(result)
         RETURN result
      
      // 3b. Tidak ada data sama sekali
      RETURN {
        price: null,
        error: 'DATA_UNAVAILABLE',
        message: 'Harga acuan tidak tersedia untuk komoditas ini. Gunakan harga tawar manual.'
      }

FUNGSI estimateLogisticsCost(komoditas_id, region, distance_km):
   // Estimasi biaya logistik per kg
   // Komponen: transport (RpXXX/km/kg) + sortir (RpXXX/kg) + susut (X%)
   // Untuk MVP: gunakan konstanta default per komoditas
   defaults = {
     'kopi': { transport: 1500, sortir: 1000, gudang: 500, susut: 1000 },
     'padi':  { transport: 100,  sortir: 0,    gudang: 50,  susut: 50 },
     'singkong': { transport: 200, sortir: 0, gudang: 50, susut: 50 }
   }
   d = defaults[getKomoditasCategory(komoditas_id)]
   RETURN d.transport + d.sortir + d.gudang + d.susut

FUNGSI SAVE_TO_CACHE(result):
   DB.query(
     'INSERT INTO price_cache (...) VALUES (...) ON CONFLICT UPDATE',
     [result]
   )
   REDIS.SET(`price:${komoditas_id}:${region}:${date}`, JSON.stringify(result), 'EX', 3600)
```

**Aturan tampilan ke user:**
- Jika source = 'bps' atau 'bapanas': tampilkan harga + tanggal + range (jika ada)
- Jika source = 'fallback': tampilkan harga + **label "ESTIMASI"** + penjelasan formula
- Jika error = 'DATA_UNAVAILABLE': tampilkan "Harga acuan tidak tersedia. Hubungi operator."
- Selalu tampilkan `data_date` sebagai penanda kebasian data

**Cache strategy:**
- Redis TTL: 1 jam untuk harga harian (Bapanas), 24 jam untuk harga bulanan (BPS)
- PostgreSQL: historical price data untuk analisis tren + fallback saat API down
- Jika API gagal: gunakan data cache terakhir, TAPI tampilkan warning "Data terakhir: [tanggal] — mungkin basi"

---

*Kedua algoritma harus diimplementasikan sebagai pure functions (tanpa side effects selain DB read). Unit-testable.*
