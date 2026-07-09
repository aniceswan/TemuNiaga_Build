# 10 — Environment & Deployment

> **Target:** Demo-ready dalam 1 perintah. Development: localhost. Production: single VPS.

## .env.example

```bash
# ── Database ──
DATABASE_URL=postgresql://temuniaga:temuniaga@localhost:5432/temuniaga

# ── Redis ──
REDIS_URL=redis://localhost:6379

# ── JWT ──
JWT_SECRET=your-256-bit-secret-change-in-production
JWT_EXPIRE_HOURS=24

# ── WhatsApp (Baileys) ──
WA_SESSION_STORE=postgres

# ── AI API ──
OPENAI_API_KEY=sk-xxx
OPENAI_MODEL=gpt-4o-mini

# ── External APIs ──
BPS_API_KEY=xxx                       # Dari webapi.bps.go.id/developer
BPS_API_BASE=https://webapi.bps.go.id/v1

# ── App ──
PORT=3000
NODE_ENV=development
LOG_LEVEL=debug

# ── Demo ──
DEMO_MODE=true                         # Jika true: bypass OTP, auto-fill forms
SEED_ON_START=true                     # Jika true: auto seed database
```

## package.json

```json
{
  "name": "temuniaga",
  "version": "0.1.0",
  "description": "Aplikasi Dagang Koperasi Desa Merah Putih",
  "main": "dist/index.js",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "migrate": "knex migrate:latest",
    "migrate:rollback": "knex migrate:rollback",
    "seed": "knex seed:run",
    "test": "vitest",
    "lint": "eslint src/",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@whiskeysockets/baileys": "^6.7.0",
    "bcrypt": "^5.1.0",
    "bullmq": "^5.0.0",
    "cors": "^2.8.5",
    "express": "^4.18.0",
    "ioredis": "^5.3.0",
    "jsonwebtoken": "^9.0.0",
    "knex": "^3.0.0",
    "openai": "^4.0.0",
    "pg": "^8.11.0",
    "pino": "^8.15.0",
    "zod": "^3.22.0"
  },
  "devDependencies": {
    "@types/express": "^4.17.0",
    "@types/node": "^20.0.0",
    "tsx": "^4.0.0",
    "typescript": "^5.3.0",
    "vitest": "^1.0.0"
  }
}
```

## Prasyarat

| Software | Versi minimal | Cek |
|---|---|---|
| Node.js | 20.x LTS | `node -v` |
| PostgreSQL | 16.x | `psql --version` |
| Redis | 7.x | `redis-cli ping` |
| npm | 10.x | `npm -v` |

## Quick Start (untuk Juri)

```bash
# 1. Clone
git clone https://github.com/aniceswan/TemuNiaga.git
cd TemuNiaga

# 2. Setup environment
cp .env.example .env
# Edit .env: isi OPENAI_API_KEY (optional, AI features disable jika tidak ada)

# 3. Install
npm install

# 4. Database
createdb temuniaga               # atau: CREATE DATABASE temuniaga;
npm run migrate                  # jalankan semua migrasi
npm run seed                     # populate data dummy

# 5. Start
npm run dev                      # development server di http://localhost:3000

# 6. Buka browser
# Operator:  http://localhost:3000/operator   (login: 6281234567890 / demo123)
# Buyer:     http://localhost:3000/buyer      (login: 6281234568001 / demo123)
# Admin:     http://localhost:3000/admin      (login: 6281234569001 / demo123)

# 7. WhatsApp bot pairing (opsional)
# Buka: http://localhost:3000/admin/wa-pairing
# Pilih Kopdes → scan QR dengan WhatsApp di HP
```

## Deploy ke VPS (untuk demo online)

```bash
# Server: Ubuntu 22.04, 2 vCPU, 4GB RAM (minimum)
ssh user@server-ip

# Install dependencies
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs postgresql redis nginx

# Clone & setup
git clone https://github.com/aniceswan/TemuNiaga.git
cd TemuNiaga
npm install --production
cp .env.example .env
# edit .env with production values

# Database
sudo -u postgres createuser temuniaga
sudo -u postgres createdb temuniaga -O temuniaga
npm run migrate
npm run seed

# PM2 process manager
npm install -g pm2
pm2 start dist/index.js --name temuniaga
pm2 save

# Nginx reverse proxy
sudo tee /etc/nginx/sites-available/temuniaga << EOF
server {
    listen 80;
    server_name temuniaga.app;
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
    }
}
EOF
sudo ln -s /etc/nginx/sites-available/temuniaga /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## Monitoring & Logging

- **Log:** Pino (structured JSON) → stdout. Production: pipe ke file.
- **Metrics:** `GET /api/v1/admin/metrics` → JSON. Integration: Prometheus (future).
- **Health check:** `GET /health` → `{ "status": "ok", "db": "connected", "redis": "connected" }`
- **Error tracking:** Console di MVP. Production: Sentry.

## Backup (Production)

```bash
# PostgreSQL dump harian
pg_dump temuniaga > backup_$(date +%Y%m%d).sql

# Cron: setiap jam 2 pagi
0 2 * * * pg_dump temuniaga > /backups/temuniaga_$(date +\%Y\%m\%d).sql
```

---

*MVP tidak memerlukan Docker/Kubernetes. Satu VPS cukup untuk demo. Production architecture: microservices di Kubernetes (roadmap).*
