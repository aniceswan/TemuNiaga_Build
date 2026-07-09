#!/bin/bash
# ===============================================
# TEMUNIAGA — Complete Deploy Guide
# Google Cloud VM / Ubuntu 22.04 / e2-medium
# ===============================================
# Copy-paste setiap langkah satu per satu

# ==========================================
# LANGKAH 1: SSH ke VM (dari laptop Anda)
# ==========================================
# Buka terminal lokal, lalu:
gcloud compute ssh temuniaga --zone=asia-southeast2-a
# ATAU jika VM belum ada nama, buat dulu:
# gcloud compute instances create temuniaga \
#   --zone=asia-southeast2-a \
#   --machine-type=e2-medium \
#   --image-family=ubuntu-2204-lts \
#   --image-project=ubuntu-os-cloud \
#   --boot-disk-size=50GB

# ==========================================
# LANGKAH 2: Setup server (di dalam VM)
# ==========================================
# Setelah SSH masuk, jalankan perintah berikut:

# Update system
sudo apt update -y && sudo apt upgrade -y

# Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node -v  # harus >= 20

# Install PostgreSQL 16
sudo apt install -y postgresql postgresql-contrib
sudo systemctl enable postgresql
sudo systemctl start postgresql

# Setup database user
sudo -u postgres psql -c "CREATE USER temuniaga WITH PASSWORD 'temuniaga';"
sudo -u postgres psql -c "CREATE DATABASE temuniaga OWNER temuniaga;"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE temuniaga TO temuniaga;"

# Install PM2
sudo npm install -g pm2
pm2 link d61yxhrm7daddii 3qxuqy00vkt00fx

# ==========================================
# LANGKAH 3: Clone & deploy app
# ==========================================
cd /home
git clone https://github.com/aniceswan/TemuNiaga_Build.git
cd TemuNiaga_Build

# ISI .env DULU! (edit pakai nano)
nano .env
# Minimal isi: GEMINI_API_KEY=...
# Simpan: Ctrl+O, Enter, Ctrl+X

# Install & run
npm install
npm run migrate
npm run seed

# Start dengan PM2
pm2 start npm --name temuniaga -- run dev
pm2 save
pm2 startup  # auto-start saat VM reboot

# ==========================================
# LANGKAH 4: Cek & firewall
# ==========================================
# Buka port 3000 di GCloud firewall:
gcloud compute firewall-rules create temuniaga-3000 \
  --allow tcp:3000 \
  --source-ranges 0.0.0.0/0 \
  --description "TemuNiaga API"

# Cek aplikasi jalan:
curl http://localhost:3000/health
# Harus return: {"status":"ok","db":"connected"}

# Akses dari luar:
# http://[VM-EXTERNAL-IP]:3000/health
# VM IP bisa dicek dengan: curl ifconfig.me
