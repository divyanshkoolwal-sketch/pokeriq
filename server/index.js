import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { registerSocketHandlers } from './socketHandlers.js';

const PORT = process.env.PORT || 3001;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';

// ─── Express setup ─────────────────────────────────────────────────────────
const app = express();

app.use(
  cors({
    origin: [CLIENT_URL, 'http://localhost:3000', 'http://localhost:5173'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);

app.use(express.json());

// ─── Health check ──────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'PokerIQ Server',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

// ─── REST routes (supplemental to sockets) ─────────────────────────────────
app.get('/api/sessions', (_req, res) => {
  // Import inline to avoid circular deps
  import('./gameManager.js').then(({ gameManager }) => {
    const sessions = [];
    for (const [id, session] of gameManager.sessions.entries()) {
      sessions.push({
        id,
        phase: session.gamePhase,
        playerCount: session.players.length,
        handCount: session.handHistory?.length || 0,
        prizePool: session.prizePool,
      });
    }
    res.json({ sessions });
  });
});

app.get('/api/sessions/:sessionId', (req, res) => {
  import('./gameManager.js').then(({ gameManager }) => {
    const state = gameManager.getSessionState(req.params.sessionId);
    if (!state) {
      return res.status(404).json({ error: 'Session not found' });
    }
    res.json({ state });
  });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ─── HTTP + Socket.io server ───────────────────────────────────────────────
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: [CLIENT_URL, 'http://localhost:3000', 'http://localhost:5173'],
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

// Register all socket event handlers
registerSocketHandlers(io);

// ─── Start ─────────────────────────────────────────────────────────────────
httpServer.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════╗
║          PokerIQ Server  v1.0.0          ║
╠══════════════════════════════════════════╣
║  HTTP  : http://localhost:${PORT}           ║
║  WS    : ws://localhost:${PORT}             ║
║  CORS  : ${CLIENT_URL.padEnd(31)}║
╚══════════════════════════════════════════╝
  `);
});

export { app, io };
