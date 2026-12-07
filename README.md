# FRIDAY Trading Desk

A voice-driven AI trading desk with one master AI (FRIDAY) and nine specialist agents on a cinematic HUD. It works with **Indian markets** (Zerodha Kite Connect) and **US markets** (Finnhub), and you can switch between them on screen.

By **Dropout Trader** · Instagram [@dropout.trader__](https://instagram.com/dropout.trader__)

> **Paper trading only. Educational, not investment advice.** I am not a SEBI-registered adviser. Every trade is checked by the SENTINEL risk agent and recorded in a paper book. Nothing is sent to your broker.

---

## What you get

| Part | What it does |
|---|---|
| **The screen** | FRIDAY orb, 9 agents, market pulse, desk queue, signal log, clock, session, calendar, agent load |
| **The brain** | Claude routes each question to the right agent and writes a short spoken reply |
| **Live data** | India: NIFTY, BANK NIFTY, SENSEX, INDIA VIX (Kite). US: SPY, QQQ, NVDA, BTC (Finnhub). If a feed is down you'll see “—”, never a made-up number |
| **News** | Finnhub headlines stream into the signal log as SCOUT |
| **Voice out** | Your computer's built-in voices, with a different voice for each agent |
| **Voice in** | Hold **MIC** or **Space**, talk, let go. Transcribed locally with whisper.cpp |
| **Hand control** | Open both hands in front of the webcam to wake FRIDAY |
| **Risk gate** | SENTINEL blocks any trade with no stop-loss, no live price, or more than 1% of capital at risk |

### The agents
**Intelligence:** ATLAS (macro), CAPITOL (smart money / FII-DII), SCOUT (news)
**Analysis:** ATHENA (fundamentals), CHARTIST (technicals), ORACLE (quant)
**Execution:** SENTINEL (risk veto), PILOT (paper orders), LEDGER (journal)

---

## Setup (about 15 minutes)

### 1. Install Node.js
Download Node.js 18 or newer from https://nodejs.org.

### 2. Install the desk
```bash
cd friday-desk
npm install
npm test          # offline self-test, should say "All checks passed"
```

### 3. Add your keys
Copy `.env.example` to `.env` and fill it in:

- **ANTHROPIC_API_KEY** (required): https://console.anthropic.com
- **India:** create a Kite Connect app at https://developers.kite.trade, then add `KITE_API_KEY` and `KITE_API_SECRET`. Every trading day, run:
  ```bash
  npm run kite-login
  ```
  It opens the Zerodha login and saves today's access token for you. (Check Zerodha's site for the current Kite Connect pricing.)
- **US + news:** a free key from https://finnhub.io as `FINNHUB_KEY`

### 4. Start it
```bash
npm start
```
Press **F11** (Windows) or **Ctrl+Cmd+F** (Mac) for full screen.

---

## Optional: voice input (whisper.cpp)
```bash
git clone https://github.com/ggerganov/whisper.cpp
cd whisper.cpp
cmake -B build && cmake --build build -j --config Release
sh ./models/download-ggml-model.sh base.en
```
Then set the full paths in `.env`:
```
WHISPER_BIN=/full/path/whisper.cpp/build/bin/whisper-cli
WHISPER_MODEL=/full/path/whisper.cpp/models/ggml-base.en.bin
```
On Windows the program is `build\bin\Release\whisper-cli.exe`.

## Optional: chart control (TradingView)
Use the open-source TradingView MCP bridge with Claude Code to change symbols and draw levels on your real charts:
```bash
git clone https://github.com/tradesdontlie/tradingview-mcp.git ~/tradingview-mcp
cd ~/tradingview-mcp && npm install
open -a TradingView --args --remote-debugging-port=9222      # Mac (Windows: scripts\launch_tv_debug.bat)
claude mcp add --scope user tradingview -- node ~/tradingview-mcp/src/server.js
```

## Optional: the world-map screen
The globe and shipping-route screen in the reel is **World Monitor** (open source). Open https://finance.worldmonitor.app or run it yourself:
```bash
git clone https://github.com/koala73/worldmonitor.git && cd worldmonitor
npm install && npm run dev:finance
```

---

## Things to try saying
- “Wake up.” (or tap the orb, or open both hands)
- “What's the Nifty mood today?”
- “Any FII news?” / “What's moving oil?”
- “Chart levels on Bank Nifty.”
- “Buy 50 Reliance with stop 1180.” → PILOT drafts it, SENTINEL checks it
- “Show my journal.”

## Editing
- Calendar dates (FOMC, RBI policy): `lib/events.js`. Check the official sites and edit the lists.
- Agent names, colours and positions: top of `renderer/app.js`
- Risk limit and starting capital: `.env`
- Your paper book and journal live in the app's data folder as `ledger.json`

## Troubleshooting
- **“BRAIN OFFLINE”**: `ANTHROPIC_API_KEY` is missing or wrong.
- **India prices show “—”**: run `npm run kite-login` again (the token expires daily).
- **No voices**: install extra system voices (Windows: Settings › Time & language › Speech; Mac: System Settings › Accessibility › Spoken Content).
- **Hand tracking off**: allow camera access, or set `HAND_CONTROL=off`. The tracker downloads from the internet on first run.

Built with Claude. MIT license. Open-source tools belong to their authors.
