// FRIDAY's brain: one Claude call routes the question to the right specialist and writes the spoken reply.

const AGENTS = {
  ATLAS: 'macro: interest rates, central banks (RBI / Fed), inflation, oil, currency, geopolitics',
  CAPITOL: 'smart money: FII/DII flows, big funds, insider and political trading',
  SCOUT: 'recon: news, earnings and results, corporate announcements',
  ATHENA: 'analyst: company fundamentals, valuation, business quality',
  CHARTIST: 'technician: price action, EMAs, support/resistance, candlestick patterns',
  ORACLE: 'quant: probabilities, scenarios, volatility, forecasts (always with uncertainty)',
  SENTINEL: 'risk officer: position size, stop-loss, exposure; holds a veto on every trade',
  PILOT: 'execution: drafts paper orders, only after SENTINEL approves',
  LEDGER: 'journal: trade history, review, lessons',
};

function systemPrompt(ctx) {
  return `You are FRIDAY, the master AI of a trading desk built by Dropout Trader. You speak through the desk's voice, so reply in 1 to 3 short spoken sentences, no markdown, no lists.
You route each request to ONE specialist and answer in that specialist's voice, starting with "<Name> here." (for example "Chartist here."). If no specialist fits, answer as FRIDAY.
Specialists:
${Object.entries(AGENTS).map(([k, v]) => `- ${k}: ${v}`).join('\n')}

Market: ${ctx.market === 'IN' ? 'India (NSE/BSE, prices in INR)' : 'US (prices in USD)'}.
Local time: ${ctx.time}. Session: ${ctx.session}.
Live data (null means the feed is down, so say you don't have it; NEVER invent or estimate numbers): ${JSON.stringify(ctx.pulse)}
Recent headlines: ${JSON.stringify(ctx.news)}
Paper book: ${JSON.stringify(ctx.book)}

Rules: This is educational and paper trading only. Never claim certainty about the future. If the user asks to buy or sell, PILOT drafts the order as a "trade" object. It must include a stop-loss: if the user gave none, propose a sensible one and say so. SENTINEL will then check it automatically.

Reply ONLY with JSON, no other text:
{"agent":"ONE OF ${Object.keys(AGENTS).join('|')}|FRIDAY","say":"spoken reply","trade":null or {"side":"BUY|SELL","symbol":"ticker","qty":number,"stop":number}}`;
}

function parse(text) {
  const m = String(text || '').match(/\{[\s\S]*\}/);
  if (m) {
    try {
      const j = JSON.parse(m[0]);
      const agent = String(j.agent || 'FRIDAY').toUpperCase();
      return { agent: AGENTS[agent] ? agent : 'FRIDAY', say: String(j.say || '').slice(0, 600), trade: j.trade && typeof j.trade === 'object' ? j.trade : null };
    } catch (e) { /* fall through */ }
  }
  return { agent: 'FRIDAY', say: String(text || '').replace(/[{}"]/g, '').slice(0, 400), trade: null };
}

class Brain {
  constructor(cfg, fetchFn = fetch) { this.cfg = cfg; this.fetch = fetchFn; this.history = []; }
  async ask(question, ctx) {
    if (!this.cfg.anthropicKey) return { agent: 'FRIDAY', say: 'My brain is offline. Add your Anthropic API key to the .env file and restart me.', trade: null };
    const messages = [...this.history.slice(-8), { role: 'user', content: String(question).slice(0, 2000) }];
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45000);
    try {
      const r = await this.fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'content-type': 'application/json', 'x-api-key': this.cfg.anthropicKey, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: this.cfg.model, max_tokens: 500, system: systemPrompt(ctx), messages }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error((j && j.error && j.error.message) || `HTTP ${r.status}`);
      const text = (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
      const out = parse(text);
      this.history.push({ role: 'user', content: String(question) }, { role: 'assistant', content: text });
      if (this.history.length > 16) this.history.splice(0, this.history.length - 16);
      return out;
    } catch (e) {
      return { agent: 'FRIDAY', say: `I could not reach my brain. ${e.name === 'AbortError' ? 'The request timed out.' : e.message}`, trade: null, error: true };
    } finally { clearTimeout(timer); }
  }
}

module.exports = { Brain, AGENTS, parse, systemPrompt };
