// Daily Zerodha login: gets today's KITE_ACCESS_TOKEN and saves it into .env.
// Run: npm run kite-login   (needs KITE_API_KEY and KITE_API_SECRET in .env)
const fs = require('fs');
const crypto = require('crypto');
const readline = require('readline');
const config = require('../lib/config');

(async () => {
  const cfg = config.load();
  if (!cfg.kiteApiKey || !cfg.kiteApiSecret) { console.log('Add KITE_API_KEY and KITE_API_SECRET to .env first.'); process.exit(1); }
  console.log('\n1. Open this link and log in to Zerodha:\n');
  console.log(`   https://kite.zerodha.com/connect/login?v=3&api_key=${cfg.kiteApiKey}\n`);
  console.log('2. After login, the browser goes to your redirect URL. Copy the request_token from that address bar.\n');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const reqToken = (await new Promise(r => rl.question('Paste request_token (or the full URL): ', r))).trim();
  rl.close();
  const m = reqToken.match(/request_token=([^&\s]+)/); const token = m ? m[1] : reqToken;
  const checksum = crypto.createHash('sha256').update(cfg.kiteApiKey + token + cfg.kiteApiSecret).digest('hex');
  const r = await fetch('https://api.kite.trade/session/token', {
    method: 'POST', headers: { 'X-Kite-Version': '3', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ api_key: cfg.kiteApiKey, request_token: token, checksum }),
  });
  const j = await r.json();
  if (!r.ok || !j.data || !j.data.access_token) { console.log('Login failed:', j.message || r.status); process.exit(1); }
  let env = ''; try { env = fs.readFileSync(cfg.envPath, 'utf8'); } catch (e) {}
  env = /^KITE_ACCESS_TOKEN=.*$/m.test(env) ? env.replace(/^KITE_ACCESS_TOKEN=.*$/m, `KITE_ACCESS_TOKEN=${j.data.access_token}`) : env.trimEnd() + `\nKITE_ACCESS_TOKEN=${j.data.access_token}\n`;
  fs.writeFileSync(cfg.envPath, env);
  console.log('\nDone. Today\'s access token is saved in .env. Start the desk with: npm start\n');
})();
