// fetchers.js
// Sumber data: Yahoo Finance (IHSG, top gainers IDX, emas, S&P 500) + CoinGecko (kripto).

const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

// Watchlist saham Indonesia untuk menentukan "top gainers hari ini".
// Bebas ditambah/dikurangi simbol (.JK) - berapa pun jumlahnya tetap 1x panggilan quote().
const INDONESIA_WATCHLIST = [
  'BBCA.JK', 'BBRI.JK', 'BMRI.JK', 'BBNI.JK', 'TLKM.JK', 'ASII.JK',
  'UNVR.JK', 'ICBP.JK', 'INDF.JK', 'GGRM.JK', 'ADRO.JK', 'ANTM.JK',
  'PTBA.JK', 'PGAS.JK', 'SMGR.JK', 'INTP.JK', 'KLBF.JK', 'CPIN.JK',
  'UNTR.JK', 'MDKA.JK', 'EXCL.JK', 'BRPT.JK', 'AMMN.JK', 'ARTO.JK'
];

const IHSG_SYMBOL = '^JKSE';
const GOLD_SYMBOL = 'GC=F';   // Gold futures (USD)
const SP500_SYMBOL = '^GSPC'; // S&P 500 index

function round2(num) {
  return typeof num === 'number' ? Math.round(num * 100) / 100 : null;
}

/**
 * Satu panggilan quote() untuk IHSG + watchlist IDX + emas + S&P 500.
 * yahoo-finance2 menangani crumb/cookie Yahoo secara otomatis.
 */
async function fetchYahooData() {
  const symbols = [IHSG_SYMBOL, GOLD_SYMBOL, SP500_SYMBOL, ...INDONESIA_WATCHLIST];
  const quotes = await yahooFinance.quote(symbols);

  const findQuote = (symbol) => quotes.find((q) => q.symbol === symbol);

  const ihsgQuote = findQuote(IHSG_SYMBOL);
  const goldQuote = findQuote(GOLD_SYMBOL);
  const sp500Quote = findQuote(SP500_SYMBOL);

  const topGainers = quotes
    .filter((q) => INDONESIA_WATCHLIST.includes(q.symbol))
    .filter((q) => typeof q.regularMarketChangePercent === 'number')
    .sort((a, b) => b.regularMarketChangePercent - a.regularMarketChangePercent)
    .slice(0, 3)
    .map((q) => ({
      symbol: q.symbol.replace('.JK', ''),
      price: round2(q.regularMarketPrice),
      change_pct: round2(q.regularMarketChangePercent)
    }));

  return {
    ihsg: {
      value: round2(ihsgQuote?.regularMarketPrice),
      change_pct: round2(ihsgQuote?.regularMarketChangePercent)
    },
    top_gainers: topGainers,
    global: {
      gold_usd: round2(goldQuote?.regularMarketPrice),
      sp500: round2(sp500Quote?.regularMarketPrice)
    }
  };
}

/**
 * Harga BTC, ETH, SOL dalam IDR dari CoinGecko (free, tanpa API key).
 */
async function fetchCrypto() {
  const res = await fetch(
    'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=idr',
    {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; FinanceDashboardBridge/1.0)'
      }
    }
  );

  if (!res.ok) {
    throw new Error(`CoinGecko merespons status ${res.status}`);
  }

  const data = await res.json();

  return {
    btc_idr: data.bitcoin.idr,
    eth_idr: data.ethereum.idr,
    sol_idr: data.solana.idr
  };
}

module.exports = { fetchYahooData, fetchCrypto };
