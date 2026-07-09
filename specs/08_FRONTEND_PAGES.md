# 08 — Frontend Pages & Components

> **Framework:** React 18 + Vite. **Styling:** Tailwind CSS. **State:** React Query (server state) + Context (auth).
> **MVP:** 6 halaman. Mobile-responsive. Bahasa Indonesia.

---

## Halaman 1: Login `/login`

```
[Logo TemuNiaga]
[Pilih Peran: Operator | Buyer | Admin]
[Input: Username] [Input: Password]
[Tombol: MASUK]
[Link: Lupa password?]
```

## Halaman 2: Dashboard Operator `/operator`

```
┌──────────────────────────────────────────────────────┐
│ TEMUNIAGA                    [Operator] [Logout]     │
├──────────────────────────────────────────────────────┤
│ Kopdes Sukamaju Raya    │ Kas Talangan: Rp12.000.000 │
├──────────┬──────────────┼──────────┬────────────────┤
│ Antrean  │ Stok Gudang  │ RFQ Aktif│ SHU Periode    │
│ 7        │ 12 lot       │ 3        │ Rp449.000.000  │
├──────────┴──────────────┴──────────┴────────────────┤
│ [Tab: ANTREAN SETOR] [Tab: PO AKTIF] [Tab: STOK]    │
├──────────────────────────────────────────────────────┤
│ Tabel Antrean Setor:                                 │
│ Anggota    │Komoditas│Estimasi│Grade│Harga Acuan│Aksi│
│ Surya      │Kopi Ceri│200 kg  │  A  │Rp6.900/kg │[G] │
│ Wayan      │Kopi Ceri│150 kg  │  B  │Rp6.200/kg │[G] │
│ Ni Luh     │Kopi Ceri│ 80 kg  │  C  │Rp5.500/kg │[G] │
│                                                    │
│ [G] = tombol GRADING → popup form:                  │
│   Grade: [A/B/C]  Actual KG: [...]  Harga: [auto]  │
│   Catatan: [...]  Foto: [upload]                    │
│   [SIMPAN & BAYAR]                                  │
└──────────────────────────────────────────────────────┘
```

## Halaman 3: Dashboard Buyer `/buyer`

```
┌──────────────────────────────────────────────────────┐
│ TEMUNIAGA                    [PT Indofood] [Logout]  │
├──────────────────────────────────────────────────────┤
│ [Tab: RFQ SAYA] [Tab: PO] [Tab: PASANG RFQ BARU]    │
├──────────────────────────────────────────────────────┤
│ RFQ Aktif:                                           │
│ RFQ-0042  Kopi Ceri A  5.000kg  Rp9.000/kg  ⏳ open │
│ RFQ-0041  Kopi Ceri A  3.000kg  Rp8.500/kg  ✅ match│
│                                                      │
│ PASANG RFQ BARU (form):                              │
│ Komoditas: [dropdown]                                │
│ Min. Grade: [A/B/C]                                  │
│ MOQ (kg): [...]                                      │
│ Harga Tawaran (Rp/kg): [...]                         │
│ Tenggat: [date picker]                               │
│ Titik Kirim: [...]    Radius: [...] km               │
│ [PASANG RFQ]                                         │
│                                                      │
│ PO Aktif:                                            │
│ PO-0101  5.000kg Kopi A  Rp45.000.000  🚚 shipped   │
│   [LIHAT DETAIL] [TERIMA] [TOLAK]                    │
└──────────────────────────────────────────────────────┘
```

## Halaman 4: Detail PO `/po/:id`

```
┌──────────────────────────────────────────────────────┐
│ PO-0101 — Status: 🚚 SHIPPED                         │
│ Buyer: PT Indofood  │ Kopdes: Solok Raya             │
│ Komoditas: Kopi Ceri Arabica  Grade: A               │
│ Quantity: 5.000 kg  │  Unit Price: Rp9.000/kg        │
│ Total: Rp45.000.000 │  Toleransi: min 80% A          │
│                                                      │
│ Timeline:                                            │
│ ███ drafted → ███ confirmed → ███ shipped → ░░ delivered│
│                                                      │
│ Items:                                               │
│ ┌─ Lot #1  3.200 kg  Grade A  dari Kopdes Solok     │
│ └─ Lot #2  2.100 kg  Grade A  dari Kopdes Tanjung   │
│                                                      │
│ Logistik: Kopdes antar, Driver: Ahmad                │
│                                                      │
│ [TERIMA BARANG]  [TOLAK BARANG]                      │
└──────────────────────────────────────────────────────┘
```

## Halaman 5: Admin Panel `/admin`

```
┌──────────────────────────────────────────────────────┐
│ ADMIN PANEL                                          │
├──────────────────────────────────────────────────────┤
│ [Tab: Users] [Tab: Kopdes] [Tab: Metrics]            │
│                                                      │
│ Users:                                               │
│ Search: [...]  Filter: [role dropdown]               │
│ Nama      │Role    │Status    │Kopdes      │Aksi     │
│ Ahmad     │farmer  │verified  │Solok Raya  │[Edit]   │
│ PT Indo   │buyer   │pending   │-           │[Verify] │
│                                                      │
│ Verify Buyer:                                        │
│ [Approve] [Reject] [Request Docs]                    │
└──────────────────────────────────────────────────────┘
```

## Halaman 6: Pairing WhatsApp `/admin/wa-pairing`

```
┌──────────────────────────────────────────────────────┐
│ WHATSAPP PAIRING                                     │
│                                                      │
│ Kopdes: [dropdown pilih Kopdes]                      │
│ Status: disconnected                                 │
│                                                      │
│ [QR Code Image]                                      │
│ Scan dengan WhatsApp di HP Kopdes.                   │
│ QR expires in: 45 detik                              │
│                                                      │
│ Setelah connect:                                     │
│ Status: ✅ connected — nomor 6281234567890            │
│ Uji kirim: [Kirim Test Message]                      │
└──────────────────────────────────────────────────────┘
```

## Shared Components

### `PriceDisplay`
```tsx
<PriceDisplay komoditas="Kopi Ceri" region="Solok" />
// Render: "Rp6.900/kg (BPS, 30 Jun 2026) ±Rp400"
// Jika fallback: "Rp6.500/kg ESTIMASI (grosir - biaya)"
```

### `StatusBadge`
```tsx
<StatusBadge status="shipped" />
// Render: badge hijau dengan teks "Dikirim"
```

### `StateTimeline`
```tsx
<StateTimeline states={['draft','confirmed','shipped','delivered']} current="shipped" />
// Render: progress bar horizontal
```

### `RFQForm`
```tsx
<RFQForm onSubmit={handlePostRFQ} />
// Form komplit dengan validasi: komoditas, grade, MOQ, harga, deadline, delivery
```

### `GradingModal`
```tsx
<GradingModal stokId={id} onSubmit={handleGrade} />
// Popup untuk operator: grade dropdown, actual_kg input, notes, foto upload
```

## Route Structure

```typescript
const routes = [
  { path: '/login',              component: LoginPage,         public: true },
  { path: '/operator',           component: OperatorDashboard,  role: 'operator' },
  { path: '/operator/stok',      component: StokPage,           role: 'operator' },
  { path: '/operator/po',        component: PoListPage,         role: 'operator' },
  { path: '/buyer',              component: BuyerDashboard,     role: 'buyer' },
  { path: '/buyer/rfq',          component: RfqPage,            role: 'buyer' },
  { path: '/po/:id',             component: PoDetailPage,       role: 'operator|buyer' },
  { path: '/admin',              component: AdminPage,          role: 'admin' },
  { path: '/admin/wa-pairing',   component: WaPairingPage,      role: 'admin' },
];
```

## Mobile Responsiveness

- Semua halaman responsive: Tailwind `sm:` breakpoints
- Dashboard: 4 stat cards stacked vertical di mobile, grid-4 di desktop
- Tabel: horizontal scroll di mobile
- WA bot: primary interface untuk mobile, web adalah secondary

---

*Halaman web digunakan oleh operator Kopdes dan buyer. Petani menggunakan WhatsApp bot. Web dibangun dengan React + Vite + Tailwind.*
