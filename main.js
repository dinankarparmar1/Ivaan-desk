// FRIDAY Trading Desk: Electron main process. Holds the keys, talks to the APIs, keeps the paper book.
const { app, BrowserWindow, ipcMain, session } = require('electron');
const path = require('path');
const config = require('./lib/config');
const market = require('./lib/market');
const risk = require('./lib/risk');
const { Brain } = require('./lib/brain');
const { Ledger } = require('./lib/ledger');
const { transcribe } = require('./lib/whisper');
const { monthEvents } = require('./lib/events');

let cfg = config.load();
let brain, ledger;

function createWindow() {
  const win = new BrowserWindow({
    width: 1600, height: 950, backgroundColor: '#06061a', autoHideMenuBar: true, title: 'FRIDAY',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

app.whenReady().then(() => {
  ledger = new Ledger(app.getPath('userData'), { IN: cfg.capitalIN, US: cfg.capitalUS });
  brain = new Brain(cfg);
  // Allow the microphone (voice) and camera (hand control) for our own window only.
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media'));
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

const mkt = m => (m === 'US' ? 'US' : 'IN');
const capital = m => (m === 'US' ? cfg.capitalUS : cfg.capitalIN);

ipcMain.handle('friday:init', () => ({
  market: cfg.market,
  hands: cfg.hands,
  brain: !!cfg.anthropicKey,
  voiceIn: !!(cfg.whisperBin && cfg.whisperModel),
  feeds: { IN: !!(cfg.kiteApiKey && cfg.kiteAccessToken), US: !!cfg.finnhubKey },
  news: !!cfg.finnhubKey,
}));

async function bookPrices(m) {
  const prices = {};
  await Promise.all(ledger.open(m).map(async t => { const p = await market.price(cfg, m, t.sym); if (p) prices[t.sym] = p.price; }));
  return prices;
}

ipcMain.handle('friday:pulse', async (e, m) => {
  m = mkt(m);
  const [p, prices] = await Promise.all([market.pulse(cfg, m), bookPrices(m)]);
  const open = ledger.open(m);
  const priced = open.every(t => prices[t.sym] != null);
  return { ...p, equity: priced ? ledger.equity(m, prices) : null, capital: capital(m), positions: open.length };
});

ipcMain.handle('friday:news', () => market.news(cfg));
ipcMain.handle('friday:events', (e, m, y, mo) => monthEvents(mkt(m), +y, +mo));
ipcMain.handle('friday:transcribe', (e, buf) => transcribe(cfg, buf));

ipcMain.handle('friday:ask', async (e, question, m, clientCtx) => {
  m = mkt(m);
  const [p, headlines] = await Promise.all([market.pulse(cfg, m), market.news(cfg)]);
  const ctx = {
    market: m,
    time: String(clientCtx && clientCtx.time || ''),
    session: String(clientCtx && clientCtx.session || ''),
    pulse: p.items.map(x => ({ [x.label]: x.price == null ? null : { price: +x.price.toFixed(2), pct: x.pct == null ? null : +x.pct.toFixed(2) } })),
    news: headlines.slice(0, 5).map(n => n.headline),
    book: { capital: capital(m), riskPerTradePct: cfg.riskPct, ...ledger.summary(m) },
  };
  const out = await brain.ask(question, ctx);
  ledger.note(out.agent, `Q: ${question} | A: ${out.say}`);
  if (out.trade) {
    const live = await market.price(cfg, m, out.trade.symbol);
    const trade = { ...out.trade, side: String(out.trade.side || '').toUpperCase() };
    const verdict = risk.check(trade, { capital: capital(m), riskPct: cfg.riskPct, livePrice: live && live.price });
    if (verdict.approved) {
      ledger.add({ market: m, sym: live.sym, side: trade.side, qty: verdict.qty, entry: live.price, stop: +trade.stop });
      out.sentinel = { approved: true, text: `Sentinel approved. Paper ${trade.side} ${verdict.qty} ${live.sym} at ${live.price}. Risk ${verdict.riskPctUsed.toFixed(2)} percent of capital.` };
    } else {
      out.sentinel = { approved: false, text: `Sentinel blocked it: ${verdict.reasons.join('; ')}.` };
    }
    ledger.note('SENTINEL', out.sentinel.text);
  }
  return out;
});
