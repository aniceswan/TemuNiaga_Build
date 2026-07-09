# 07 — Voice Bot Pipeline

> **Pipeline:** Speech → Text → Intent → RAG → LLM → Text → Speech
> **Target:** Petani sangat kuno yang tidak bisa baca/tulis. Cukup bicara bahasa Indonesia sehari-hari.

## Pipeline

```
[🎤 Audio Input] → [STT: Whisper API] → [🧠 Intent Classifier] → [📊 RAG: Query DB]
                                                            ↓
[🔊 Audio Output] ← [🗣️ TTS: ElevenLabs/Google] ← [🤖 LLM: Format Jawaban]
```

## STT: Speech-to-Text

**Pilihan:**
| Opsi | Biaya | Akurasi | Latensi |
|---|---|---|---|
| OpenAI Whisper API | $0.006/menit | Sangat tinggi (95%+) | 2-5 detik |
| Vosk (offline) | Gratis | Sedang (85%+) | < 1 detik |
| Google Speech-to-Text | $0.006/15 detik | Tinggi (92%+) | 1-3 detik |

**Target: Google Cloud Speech-to-Text** — gratis 60 menit/bulan. 1 API key untuk STT + TTS.

```typescript
async function transcribeAudio(audioBuffer: Buffer): Promise<{ text: string; confidence: number }> {
  const formData = new FormData();
  formData.append('file', audioBuffer, 'audio.ogg');
  formData.append('model', 'whisper-1');
  formData.append('language', 'id');  // Bahasa Indonesia
  
  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${process.env.OPENAI_API_KEY}` },
    body: formData
  });
  
  const result = await response.json();
  // result = { text: "Berapa harga kopi saya hari ini?", ... }
  // Note: Whisper tidak mengembalikan confidence score langusng.
  // Gunakan heuristik: panjang teks vs durasi audio sebagai proxy.
  const confidence = estimateConfidence(result.text, audioDuration);
  return { text: result.text, confidence };
}
```

## Intent Classifier

Sama dengan WA bot — gunakan LLM untuk klasifikasi.

```typescript
const INTENT_SYSTEM_PROMPT = `Klasifikasikan pesan petani berikut ke salah satu intent:
- cek_harga: bertanya tentang harga komoditas
- lapor_pasokan: melaporkan hasil panen yang siap dijual
- status_bayar: menanyakan status pembayaran
- shu: menanyakan SHU / bagi hasil
- unknown: tidak termasuk di atas

Output: hanya nama intent, tanpa penjelasan.`;

async function classifyIntent(text: string): Promise<string> {
  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',  // model kecil, cepat, murah
    messages: [
      { role: 'system', content: INTENT_SYSTEM_PROMPT },
      { role: 'user', content: text }
    ],
    temperature: 0,
    max_tokens: 10
  });
  return response.choices[0].message.content.trim();
}
```

## RAG Engine

```typescript
interface RAGContext {
  prices: PriceData[];      // Dari price_cache
  stok: StokData[];         // Dari stok (milik petani)
  payments: PaymentData[];  // Dari payments (milik petani)
  shu: ShuData | null;      // Dari shu (milik petani, periode terbaru)
}

async function buildRAGContext(userId: string, intent: string): Promise<RAGContext> {
  const user = await db('users').where({ id: userId }).first();
  const kopdes = await db('kopdes').where({ id: user.kopdes_id }).first();
  
  const context: RAGContext = { prices: [], stok: [], payments: [], shu: null };
  
  if (intent === 'cek_harga') {
    context.prices = await db('price_cache')
      .where('data_date', '>=', new Date(Date.now() - 7 * 86400000))
      .orderBy('data_date', 'desc')
      .limit(5);
    context.stok = await db('stok')
      .where({ farmer_id: userId })
      .whereIn('status', ['paid', 'in_warehouse'])
      .orderBy('paid_at', 'desc')
      .limit(3);
  }
  
  if (intent === 'status_bayar') {
    context.payments = await db('payments')
      .where({ to_user_id: userId })
      .whereIn('type', ['farmer_payout', 'farmer_talangan'])
      .orderBy('created_at', 'desc')
      .limit(5);
  }
  
  if (intent === 'shu') {
    context.shu = await db('shu')
      .where({ farmer_id: userId })
      .orderBy('periode_end', 'desc')
      .first();
  }
  
  return context;
}
```

## LLM Formatter

```typescript
async function formatAnswer(intent: string, question: string, context: RAGContext): Promise<string> {
  const systemPrompt = `Anda adalah asisten koperasi desa. Jawab pertanyaan petani dalam Bahasa Indonesia sederhana.
  
  ATURAN PENTING (near-zero halusinasi):
  1. Jawab HANYA berdasarkan data yang diberikan. 
  2. Jika data tidak cukup, bilang: "Maaf, data tidak tersedia. Hubungi operator Kopdes."
  3. Setiap angka WAJIB sama persis dengan data. JANGAN mengarang.
  4. Sertakan sumber data (BPS/Bapanas) dan tanggal data.
  5. Gunakan bahasa sederhana, seperti bicara ke orang tua.`;
  
  const userPrompt = `Pertanyaan petani: "${question}"
  
  Intent: ${intent}
  Data yang tersedia: ${JSON.stringify(context)}
  
  Jawab pertanyaan petani berdasarkan data di atas.`;

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    temperature: 0.1,
    max_tokens: 300
  });
  
  const answer = response.choices[0].message.content;
  
  // Validasi anti-halusinasi
  if (context.prices.length > 0) {
    const priceInAnswer = extractNumber(answer);  // regex: cari RpXXX
    const dbPrice = context.prices[0].price_per_unit;
    if (priceInAnswer && Math.abs(priceInAnswer - dbPrice) > 100) {
      // Angka di jawaban berbeda > Rp100 dari DB → reject & retry
      return await formatAnswer(intent, question, context);  // retry
    }
  }
  
  return answer;
}
```

## TTS: Text-to-Speech

```typescript
async function textToSpeech(text: string): Promise<Buffer> {
  const response = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'tts-1',
      voice: 'alloy',       // suara natural
      input: text,
      speed: 0.9            // sedikit lebih lambat untuk orang tua
    })
  });
  return Buffer.from(await response.arrayBuffer());
}
```

## Fallback Strategy

```
Level 1: Voice → STT → Intent → RAG → LLM → TTS (full pipeline)
Level 2: Jika STT confidence < 0.7 → fallback ke teks: "Silakan ketik pesan"
Level 3: Jika intent = 'unknown' → fallback ke quick-reply button menu
Level 4: Jika LLM gagal/error → balas: "Maaf, terjadi gangguan. Hubungi operator."
```

---

*Voice bot = fitur inklusivitas. Bukan gimmick. Target: petani >60 tahun yang tidak bisa baca.*
