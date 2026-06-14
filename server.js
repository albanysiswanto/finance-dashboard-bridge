// server.js
require('dotenv').config();

const express = require('express');
const cron = require('node-cron');
const { fetchYahooData, fetchCrypto } = require('./fetchers');

const app = express();

const PORT = process.env.PORT || 3000;
const REFRESH_CRON = process.env.REFRESH_CRON || '*/10 * * * *'; // default: tiap 10 menit
const REFRESH_SECRET = process.env.REFRESH_SECRET || '';

// Cache di memori. Ini yang dibaca ESP32 — tidak ada fetch eksternal saat ESP32 request.
let cache = {
  ihsg: null,
  top_gainers: null,
  crypto: null,
  global: null,
  updated_at: null,
  status: 'not_initialized'
};

async function refreshData() {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] Memulai refresh data...`);

  try {
    const [yahoo, crypto] = await Promise.all([
      fetchYahooData(),
      fetchCrypto()
    ]);

    cache = {
      ihsg: yahoo.ihsg,
      top_gainers: yahoo.top_gainers,
      global: yahoo.global,
      crypto,
      updated_at: new Date().toISOString(),
      status: 'ok'
    };

    console.log(`[${cache.updated_at}] Refresh sukses`);
  } catch (err) {
    console.error(`[${timestamp}] Refresh gagal: ${err.message}`);

    if (cache.status === 'not_initialized') {
      // Belum pernah berhasil sama sekali -> tandai error agar ESP32 tahu
      cache = { ...cache, status: 'error', error: err.message };
    } else {
      // Sudah ada data lama -> tetap pakai data lama (stale-but-available)
      cache.last_error = err.message;
      cache.last_error_at = timestamp;
    }
  }
}

// Endpoint utama yang dipanggil ESP32. Cepat, hanya baca cache, tidak fetch apa pun.
app.get('/api/dashboard', (req, res) => {
  res.json(cache);
});

// Trigger refresh manual (testing, atau dipanggil cron eksternal kalau pindah ke serverless).
app.get('/api/refresh', async (req, res) => {
  if (REFRESH_SECRET && req.query.secret !== REFRESH_SECRET) {
    return res.status(403).json({ error: 'forbidden' });
  }

  await refreshData();
  res.json({ ok: true, status: cache.status, updated_at: cache.updated_at });
});

// Health check sederhana
app.get('/', (req, res) => {
  res.json({
    service: 'finance-dashboard-bridge',
    status: cache.status,
    updated_at: cache.updated_at
  });
});

// Jadwal refresh otomatis
cron.schedule(REFRESH_CRON, refreshData);

// Refresh sekali saat server pertama kali start, supaya cache tidak kosong
refreshData();

app.listen(PORT, () => {
  console.log(`finance-dashboard-bridge berjalan di port ${PORT}`);
  console.log(`Jadwal refresh: ${REFRESH_CRON}`);
});
