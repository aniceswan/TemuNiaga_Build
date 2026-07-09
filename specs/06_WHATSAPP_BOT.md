# 06 — WhatsApp Bot Specification

> **Library:** Baileys (Node.js, unofficial WhatsApp Web API). Untuk MVP. Production: migrasi ke WhatsApp Cloud API.
> **Setup:** Pairing via QR code. Session disimpan di PostgreSQL.

## Inisialisasi

```typescript
// src/modules/whatsapp/bot.ts
import { makeWASocket, useMultiFileAuthState, DisconnectReason } from '@whiskeysockets/baileys';

async function startBot(kopdesId: string) {
  const session = await getSession(kopdesId);  // dari DB: whatsapp_sessions
  const sock = makeWASocket({
    auth: session.session_data || {},
    printQRInTerminal: true,     // untuk pairing awal
    browser: ['TemuNiaga', 'Chrome', '1.0.0']
  });

  sock.ev.on('creds.update', async (creds) => {
    await saveSession(kopdesId, creds);  // simpan ke whatsapp_sessions.session_data
  });

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      // Save QR untuk ditampilkan di dashboard pairing
      await saveQR(kopdesId, qr);
      await updateSessionStatus(kopdesId, 'connecting');
    }
    if (connection === 'open') {
      await updateSessionStatus(kopdesId, 'connected');
    }
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) await startBot(kopdesId);
      else await updateSessionStatus(kopdesId, 'disconnected');
    }
  });

  return sock;
}
```

## Message Handler

```typescript
sock.ev.on('messages.upsert', async (msg) => {
  const message = msg.messages[0];
  if (!message.key.fromMe && message.message) {
    const from = message.key.remoteJid;  // nomor pengirim
    const body = getMessageBody(message);  // ekstrak teks
    const type = getMessageType(message);  // text | voice | button_response
    
    // 1. Cek apakah nomor terdaftar
    const user = await findUserByPhone(from);
    if (!user) {
      await sock.sendMessage(from, {
        text: 'Anda belum terdaftar. Silakan daftar melalui web temuniaga.app atau datang langsung ke Koperasi Desa Anda.'
      });
      return;
    }

    // 2. Intent classification
    const intent = await classifyIntent(body, user.id);
    
    // 3. Handle by intent
    switch (intent) {
      case 'cek_harga':
        await handleCekHarga(sock, from, user);
        break;
      case 'lapor_pasokan':
        await handleLaporPasokan(sock, from, user, body);
        break;
      case 'status_bayar':
        await handleStatusBayar(sock, from, user);
        break;
      case 'shu':
        await handleShu(sock, from, user);
        break;
      case 'unknown':
        await sock.sendMessage(from, {
          text: 'Maaf, saya hanya bisa menjawab tentang:\n- Cek harga komoditas\n- Lapor pasokan\n- Status pembayaran\n- SHU Anda\n\nKetik *menu* untuk pilihan.'
        });
        break;
    }
    
    // 4. Log
    await logChat(user.id, user.kopdes_id, 'incoming', type, body, intent);
  }
});
```

## Quick-Reply Menu (Button Template)

```typescript
async function sendMainMenu(sock, jid) {
  await sock.sendMessage(jid, {
    text: 'Pilih layanan:',
    footer: 'TemuNiaga - Koperasi Desa Anda',
    templateButtons: [
      { index: 1, quickReplyButton: { displayText: '💰 Cek Harga', id: 'menu:harga' } },
      { index: 2, quickReplyButton: { displayText: '📋 Lapor Pasokan', id: 'menu:lapor' } },
      { index: 3, quickReplyButton: { displayText: '📦 Status Bayar', id: 'menu:status' } },
      { index: 4, quickReplyButton: { displayText: '🏦 SHU Saya', id: 'menu:shu' } },
      { index: 5, quickReplyButton: { displayText: '📞 Hubungi Operator', id: 'menu:operator' } },
    ]
  });
}
```

## Flow Per Intent

### Intent: `cek_harga`
```
1. Extract entity: komoditas dari pesan user
2. RAG query: price_cache WHERE komoditas + region user
3. Format: "Harga [komoditas] [grade] di [region] hari ini Rp[price]/kg. 
   Rentang: Rp[low]-Rp[high]. Sumber: [source], [data_date]."
4. Jika ada stok terbaru user: "Stok terakhir Anda: [kg] kg grade [grade], 
   harga beli Rp[buy_price]/kg."
5. Jika harga fallback/estimasi: tambah label "(ESTIMASI)"
```

### Intent: `lapor_pasokan`
```
1. User klik "Lapor Pasokan" atau ketik variasi
2. Bot balas: "Silakan ketik: [komoditas] [jumlah kg] [grade] [siap tanggal]"
   Contoh: "Kopi ceri 200 A 15 Juli 2026"
3. Entity extraction: komoditas, kg, grade, ready_date
4. Validasi: komoditas terdaftar? kg > 0? grade A/B/C?
5. Jika valid: INSERT stok (status='reported')
6. Bot balas: "Tercatat. Estimasi 200 kg kopi ceri grade A siap 15 Juli. 
   Harga acuan hari ini: Rp6.900/kg. Silakan setor ke Kopdes."
```

### Intent: `status_bayar`
```
1. Query payments WHERE to_user_id = user.id, type IN ('farmer_payout', 'farmer_talangan')
2. ORDER BY created_at DESC LIMIT 5
3. Bot balas:
   "📦 Status Pembayaran Anda:
   1. 15 Jul: 200 kg kopi A — Rp1.380.000 ✅ LUNAS
   2. 10 Jul: 150 kg kopi B — Rp1.080.000 ✅ LUNAS
   3. 5 Jul: 100 kg kopi C — Rp600.000 ⏳ PROSES"
```

### Intent: `shu`
```
1. Query shu WHERE farmer_id = user.id, ORDER BY periode_end DESC LIMIT 1
2. Bot balas:
   "🏦 SHU Anda Periode Jan-Jun 2026: Rp2.392.000
   Total transaksi: 800 kg senilai Rp5.520.000
   Status: Sudah dibagikan ✅"
```

## Voice Note Handling

```typescript
if (type === 'voice' || type === 'audio') {
  // 1. Download audio dari WhatsApp
  const audioBuffer = await downloadMedia(message);
  
  // 2. STT via voice module
  const { text, confidence } = await transcribeAudio(audioBuffer);
  
  // 3. If confidence < 0.7: balas "Maaf, tidak dapat memahami. Silakan ketik ulang atau gunakan menu."
  if (confidence < 0.7) {
    await sock.sendMessage(from, { text: 'Maaf, suara kurang jelas. Silakan ketik pesan atau gunakan tombol di bawah.' });
    return;
  }
  
  // 4. Process text as normal
  const intent = await classifyIntent(text, user.id);
  // ... handle intent
  
  // 5. TTS reply
  const audioReply = await textToSpeech(replyText);
  await sock.sendMessage(from, { audio: audioReply, mimetype: 'audio/mp4' });
}
```

## Session Management

```sql
-- Simpan session untuk survive restart
UPDATE whatsapp_sessions 
SET session_data = $1, status = 'connected', connected_at = now()
WHERE kopdes_id = $2;

-- Cek status semua Kopdes
SELECT kopdes_id, status, phone_number, 
       EXTRACT(EPOCH FROM (now() - connected_at)) AS seconds_since_connected
FROM whatsapp_sessions;
```

## Anti-Spam & Gate

```typescript
// Gate: hanya nomor terdaftar yang bisa transaksi
async function gateCheck(jid: string): Promise<User | null> {
  const phone = jid.replace('@s.whatsapp.net', '');
  const user = await db('users').where({ phone }).first();
  if (!user || user.role !== 'farmer') return null;
  return user;
}

// Rate limit: max 10 msg/menit per user
async function rateLimit(userId: string): Promise<boolean> {
  const count = await db('chat_logs')
    .where({ user_id: userId })
    .where('created_at', '>', new Date(Date.now() - 60000))
    .count();
  return parseInt(count[0].count) < 10;
}
```

---

*WhatsApp bot adalah primary interface untuk petani. Respon time target: < 3 detik (intent + RAG + LLM).*
