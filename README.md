# Finance Dashboard Bridge

Web "jembatan" yang menyediakan satu endpoint JSON ringan (`/api/dashboard`)
berisi data pasar untuk dashboard ESP32:

- **IHSG** — nilai & perubahan harian
- **Top gainers IDX** — 3 saham dengan kenaikan % terbesar hari ini, dari watchlist
- **Kripto** — BTC, ETH, SOL (dalam IDR)
- **Global** — harga emas (USD) & indeks S&P 500

Server melakukan refresh data secara berkala lewat cron job, lalu menyimpannya
di cache memori. Endpoint `/api/dashboard` hanya membaca cache — tidak pernah
fetch eksternal saat dipanggil ESP32, sehingga responsnya cepat dan tidak
terbentur rate limit API pihak ketiga.

## Skema JSON

```json
{
  "ihsg": { "value": 7234.56, "change_pct": 0.45 },
  "top_gainers": [
    { "symbol": "ARTO", "price": 2950, "change_pct": 8.2 },
    { "symbol": "BRPT", "price": 1200, "change_pct": 5.1 },
    { "symbol": "ANTM", "price": 1850, "change_pct": 3.8 }
  ],
  "crypto": { "btc_idr": 1567000000, "eth_idr": 58000000, "sol_idr": 3200000 },
  "global": { "gold_usd": 2350.5, "sp500": 5450.2 },
  "updated_at": "2026-06-14T19:10:00.000Z",
  "status": "ok"
}
```

## 1. Setup lokal

```bash
npm install
cp .env.example .env
npm start
```

Test:
```bash
curl http://localhost:3000/api/dashboard
```

Kalau `status: "error"` muncul saat pertama jalan, cek `error` field —
biasanya karena koneksi internet lokal/firewall memblokir
`query1.finance.yahoo.com` atau `api.coingecko.com`. Di Railway (full
internet access) seharusnya tidak ada masalah ini.

## 2. Push ke GitHub

```bash
git init
git add .
git commit -m "v2: market-only dashboard (IHSG, top gainers, kripto, global)"
git branch -M main
git remote add origin https://github.com/USERNAME/finance-dashboard-bridge.git
git push -u origin main
```

(Jika repo sudah ada dari sebelumnya, cukup `git add . && git commit -m "..." && git push`)

## 3. Deploy ke Railway

1. Buka https://railway.app, login dengan GitHub
2. New Project → Deploy from GitHub repo → pilih `finance-dashboard-bridge`
3. Railway otomatis `npm install` & `npm start`
4. Tab **Variables** (opsional, ada default):
   - `REFRESH_CRON` (default tiap 10 menit)
   - `REFRESH_SECRET` (untuk endpoint `/api/refresh`)
5. Tab **Settings → Networking** → **Generate Domain**
6. Test:
   ```bash
   curl https://nama-app-anda.up.railway.app/api/dashboard
   ```

## 4. Hubungkan ke ESP32

```cpp
const char* dashboardUrl = "https://nama-app-anda.up.railway.app/api/dashboard";
```

## Kustomisasi watchlist top gainers

Edit array `INDONESIA_WATCHLIST` di `fetchers.js` — tambah/kurangi simbol
saham IDX (format `KODE.JK`). Berapa pun jumlahnya, tetap 1 panggilan API
(Yahoo Finance `quote()` mendukung banyak simbol sekaligus).

## Catatan keandalan sumber data

Yahoo Finance dan CoinGecko adalah API tidak resmi/publik tanpa SLA — bisa
berubah format atau membatasi rate sewaktu-waktu. Kode sudah menangani ini
dengan pola **stale-but-available**: kalau refresh gagal tapi cache lama
masih ada, ESP32 tetap menerima data lama (ditandai `last_error` &
`last_error_at`) daripada error total.
