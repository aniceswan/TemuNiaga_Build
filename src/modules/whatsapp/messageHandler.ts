import { db } from '../../config/database';
import { config } from '../../config/env';

interface ChatMessage {
  from: string;
  body: string;
  type: 'text' | 'voice' | 'button_response';
  timestamp: string;
}

const MENU_TEXT = `📋 *MENU TEMUNIAGA*
Pilih layanan:

1️⃣ Cek Harga — ketik: *harga [komoditas]*
   Contoh: harga kopi

2️⃣ Lapor Pasokan — ketik: *lapor [komoditas] [kg] [grade]*
   Contoh: lapor kopi 200 A

3️⃣ Status Bayar — ketik: *status*

4️⃣ SHU Saya — ketik: *shu*

5️⃣ Bantuan — ketik: *bantuan*`;

const HELP_TEXT = `🤖 *Bantuan TemuNiaga*

Saya asisten koperasi desa Anda. Saya bisa:
- Cek harga acuan komoditas dari BPS
- Catat laporan pasokan panen
- Cek status pembayaran
- Tampilkan SHU Anda

*PENTING:* Saya hanya menjawab berdasarkan data yang ada di sistem. Jika ada pertanyaan di luar itu, ketik *operator* untuk menghubungi petugas Kopdes.`;

/**
 * Classify user message intent using keyword matching (no AI needed).
 * Falls back to Gemini API if GEMINI_API_KEY is configured.
 */
export function classifyIntent(text: string): string {
  const lower = text.toLowerCase();

  if (/\b(harga|price|berapa|cek)\b/.test(lower)) return 'cek_harga';
  if (/\b(lapor|pasokan|panen|setor)\b/.test(lower)) return 'lapor_pasokan';
  if (/\b(status|bayar|pembayaran|transfer|talangan)\b/.test(lower)) return 'status_bayar';
  if (/\b(shu|bagi hasil|sisa hasil)\b/.test(lower)) return 'shu';
  if (/\b(bantuan|help|menu|perintah)\b/.test(lower)) return 'menu';
  if (/\b(operator|petugas|admin)\b/.test(lower)) return 'operator';
  if (/\b(ya|setuju|ok|oke|deal)\b/.test(lower)) return 'confirm_setuju';

  return 'unknown';
}

/**
 * Main message handler. Called from WhatsApp webhook.
 */
export async function handleMessage(msg: ChatMessage): Promise<string> {
  const phone = msg.from.replace(/@.*$/, '');
  
  const user = await db('users').where({ phone }).first();
  if (!user) {
    return `Anda belum terdaftar di sistem TemuNiaga.\nSilakan daftar melalui: temuniaga.app/daftar\nAtau datang langsung ke Koperasi Desa Anda.\n\n*Butuh bantuan?* Hubungi operator Kopdes.`;
  }

  const intent = classifyIntent(msg.body);

  switch (intent) {
    case 'menu':
      return MENU_TEXT;

    case 'bantuan':
      return HELP_TEXT;

    case 'cek_harga':
      return await handleCekHarga(user);
    
    case 'lapor_pasokan':
      return await handleLaporPasokan(user, msg.body);
    
    case 'status_bayar':
      return await handleStatusBayar(user);
    
    case 'shu':
      return await handleShu(user);
    
    case 'operator':
      return `📞 Hubungi operator Kopdes Anda:\n${user.kopdes_id ? 'Operator tersedia di dashboard Kopdes.' : 'Silakan datang ke kantor Kopdes.'}`;
    
    default:
      return `Maaf, saya tidak mengerti.\n\n${MENU_TEXT}`;
  }
}

async function handleCekHarga(user: any): Promise<string> {
  const prices = await db('price_cache')
    .join('komoditas', 'price_cache.komoditas_id', 'komoditas.id')
    .orderBy('price_cache.data_date', 'desc')
    .limit(5)
    .select('komoditas.name as komoditas', 'price_cache.price_per_unit', 'price_cache.source', 'price_cache.data_date', 'price_cache.is_estimate', 'price_cache.region');

  if (prices.length === 0) {
    return '⚠️ Data harga belum tersedia. Coba lagi nanti atau hubungi operator.';
  }

  let reply = '💰 *HARGA ACUAN KOMODITAS*\n\n';
  for (const p of prices) {
    const estimate = p.is_estimate ? ' ⚠️ ESTIMASI' : '';
    reply += `• *${p.komoditas}*: Rp${Number(p.price_per_unit).toLocaleString('id-ID')}/kg\n`;
    reply += `  Sumber: ${p.source.toUpperCase()} | ${p.data_date}${estimate}\n`;
  }
  reply += `\n_Lihat juga dashboard untuk harga lebih detail._`;
  return reply;
}

async function handleLaporPasokan(user: any, body: string): Promise<string> {
  const match = body.match(/lapor\s+(\w+)\s+(\d+)\s*([ABCabc])?/i);
  if (!match) {
    return 'Format: *lapor [komoditas] [jumlah kg] [grade]*\nContoh: *lapor kopi 200 A*\n\nGrade opsional (A, B, atau C)';
  }

  const komoditasName = match[1].toLowerCase();
  const kg = parseInt(match[2]);
  const gradeEstimate = (match[3] || '').toUpperCase();

  if (kg <= 0) return '⚠️ Jumlah kg harus lebih dari 0.';

  const komoditas = await db('komoditas').whereRaw('LOWER(name) LIKE ?', [`%${komoditasName}%`]).first();
  if (!komoditas) return `⚠️ Komoditas "${komoditasName}" tidak ditemukan. Coba: kopi, singkong, gabah.`;

  await db('stok').insert({
    kopdes_id: user.kopdes_id,
    farmer_id: user.id,
    komoditas_id: komoditas.id,
    estimated_kg: kg,
    grade_estimate: gradeEstimate || null,
    status: 'reported',
    reported_at: new Date(),
  });

  const price = await db('price_cache')
    .where({ komoditas_id: komoditas.id })
    .orderBy('data_date', 'desc')
    .first();

  let reply = `✅ *PASOKAN TERCATAT*\n\n`;
  reply += `Komoditas: ${komoditas.name}\n`;
  reply += `Estimasi: ${kg} kg${gradeEstimate ? ` grade ${gradeEstimate}` : ''}\n`;
  if (price) {
    reply += `Harga acuan: Rp${Number(price.price_per_unit).toLocaleString('id-ID')}/kg\n`;
    reply += `Sumber: ${price.source.toUpperCase()} | ${price.data_date}\n`;
  }
  reply += `\n_Silakan setor fisik ke gudang Kopdes untuk grading._`;
  return reply;
}

async function handleStatusBayar(user: any): Promise<string> {
  const payments = await db('payments')
    .where({ to_user_id: user.id })
    .whereIn('type', ['farmer_payout', 'farmer_talangan'])
    .join('stok', 'payments.stok_id', 'stok.id')
    .join('komoditas', 'stok.komoditas_id', 'komoditas.id')
    .orderBy('payments.created_at', 'desc')
    .limit(5)
    .select('payments.amount', 'payments.status', 'payments.created_at', 'komoditas.name as komoditas', 'stok.quantity_kg');

  if (payments.length === 0) {
    return '📭 Belum ada riwayat pembayaran.';
  }

  let reply = '📦 *STATUS PEMBAYARAN*\n\n';
  for (const p of payments) {
    const icon = p.status === 'completed' ? '✅' : '⏳';
    reply += `${icon} ${p.komoditas} ${p.quantity_kg}kg — Rp${Number(p.amount).toLocaleString('id-ID')} — ${p.status}\n`;
  }
  return reply;
}

async function handleShu(user: any): Promise<string> {
  const shu = await db('shu')
    .where({ farmer_id: user.id })
    .orderBy('periode_end', 'desc')
    .first();

  if (!shu) {
    return '📭 Belum ada SHU untuk periode terbaru. SHU dihitung setiap akhir periode.';
  }

  return `🏦 *SHU ANDA*\n\nPeriode: ${shu.periode_start} s/d ${shu.periode_end}\nTotal Transaksi: Rp${Number(shu.total_transaksi).toLocaleString('id-ID')}\nSHU Diterima: *Rp${Number(shu.total_shu).toLocaleString('id-ID')}*\nStatus: ${shu.status}`;
}
