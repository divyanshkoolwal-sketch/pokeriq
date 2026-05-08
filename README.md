# PokerIQ

> Where watching poker becomes playing poker.

PokerIQ replays famous televised hands as live, interactive multi-table sessions: a Claude-driven Game Master narrates the action, the AI plays the historical opponents in character, and humans drop in via Socket.IO to make their own decisions at the same decision points. Settlements run on the XRP Ledger.

## Stack

- **Server** — Node.js + Express + Socket.IO, Anthropic Claude (game master + opponents), XRPL settlement
- **Client** — React + Vite, Framer Motion, Socket.IO client, XRPL JS

## Layout

```
server/
  index.js              Express + Socket.IO entry
  gameManager.js        Session/state lifecycle
  autoGameEngine.js     AI-vs-AI auto-play loop
  claudeService.js      Anthropic calls (GM + opponent personas)
  xrplService.js        XRPL prize-pool settlement
  socketHandlers.js     Realtime events
  hands/                Famous hand JSON (Moneymaker bluff, Hellmuth, Polk-Galfond, …)
client/
  src/                  React app
```

## Quick start

```bash
# 1. Configure
cp server/.env.example server/.env
# add ANTHROPIC_API_KEY

# 2. Install
npm run install:all

# 3. Run
# Terminal 1
npm run dev:server     # http://localhost:3001
# Terminal 2
npm run dev:client     # http://localhost:3000
```

Append `?gm=true` to the URL to open the Game Master panel.

## Environment

Server (`server/.env`):

```
ANTHROPIC_API_KEY=sk-ant-...
PORT=3001
```

Never commit real keys — `.env` is gitignored; `.env.example` is the template.

## License

Private — all rights reserved.
