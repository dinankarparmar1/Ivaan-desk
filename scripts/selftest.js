// Offline self-test: checks the desk's logic without any API keys. Run: npm test
const assert = require('assert');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { parseEnv } = require('../lib/config');
const risk = require('../lib/risk');
const { parse, Brain } = require('../lib/brain');
const market = require('../lib/market');
const { Ledger } = require('../lib/ledger');
const { monthEvents } = require('../lib/events');

const ok = m => console.log('  ✓ ' + m);
(async () => {
  console.log('FRIDAY self-test');

  assert.deepStrictEqual(parseEnv('A=1\n# c\nB="two"\n\nC = x'), { A: '1', B: 'two', C: 'x' }); ok('.env parsing');

  let v = risk.check({ side: 'BUY', symbol: 'RELIANCE', qty: 100, stop: 1180 }, { capital: 1000000, riskPct: 1, livePrice: 1200 });
  assert.strictEqual(v.approved, true); ok('Sentinel approves a trade inside 1% risk');
  v = risk.check({ side: 'BUY', symbol: 'RELIANCE', qty: 1000, stop: 1180 }, { capital: 1000000, riskPct: 1, livePrice: 1200 });
  assert.strictEqual(v.approved, false); assert.strictEqual(v.maxQty, 500); ok('Sentinel blocks oversize trade and gives max quantity');
  v = risk.check({ side: 'BUY', symbol: 'X', qty: 1 }, { capital: 1e6, riskPct: 1, livePrice: 100 });
  assert.strictEqual(v.approved, false); ok('Sentinel blocks a trade with no stop-loss');
  v = risk.check({ side: 'BUY', symbol: 'X', qty: 1, stop: 90 }, { capital: 1e6, riskPct: 1, livePrice: null });
  assert.strictEqual(v.approved, false); ok('Sentinel blocks when there is no live price');

  assert.strictEqual(parse('blah {"agent":"chartist","say":"Chartist here.","trade":null}').agent, 'CHARTIST');
  assert.strictEqual(parse('{"agent":"NOBODY","say":"x"}').agent, 'FRIDAY'); ok('Brain reply parsing');

  const fakeClaude = async () => ({ ok: true, json: async () => ({ content: [{ type: 'text', text: '{"agent":"PILOT","say":"Pilot here.","trade":{"side":"BUY","symbol":"TCS","qty":5,"stop":3900}}' }] }) });
  const b = new Brain({ anthropicKey: 'test', model: 'm' }, fakeClaude);
  const out = await b.ask('buy tcs', { market: 'IN', pulse: [], news: [], book: {} });
  assert.strictEqual(out.agent, 'PILOT'); assert.strictEqual(out.trade.symbol, 'TCS'); ok('Brain routes a trade to PILOT');
  const nb = await new Brain({ anthropicKey: '' }).ask('hi', {}); assert.ok(/offline/.test(nb.say)); ok('Brain explains when the API key is missing');

  const kiteFetch = async url => ({ ok: true, json: async () => ({ data: { 'NSE:NIFTY 50': { last_price: 24200, ohlc: { close: 24000 } } } }) });
  let p = await market.pulse({ kiteApiKey: 'k', kiteAccessToken: 't' }, 'IN', kiteFetch);
  assert.strictEqual(p.items[0].price, 24200); assert.ok(Math.abs(p.items[0].pct - 0.8333) < 0.01); assert.strictEqual(p.items[1].price, null); ok('Kite quotes parsed; missing ones stay empty');
  p = await market.pulse({}, 'US'); assert.strictEqual(p.ok, false); assert.strictEqual(p.items[0].price, null); ok('No key: feed shows "—", no invented numbers');
  assert.strictEqual(market.kiteKey('reliance'), 'NSE:RELIANCE'); assert.strictEqual(market.kiteKey('banknifty'), 'NSE:NIFTY BANK'); ok('Indian symbol names');

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'friday-'));
  const L = new Ledger(dir, { IN: 1000000, US: 100000 });
  L.add({ market: 'IN', sym: 'NSE:TCS', side: 'BUY', qty: 10, entry: 4000, stop: 3900 });
  assert.strictEqual(L.equity('IN', { 'NSE:TCS': 4100 }), 1001000); assert.strictEqual(new Ledger(dir, { IN: 1e6, US: 1e5 }).open('IN').length, 1); ok('Paper book equity and saving');

  const ev = monthEvents('IN', 2026, 11); assert.strictEqual(ev[29], 'Monthly F&O expiry'); assert.strictEqual(ev[1], 'NIFTY weekly expiry');
  assert.strictEqual(monthEvents('US', 2026, 11)[9], 'FOMC decision'); ok('Calendar marks');

  console.log('\nAll checks passed.');
})().catch(e => { console.error('\nFAILED:', e.message); process.exit(1); });
