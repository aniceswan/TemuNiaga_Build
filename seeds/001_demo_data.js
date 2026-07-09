const bcrypt = require('bcryptjs');

exports.seed = async function(knex) {
  const hash = await bcrypt.hash('demo123', 10);

  const kopdes = await knex('kopdes').insert([
    { name: 'Kopdes Solok Raya', village: 'Tanjung Alam', province: 'Sumatera Barat', lat: -1.05, lng: 100.85 },
  ]).returning('*');

  const komoditas = await knex('komoditas').insert([
    { name: 'Kopi Ceri Arabica', category: 'perkebunan', unit: 'kg', price_source: 'bapanas' },
    { name: 'Singkong Mentah', category: 'pertanian', unit: 'kg', price_source: 'bps' },
    { name: 'Gabah Kering Panen', category: 'pertanian', unit: 'kg', price_source: 'bps' },
  ]).returning('*');

  await knex('grades').insert([
    { komoditas_id: komoditas[0].id, code: 'A', description: 'Biji merah, kadar air <13%', price_multiplier: 1.00 },
    { komoditas_id: komoditas[0].id, code: 'B', description: 'Biji merah campur, kadar air 13-15%', price_multiplier: 0.85 },
    { komoditas_id: komoditas[0].id, code: 'C', description: 'Biji campur, kadar air >15%', price_multiplier: 0.70 },
    { komoditas_id: komoditas[1].id, code: 'A', description: 'Segar, bebas hama', price_multiplier: 1.00 },
    { komoditas_id: komoditas[1].id, code: 'B', description: 'Diameter 3-5cm', price_multiplier: 0.80 },
    { komoditas_id: komoditas[2].id, code: 'A', description: 'Kadar air <14%, bersih', price_multiplier: 1.00 },
  ]);

  const users = await knex('users').insert([
    { phone: '6281234567890', name: 'Ahmad Fauzi', role: 'operator', kopdes_id: kopdes[0].id, password_hash: hash, verification_status: 'verified', payment_type: 'standard' },
    { phone: '6281234567001', name: 'Surya Darma', role: 'farmer', kopdes_id: kopdes[0].id, verification_status: 'verified', payment_type: 'standard' },
    { phone: '6281234567002', name: 'Wayan Suparta', role: 'farmer', kopdes_id: kopdes[0].id, verification_status: 'verified', payment_type: 'standard' },
    { phone: '6281234567003', name: 'Ni Luh Putu', role: 'farmer', kopdes_id: kopdes[0].id, verification_status: 'verified', payment_type: 'standard' },
    { phone: '6281234568001', name: 'PT Indofood CBP', role: 'buyer', password_hash: hash, verification_status: 'verified', payment_type: 'premium' },
    { phone: '6281234568002', name: 'Perum Bulog', role: 'buyer', password_hash: hash, verification_status: 'verified', payment_type: 'standard' },
    { phone: '6281234569001', name: 'Admin TemuNiaga', role: 'admin', password_hash: hash, verification_status: 'verified', payment_type: 'standard' },
  ]).returning('*');

  await knex('stok').insert([
    { kopdes_id: kopdes[0].id, farmer_id: users[1].id, komoditas_id: komoditas[0].id, grade: 'A', quantity_kg: 195.5, estimated_kg: 200, unit_price_buy: 6900, unit_price_ref: 6900, status: 'in_warehouse', reported_at: '2026-07-01', graded_at: '2026-07-02', paid_at: '2026-07-02' },
    { kopdes_id: kopdes[0].id, farmer_id: users[2].id, komoditas_id: komoditas[0].id, grade: 'A', quantity_kg: 210.0, estimated_kg: 220, unit_price_buy: 6900, unit_price_ref: 6900, status: 'in_warehouse', reported_at: '2026-07-01', graded_at: '2026-07-02', paid_at: '2026-07-02' },
    { kopdes_id: kopdes[0].id, farmer_id: users[3].id, komoditas_id: komoditas[0].id, grade: 'A', quantity_kg: 180.0, estimated_kg: 200, unit_price_buy: 6900, unit_price_ref: 6900, status: 'in_warehouse', reported_at: '2026-07-01', graded_at: '2026-07-02', paid_at: '2026-07-02' },
  ]);

  await knex('rfq').insert([
    { buyer_id: users[4].id, komoditas_id: komoditas[0].id, grade_min: 'A', moq_kg: 5000, unit_price_offer: 9000, deadline: '2026-07-15', delivery_point: 'Jl. Raya Padang KM 12, Solok', radius_km: 100, status: 'open' },
  ]);

  await knex('price_cache').insert([
    { komoditas_id: komoditas[0].id, region: 'Sumatera Barat', source: 'bapanas', price_per_unit: 6900, price_range_low: 6500, price_range_high: 7200, is_estimate: false, data_date: '2026-06-30' },
    { komoditas_id: komoditas[0].id, region: 'Sumatera Barat', source: 'bps', price_per_unit: 6800, is_estimate: false, data_date: '2026-05-31' },
    { komoditas_id: komoditas[1].id, region: 'Nasional', source: 'bps', price_per_unit: 1350, is_estimate: false, data_date: '2025-09-09' },
    { komoditas_id: komoditas[2].id, region: 'Nasional', source: 'bps', price_per_unit: 6925, is_estimate: false, data_date: '2026-05-31' },
  ]);
};
