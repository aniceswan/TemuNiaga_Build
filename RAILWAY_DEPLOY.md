# Deploy via Railway.app (NO SSH, NO VM, NO TERMINAL)

## 1. Daftar Railway
https://railway.app → Sign in with GitHub

## 2. Klik "New Project" → "Deploy from GitHub repo"
Pilih: aniceswan/TemuNiaga_Build

## 3. Tambah Database
Di dashboard proyek → klik "+ New" → pilih "Database" → pilih "PostgreSQL"
Railway otomatis kasih DATABASE_URL

## 4. Isi Environment Variables
Di tab "Variables", tambahkan:
```
GEMINI_API_KEY=...
JWT_SECRET=random-string-32-karakter
PORT=3000
NODE_ENV=production
LOG_LEVEL=info
SEED_ON_START=true
```

## 5. Deploy
Railway auto-detect `package.json` → auto `npm install` → auto `npm run build` → auto start.
Portnya kasih domain gratis: `temuniaga.up.railway.app`

Selesai. 5 menit. Tanpa terminal. Tanpa SSH. Tanpa apt-get.
