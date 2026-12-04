# Panduan Deploy SatsVault di VPS (PM2 + MySQL + Nginx + SSL)

## 1. Persiapan Database MySQL di VPS
Login ke MySQL di VPS dan buat database `satsvault`:
```sql
CREATE DATABASE IF NOT EXISTS satsvault;
```

## 2. Setup Aplikasi & Build
Clone / upload project ke VPS (misal `/var/www/satsvault`), lalu buat file `.env`:
```env
DATABASE_URL="mysql://USER_MYSQL:PASSWORD_MYSQL@127.0.0.1:3306/satsvault"
```

Install dependensi, push schema ke MySQL, dan build:
```bash
pnpm install
pnpm exec drizzle-kit push --force
pnpm build
```

Jalankan dengan **PM2** di port `3001` (ganti port jika perlu):
```bash
pm2 start pnpm --name satsvault -- start -p 3001
pm2 save
```

## 3. Konfigurasi Nginx (`/etc/nginx/sites-available/satsvault`)
```nginx
server {
    listen 80;
    server_name tabungan.domainanda.com;

    location /sw.js {
        proxy_pass http://127.0.0.1:3001;
        add_header Cache-Control "no-cache, no-store, must-revalidate";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Aktifkan config dan pasang SSL gratis (wajib HTTPS agar PWA & Web Push bisa aktif di HP):
```bash
sudo ln -s /etc/nginx/sites-available/satsvault /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d tabungan.domainanda.com
```

## 4. Cron Job Peringatan Health Factor (Web Push Tanpa Firebase)
Di VPS, tambahkan `.env` VAPID keys (`npx web-push generate-vapid-keys`) dan `CRON_SECRET`, lalu pasang cron setiap 10 menit untuk memantau Health Factor Aave:
```bash
crontab -e
```
Tambahkan baris berikut:
```cron
*/10 * * * * curl -s -X POST -H "x-cron-secret: satsvault-cron-secret-ubah-di-vps" http://127.0.0.1:3001/api/cron/check-alerts > /dev/null 2>&1
```

## 5. Konfigurasi GitHub Actions untuk Deploy Otomatis
Tambahkan repository secrets berikut di **Settings → Secrets and variables → Actions** sebelum menjalankan workflow deploy:

- `VPS_HOST`: alamat IP atau hostname VPS.
- `VPS_USER`: username SSH di VPS.
- `VPS_SSH_KEY`: private key SSH yang dapat digunakan untuk login ke VPS.

Workflow akan memeriksa ketiga secret tersebut sebelum mencoba koneksi SSH dan menyebutkan nama secret yang belum diatur tanpa menampilkan nilainya.
