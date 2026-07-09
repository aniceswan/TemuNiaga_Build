#!/bin/bash
# TemuNiaga — Deploy ke Google Cloud VM (Ubuntu 22.04)
# Jalankan setelah SSH ke VM

set -e

echo "=== TemuNiaga Deploy ==="

# 1. System updates
echo "[1/8] Updating system..."
sudo apt update -y && sudo apt upgrade -y

# 2. Install Node.js 20
echo "[2/8] Installing Node.js 20..."
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node -v
npm -v

# 3. Install PostgreSQL 16
echo "[3/8] Installing PostgreSQL 16..."
sudo apt install -y postgresql postgresql-contrib
sudo systemctl enable postgresql
sudo systemctl start postgresql

# Setup database
sudo -u postgres psql -c "CREATE USER temuniaga WITH PASSWORD 'temuniaga';" || true
sudo -u postgres psql -c "CREATE DATABASE temuniaga OWNER temuniaga;" || true
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE temuniaga TO temuniaga;" || true

# 4. Install PM2 + link ke PM2.io
echo "[4/8] Installing PM2..."
sudo npm install -g pm2
pm2 link d61yxhrm7daddii 3qxuqy00vkt00fx

# 5. Clone repo
echo "[5/8] Cloning repository..."
cd /home
if [ -d "TemuNiaga" ]; then
  cd TemuNiaga && git pull
else
  git clone https://github.com/aniceswan/TemuNiaga.git
  cd TemuNiaga
fi

# 6. Install dependencies
echo "[6/8] Installing npm dependencies..."
npm install --production

# 7. Run migrations + seed
echo "[7/8] Running database migrations..."
cp .env.example .env 2>/dev/null || true
# PASTE .env CONTENT HERE BEFORE RUNNING
npm run migrate
npm run seed

# 8. Start with PM2
echo "[8/8] Starting application..."
pm2 start dist/index.js --name temuniaga --time
pm2 save
pm2 startup

echo "=== Deploy complete! ==="
echo "App running on port 3000"
echo "Check: pm2 status"
echo "Check: curl http://localhost:3000/health"
