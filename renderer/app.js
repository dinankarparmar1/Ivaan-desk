// FRIDAY HUD: draws the screen, talks to the main process through window.friday, handles voice and hands.
(() => {
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const F = window.friday;

// name, role, colour, x, y (fraction of the stage)
const AG = [['CAPITOL','SMART MONEY','#ffcf5a',.5,.12],['ATLAS','MACRO','#a678ff',.24,.2],['SCOUT','RECON','#ffa94d',.76,.2],['ATHENA','ANALYST','#4fe3c1',.13,.46],['SENTINEL','RISK OFFICER','#ff5f7e',.87,.46],['CHARTIST','TECHNICIAN','#5fe3ff',.2,.8],['ORACLE','QUANT','#c792ff',.36,.93],['LEDGER','JOURNAL','#9aa4d6',.64,.93],['PILOT','EXECUTION','#ff6fd8',.8,.8]];
const colour = a => (AG.find(x => x[0] === a) || [0, 0, '#5fe3ff'])[2];
const hits = Object.fromEntries(AG.map(a => [a[0], 1]));
const S = { market: 'IN', init: {}, pulse: null, scans: 0, sigs: 0, t0: Date.now(), act: -1, handsReady: false, newsSeen: new Set(), busy: false };

/* ---------- agent network ---------- */
const net = $('net');
function draw() {
  const W = net.clientWidth, H = net.clientHeight, cx = W / 2, cy = H * .46; let h = '';
  h += `<text x="${W*.17}" y="${H*.68}" fill="#3a4180" font-size="10" letter-spacing="3" font-family="Share Tech Mono">ANALYSIS</text><text x="${W*.83}" y="${H*.68}" text-anchor="end" fill="#3a4180" font-size="10" letter-spacing="3" font-family="Share Tech Mono">EXECUTION</text>`;
  AG.forEach((a, i) => {
    const x = W * a[3], y = H * a[4], on = i === S.act;
    if (on) h += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="${a[2]}" stroke-width="1.5" stroke-opacity=".8"/>`;
    h += `<circle cx="${x}" cy="${y}" r="${on?15:11}" fill="#0a0c2a" stroke="${a[2]}" stroke-opacity="${on?1:.55}" stroke-width="${on?2:1.2}"/><circle cx="${x}" cy="${y}" r="4" fill="${a[2]}"/>`;
    if (on) h += `<circle cx="${x}" cy="${y}" r="22" fill="none" stroke="${a[2]}" stroke-opacity=".35"/>`;
    h += `<text x="${x}" y="${y+28}" text-anchor="middle" fill="${a[2]}" font-family="Orbitron" font-weight="700" font-size="12" letter-spacing="1.5">${a[0]}</text><text x="${x}" y="${y+41}" text-anchor="middle" fill="#5d669a" font-family="Share Tech Mono" font-size="9" letter-spacing="1.5">${a[1]}</text>`;
  });
  net.innerHTML = h;
}
const netObs = new ResizeObserver(draw); netObs.observe(net);
const activate = name => { S.act = AG.findIndex(a => a[0] === name); draw(); };

/* ---------- starfield ---------- */
const cv = $('stars'), g = cv.getContext('2d'); let ST = [];
const resize = () => { cv.width = innerWidth; cv.height = innerHeight; ST = Array.from({ length: 170 }, () => [Math.random()*cv.width, Math.random()*cv.height, Math.random()*1.3+.2, Math.random()*6]); };
resize(); addEventListener('resize', resize);
(function tw() { g.clearRect(0,0,cv.width,cv.height); ST.forEach(p => { p[3] += .01; g.fillStyle = `rgba(180,200,255,${.25+.35*Math.abs(Math.sin(p[3]))})`; g.fillRect(p[0],p[1],p[2],p[2]); }); requestAnimationFrame(tw); })();

/* ---------- log ---------- */
const L = [];
function log(agent, text) {
  L.unshift(`<div><time>${new Date().toLocaleTimeString('en-GB')}</time><b style="color:${colour(agent)};font-weight:400">${esc(agent)}</b> ${esc(text)}</div>`);
  L.length = Math.min(L.length, 60); $('log').innerHTML = L.join(''); $('sigs').textContent = ++S.sigs;
  if (hits[agent] != null) { hits[agent]++; load(); }
}

/* ---------- formatting ---------- */
const cur = () => (S.market === 'IN' ? '₹' : '$');
const money = v => v == null ? '—' : cur() + Math.round(v).toLocaleString(S.market === 'IN' ? 'en-IN' : 'en-US');
const pct = v => v == null ? '—' : (v >= 0 ? '+' : '') + v.toFixed(2);

/* ---------- panels ---------- */
function rings() {
  const items = S.pulse ? S.pulse.items : [];
  $('rings').innerHTML = items.map(m => {
    const r = 22, C = 2*Math.PI*r, v = m.pct == null ? 0 : Math.min(1, Math.abs(m.pct)/1.5), col = m.pct == null ? '#2a3060' : m.pct >= 0 ? '#53f2b0' : '#ff5f7e';
    return `<div><svg viewBox="0 0 58 58"><circle cx="29" cy="29" r="${r}" fill="none" stroke="#1b2052" stroke-width="3"/><circle cx="29" cy="29" r="${r}" fill="none" stroke="${col}" stroke-width="3" stroke-dasharray="${C*v} ${C}" transform="rotate(-90 29 29)"/><text x="29" y="33" text-anchor="middle" fill="#e6ecff" font-size="10" font-family="Share Tech Mono">${pct(m.pct)}</text></svg><div>${esc(m.label)}</div></div>`;
  }).join('');
  $('chips').innerHTML = items.slice(0, 3).map(m => `<div>${esc(m.label)}<br>${m.pct == null ? '—' : pct(m.pct) + '%'}</div>`).join('');
  $('live').textContent = S.pulse && S.pulse.ok ? 'LIVE' : 'FEED DOWN';
  $('live').style.color = S.pulse && S.pulse.ok ? '' : 'var(--dn)';
}
function queue() {
  const I = S.init, fd = I.feeds && I.feeds[S.market];
  const Q = [
    [`CONNECT ${S.market === 'IN' ? 'KITE' : 'FINNHUB'} FEED`, S.pulse && S.pulse.ok ? 1 : fd ? 2 : 0],
    ['LOAD CLAUDE BRAIN', I.brain ? 1 : 0],
    ['SYNC NEWS FEED', I.news ? 1 : 0],
    ['ARM VOICE INPUT · WHISPER', I.voiceIn ? 1 : 0],
    ['ARM HAND TRACKING', S.handsReady ? 1 : I.hands ? 2 : 0],
    ['SENTINEL RISK LIMITS', 1],
    ['ARCHIVE SESSION TAPE', 0],
  ];
  $('queue').innerHTML = Q.map(q => `<div class="${q[1]===1?'d':q[1]===2?'y':''}">${q[1]===1?'✓ ':'• '}${q[0]}${q[1]===2?' · PENDING':''}</div>`).join('');
  $('qn').textContent = Q.filter(q => q[1] !== 1).length + ' OPEN';
  $('feeds').textContent = [S.pulse && S.pulse.ok, I.news, I.brain, I.voiceIn, S.handsReady].filter(Boolean).length + 1;
}
function load() {
  const max = Math.max(...Object.values(hits));
  $('load').innerHTML = AG.map(a => { const v = hits[a[0]] / max; return `<div class="ld"><span style="color:${a[2]}">${a[0]}</span><div class="b"><div style="width:${v*100}%;background:${a[2]};box-shadow:0 0 8px ${a[2]}"></div></div><span class="num">${Math.round(v*100)}%</span></div>`; }).join('');
}

/* ---------- clock, session, calendar ---------- */
function sessionInfo() {
  const tz = S.market === 'IN' ? 'Asia/Kolkata' : 'America/New_York';
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: tz }));
  const m = d.getHours()*60 + d.getMinutes(), wd = d.getDay(), wk = wd === 0 || wd === 6;
  const [o, c, pre] = S.market === 'IN' ? [555, 930, 540] : [570, 960, 240];
  const open = !wk && m >= o && m < c, preo = !wk && m >= pre && m < o;
  return { status: open ? 'OPEN' : preo ? 'PRE-MARKET' : 'CLOSED', why: wk ? 'WEEKEND' : open ? 'REGULAR HOURS' : preo ? (S.market === 'IN' ? 'OPENS 09:15 IST' : 'OPENS 09:30 ET') : 'AFTER HOURS', open };
}
function tick() {
  const d = new Date();
  $('clk').textContent = d.toLocaleTimeString('en-GB');
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone.split('/').pop().replace(/_/g, ' ').toUpperCase(); } catch (e) {}
  $('date').textContent = d.toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'long' }).toUpperCase().replace(',', '') + (tz ? ' // ' + tz : '');
  const u = Math.floor((Date.now() - S.t0) / 60000); $('up').textContent = String(Math.floor(u/60)).padStart(2,'0') + ':' + String(u%60).padStart(2,'0');
  const s = sessionInfo(); $('ses').textContent = s.status; $('ses').style.color = s.open ? 'var(--up)' : ''; $('why').textContent = s.why;
}
async function calendar() {
  const d = new Date(), y = d.getFullYear(), mo = d.getMonth(), f = new Date(y, mo, 1).getDay(), n = new Date(y, mo+1, 0).getDate();
  let ev = {}; try { ev = await F.events(S.market, y, mo); } catch (e) {}
  $('calT').textContent = d.toLocaleString('en-US', { month: 'long', year: 'numeric' }).toUpperCase();
  $('calS').textContent = S.market === 'IN' ? 'NSE EVENTS' : 'US EVENTS';
  let h = 'SMTWTFS'.split('').map(x => `<span class="h">${x}</span>`).join('') + '<span></span>'.repeat(f);
  for (let i = 1; i <= n; i++) h += `<span class="${i === d.getDate() ? 't' : ev[i] ? 'e' : ''}" title="${esc(ev[i] || '')}">${i}</span>`;
  $('cal').innerHTML = h;
  $('leg').innerHTML = `<span style="color:var(--yl)">■</span> ${S.market === 'IN' ? 'F&amp;O EXPIRY · RBI MARKED' : 'FOMC · OPEX MARKED'}`;
}

/* ---------- data polling ---------- */
async function poll() {
  try { S.pulse = await F.pulse(S.market); } catch (e) { S.pulse = null; }
  $('scans').textContent = ++S.scans;
  if (S.pulse && !S.pulse.ok && S.scans % 6 === 1) log('SYSTEM', 'Data feed down: ' + S.pulse.error);
  $('eq').textContent = money(S.pulse && S.pulse.equity); $('npos').textContent = S.pulse ? S.pulse.positions : 0;
  rings(); queue();
}
async function pollNews() {
  let n = []; try { n = await F.news(); } catch (e) {}
  n.slice().reverse().forEach(x => { if (!S.newsSeen.has(x.headline)) { S.newsSeen.add(x.headline); log('SCOUT', x.headline); } });
}

/* ---------- voice out ---------- */
let voices = [];
const loadVoices = () => { try { voices = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); } catch (e) {} };
loadVoices(); try { speechSynthesis.onvoiceschanged = loadVoices; } catch (e) {}
function speak(text, agent, done) {
  const ob = $('ob'); ob.classList.remove('think'); ob.classList.add('talk'); $('mode').textContent = 'SPEAKING';
  let ended = false;
  const end = () => { if (ended) return; ended = true; ob.classList.remove('talk'); $('mode').textContent = 'LISTENING'; done && done(); };
  try {
    const u = new SpeechSynthesisUtterance(text), i = Math.max(0, AG.findIndex(a => a[0] === agent));
    if (voices.length) u.voice = voices[(i + 1) % voices.length]; // each agent gets its own voice
    u.pitch = agent === 'FRIDAY' ? 1 : 0.85 + (i % 4) * 0.1; u.rate = 1.03; u.onend = end; u.onerror = end;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch (e) {}
  setTimeout(end, Math.max(3500, text.length * 85));
}

/* ---------- ask ---------- */
async function ask(question) {
  if (S.busy) return; S.busy = true;
  $('ob').classList.add('think'); $('mode').textContent = 'THINKING'; $('rep').textContent = '“' + question + '”';
  const s = sessionInfo();
  let out; try { out = await F.ask(question, S.market, { time: new Date().toString(), session: `${S.market === 'IN' ? 'NSE' : 'NYSE'} ${s.status} (${s.why})` }); }
  catch (e) { out = { agent: 'FRIDAY', say: 'Something went wrong talking to the desk.' }; }
  S.busy = false;
  activate(out.agent); log(out.agent, out.say);
  let line = out.say;
  if (out.sentinel) { log('SENTINEL', out.sentinel.text); line += ' ' + out.sentinel.text; if (out.sentinel.approved) log('PILOT', 'Paper ticket filled.'); poll(); }
  $('rep').innerHTML = `<b style="color:${colour(out.agent)}">${esc(out.agent)}</b> · ${esc(line)}`;
  speak(line, out.agent, () => { S.act = -1; draw(); });
}
$('f').addEventListener('submit', e => { e.preventDefault(); const q = $('q').value.trim(); if (q) ask(q); $('q').value = ''; });
$('orbw').addEventListener('click', () => wake());
function wake() { ask(`Wake up. Greet me in one line and give the ${S.market === 'IN' ? 'Indian' : 'US'} market's mood from the live data.`); }

/* ---------- market switch ---------- */
function setMarket(m) {
  S.market = m; document.querySelectorAll('#mkts button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  $('exch').textContent = m === 'IN' ? 'NSE' : 'NYSE'; $('eq').textContent = '—'; S.pulse = null; rings(); tick(); calendar(); poll();
}
document.querySelectorAll('#mkts button').forEach(b => b.addEventListener('click', () => setMarket(b.dataset.m)));

/* ---------- voice in: hold MIC or Space, whisper.cpp transcribes ---------- */
let rec = null;
async function startRec() {
  if (rec || S.busy) return;
  if (!S.init.voiceIn) { $('rep').textContent = 'Voice input needs whisper.cpp set up in .env. You can type for now.'; return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = new AudioContext({ sampleRate: 16000 }), src = ctx.createMediaStreamSource(stream), node = ctx.createScriptProcessor(4096, 1, 1), chunks = [];
    node.onaudioprocess = e => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    src.connect(node); node.connect(ctx.destination);
    rec = { stream, ctx, node, chunks };
    $('mic').classList.add('on'); $('ob').classList.add('rec'); $('mode').textContent = 'RECORDING';
  } catch (e) { $('rep').textContent = 'Microphone not available: ' + e.message; }
}
async function stopRec() {
  if (!rec) return; const r = rec; rec = null;
  r.node.disconnect(); r.stream.getTracks().forEach(t => t.stop()); const rate = r.ctx.sampleRate; await r.ctx.close();
  $('mic').classList.remove('on'); $('ob').classList.remove('rec'); $('mode').textContent = 'TRANSCRIBING';
  const len = r.chunks.reduce((a, c) => a + c.length, 0); if (len < rate * 0.3) { $('mode').textContent = 'LISTENING'; return; }
  const pcm = new Float32Array(len); let o = 0; r.chunks.forEach(c => { pcm.set(c, o); o += c.length; });
  const res = await F.transcribe(wav(pcm, rate));
  $('mode').textContent = 'LISTENING';
  if (res.ok) ask(res.text); else $('rep').textContent = res.error;
}
function wav(pcm, rate) {
  const b = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(b), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
  return b;
}
$('mic').addEventListener('pointerdown', startRec); $('mic').addEventListener('pointerup', stopRec); $('mic').addEventListener('pointerleave', stopRec);
addEventListener('keydown', e => { if (e.code === 'Space' && document.activeElement !== $('q') && !e.repeat) { e.preventDefault(); startRec(); } });
addEventListener('keyup', e => { if (e.code === 'Space' && document.activeElement !== $('q')) { e.preventDefault(); stopRec(); } });

/* ---------- hand control: open both hands to wake FRIDAY (MediaPipe) ---------- */
async function startHands() {
  try {
    const V = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
    const { FilesetResolver, HandLandmarker } = await import(V + '/vision_bundle.mjs');
    const files = await FilesetResolver.forVisionTasks(V + '/wasm');
    const lm = await HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 2 });
    const cam = $('cam'); cam.srcObject = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } }); await cam.play(); cam.classList.add('show');
    S.handsReady = true; queue(); log('SYSTEM', 'Hand tracking armed. Open both hands to wake FRIDAY.');
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const openHand = p => [[8, 6], [12, 10], [16, 14], [20, 18]].filter(([tip, pip]) => dist(p[tip], p[0]) > dist(p[pip], p[0]) * 1.15).length >= 4;
    let streak = 0, cool = 0, last = -1;
    (function loop() {
      if (cam.readyState >= 2 && cam.currentTime !== last) {
        last = cam.currentTime;
        const r = lm.detectForVideo(cam, performance.now());
        const both = r.landmarks && r.landmarks.length === 2 && r.landmarks.every(openHand);
        streak = both ? streak + 1 : 0;
        if (streak > 8 && Date.now() > cool && !S.busy) { cool = Date.now() + 8000; streak = 0; wake(); }
      }
      requestAnimationFrame(loop);
    })();
  } catch (e) { log('SYSTEM', 'Hand tracking off: ' + e.message); }
}

/* ---------- start ---------- */
(async () => {
  try { S.init = await F.init(); } catch (e) { S.init = {}; }
  $('svc').textContent = '● DESK SERVICES · ' + (S.init.brain ? 'CONNECTED' : 'BRAIN OFFLINE');
  $('svc').style.color = S.init.brain ? '' : 'var(--dn)';
  load(); setMarket(S.init.market === 'US' ? 'US' : 'IN');
  log('LEDGER', 'Paper book loaded. Journal ready.');
  if (!S.init.brain) log('SYSTEM', 'Add ANTHROPIC_API_KEY to .env to switch on the brain.');
  pollNews();
  setInterval(tick, 1000); setInterval(poll, 5000); setInterval(pollNews, 120000);
  if (S.init.hands) startHands();
})();
})();
