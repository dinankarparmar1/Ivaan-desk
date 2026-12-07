// Reads settings from the .env file next to package.json (no extra packages needed).
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const ENV_PATH = path.join(ROOT, '.env');

function parseEnv(text) {
  const out = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i < 1) continue;
    let v = line.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[line.slice(0, i).trim()] = v;
  }
  return out;
}

function load() {
  let file = {};
  try { file = parseEnv(fs.readFileSync(ENV_PATH, 'utf8')); } catch (e) { /* no .env yet */ }
  const env = { ...file, ...process.env };
  const num = (k, d) => (env[k] !== undefined && env[k] !== '' && !isNaN(+env[k]) ? +env[k] : d);
  const market = (env.MARKET || 'IN').toUpperCase() === 'US' ? 'US' : 'IN';
  return {
    root: ROOT,
    envPath: ENV_PATH,
    market,
    anthropicKey: env.ANTHROPIC_API_KEY || '',
    model: env.CLAUDE_MODEL || 'claude-sonnet-5-5',
    finnhubKey: env.FINNHUB_KEY || '',
    kiteApiKey: env.KITE_API_KEY || '',
    kiteApiSecret: env.KITE_API_SECRET || '',
    kiteAccessToken: env.KITE_ACCESS_TOKEN || '',
    capitalIN: num('CAPITAL_INR', 1000000),
    capitalUS: num('CAPITAL_USD', 100000),
    riskPct: num('RISK_PER_TRADE_PCT', 1),
    whisperBin: env.WHISPER_BIN || '',
    whisperModel: env.WHISPER_MODEL || '',
    hands: (env.HAND_CONTROL || 'on').toLowerCase() !== 'off',
  };
}

module.exports = { load, parseEnv, ENV_PATH, ROOT };
