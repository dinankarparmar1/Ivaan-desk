// Live market data. India: Zerodha Kite Connect. US: Finnhub.
// Rule: if a feed fails, return null values so the screen shows "—". Never invent numbers.

const PULSE = {
  IN: [
    { label: 'NIFTY', sym: 'NSE:NIFTY 50' },
    { label: 'BANKNIFTY', sym: 'NSE:NIFTY BANK' },
    { label: 'SENSEX', sym: 'BSE:SENSEX' },
    { label: 'VIX', sym: 'NSE:INDIA VIX' },
  ],
  US: [
    { label: 'SPY', sym: 'SPY' },
    { label: 'QQQ', sym: 'QQQ' },
    { label: 'NVDA', sym: 'NVDA' },
    { label: 'BTC', sym: 'BINANCE:BTCUSDT' },
  ],
};

async function getJSON(url, headers = {}, fetchFn = fetch) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetchFn(url, { headers, signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}

function kiteHeaders(cfg) {
  return { 'X-Kite-Version': '3', Authorization: `token ${cfg.kiteApiKey}:${cfg.kiteAccessToken}` };
}

// Normalise a user symbol like "reliance" or "nse:tcs" to a Kite instrument key.
function kiteKey(sym) {
  const s = String(sym).trim().toUpperCase();
  if (s === 'NIFTY' || s === 'NIFTY50' || s === 'NIFTY 50') return 'NSE:NIFTY 50';
  if (s === 'BANKNIFTY' || s === 'BANK NIFTY') return 'NSE:NIFTY BANK';
  if (s === 'SENSEX') return 'BSE:SENSEX';
  return s.includes(':') ? s : `NSE:${s}`;
}

async function quotesIN(cfg, syms, fetchFn) {
  if (!cfg.kiteApiKey || !cfg.kiteAccessToken) throw new Error('Kite keys missing in .env');
  const qs = syms.map(s => 'i=' + encodeURIComponent(s)).join('&');
  const j = await getJSON(`https://api.kite.trade/quote?${qs}`, kiteHeaders(cfg), fetchFn);
  const out = {};
  for (const s of syms) {
    const d = j.data && j.data[s];
    if (!d) { out[s] = null; continue; }
    const prev = d.ohlc && d.ohlc.close;
    out[s] = { price: d.last_price, pct: prev ? ((d.last_price - prev) / prev) * 100 : null };
  }
  return out;
}

async function quotesUS(cfg, syms, fetchFn) {
  if (!cfg.finnhubKey) throw new Error('FINNHUB_KEY missing in .env');
  const out = {};
  await Promise.all(syms.map(async s => {
    try {
      const j = await getJSON(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(s)}&token=${cfg.finnhubKey}`, {}, fetchFn);
      out[s] = j && j.c ? { price: j.c, pct: typeof j.dp === 'number' ? j.dp : null } : null;
    } catch (e) { out[s] = null; }
  }));
  return out;
}

async function pulse(cfg, market, fetchFn = fetch) {
  const list = PULSE[market];
  try {
    const q = market === 'IN' ? await quotesIN(cfg, list.map(x => x.sym), fetchFn) : await quotesUS(cfg, list.map(x => x.sym), fetchFn);
    return { ok: true, items: list.map(x => ({ label: x.label, sym: x.sym, ...(q[x.sym] || { price: null, pct: null }) })) };
  } catch (e) {
    return { ok: false, error: e.message, items: list.map(x => ({ label: x.label, sym: x.sym, price: null, pct: null })) };
  }
}

async function price(cfg, market, sym, fetchFn = fetch) {
  try {
    if (market === 'IN') {
      const k = kiteKey(sym);
      const q = await quotesIN(cfg, [k], fetchFn);
      return q[k] ? { sym: k, price: q[k].price } : null;
    }
    const s = String(sym).trim().toUpperCase();
    const q = await quotesUS(cfg, [s], fetchFn);
    return q[s] ? { sym: s, price: q[s].price } : null;
  } catch (e) { return null; }
}

async function news(cfg, fetchFn = fetch) {
  if (!cfg.finnhubKey) return [];
  try {
    const j = await getJSON(`https://finnhub.io/api/v1/news?category=general&token=${cfg.finnhubKey}`, {}, fetchFn);
    return (Array.isArray(j) ? j : []).slice(0, 8).map(n => ({ headline: String(n.headline || ''), source: String(n.source || '') }));
  } catch (e) { return []; }
}

module.exports = { PULSE, pulse, price, news, kiteKey };
