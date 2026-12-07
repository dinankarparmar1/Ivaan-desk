// Paper-trading book and journal (LEDGER agent). Saved as JSON in the app's data folder.
const fs = require('fs');
const path = require('path');

class Ledger {
  constructor(dir, capital) {
    this.file = path.join(dir, 'ledger.json');
    this.capital = capital; // { IN: number, US: number }
    this.data = { trades: [], journal: [] };
    try { this.data = { ...this.data, ...JSON.parse(fs.readFileSync(this.file, 'utf8')) }; } catch (e) { /* fresh book */ }
  }
  save() {
    try { fs.mkdirSync(path.dirname(this.file), { recursive: true }); fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2)); } catch (e) { /* ignore */ }
  }
  note(agent, text) {
    this.data.journal.push({ t: new Date().toISOString(), agent, text });
    if (this.data.journal.length > 2000) this.data.journal.splice(0, this.data.journal.length - 2000);
    this.save();
  }
  open(market) { return this.data.trades.filter(t => t.market === market && !t.closed); }
  add(trade) { this.data.trades.push({ ...trade, id: Date.now(), t: new Date().toISOString(), closed: false }); this.save(); }
  // Equity = starting capital + realised P&L + unrealised P&L on open positions (needs live prices).
  equity(market, prices = {}) {
    let eq = this.capital[market];
    for (const t of this.data.trades.filter(x => x.market === market)) {
      const dir = t.side === 'BUY' ? 1 : -1;
      if (t.closed) eq += dir * (t.exit - t.entry) * t.qty;
      else if (prices[t.sym] != null) eq += dir * (prices[t.sym] - t.entry) * t.qty;
    }
    return eq;
  }
  summary(market) {
    const all = this.data.trades.filter(t => t.market === market);
    return { total: all.length, open: all.filter(t => !t.closed).length, last: all.slice(-5) };
  }
}

module.exports = { Ledger };
