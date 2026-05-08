import { gameManager, GAME_PHASES } from './gameManager.js';
import { scoreDecision, reviewHand } from './claudeService.js';
import { distributePrizes, calculatePrizeDistribution, getBalance } from './xrplService.js';
import { loadAllHands, getHandById } from './handLoader.js';
import { autoPlayHand } from './autoGameEngine.js';

export function registerSocketHandlers(io) {
  io.on('connection', (socket) => {
    console.log(`[socket] connected: ${socket.id}`);

    // ── hands:list ────────────────────────────────────────────────────────
    socket.on('hands:list', () => {
      try {
        const hands = loadAllHands();
        socket.emit('hands:list:response', {
          hands: hands.map(h => ({
            id: h.id,
            title: h.title,
            event: h.event,
            description: h.description,
            seatCount: h.seats?.length || 0,
          })),
        });
      } catch (err) {
        socket.emit('hands:list:response', { hands: [], error: err.message });
      }
    });

    // ── hands:get ─────────────────────────────────────────────────────────
    socket.on('hands:get', ({ id } = {}) => {
      try {
        const hand = getHandById(id);
        socket.emit('hands:get:response', { hand: hand || null });
      } catch (err) {
        socket.emit('hands:get:response', { hand: null, error: err.message });
      }
    });

    // ── session:create ────────────────────────────────────────────────────
    socket.on('session:create', (data = {}) => {
      try {
        const session = gameManager.createSession({
          buyIn: data.buyIn || 10,
          alias: data.alias || 'GM',
        });
        // Auto-join GM as a player so they can select hero and participate
        gameManager.joinSession(session.id, socket.id, data.walletAddress || null, data.alias || 'GM');
        socket.join(session.id);
        socket.emit('session:created', {
          sessionId: session.id,
          state: gameManager.getSessionState(session.id),
        });
        console.log(`[session:create] ${session.id}`);
      } catch (err) {
        socket.emit('error', { event: 'session:create', message: err.message });
      }
    });

    // ── session:join ──────────────────────────────────────────────────────
    socket.on('session:join', (data = {}) => {
      try {
        const { sessionId, walletAddress, alias } = data;
        if (!sessionId) throw new Error('sessionId required');

        // Allow joining even if hand in progress (spectator mode)
        let session;
        try {
          session = gameManager.joinSession(sessionId, socket.id, walletAddress || null, alias || null);
        } catch (joinErr) {
          // If session in progress, still let them observe
          session = gameManager.sessions.get(sessionId);
          if (!session) throw joinErr;
        }

        socket.join(sessionId);
        socket.emit('session:joined', {
          sessionId,
          playerId: socket.id,
          state: gameManager.getSessionState(sessionId),
        });
        socket.to(sessionId).emit('session:state', {
          state: gameManager.getSessionState(sessionId),
          event: 'player_joined',
        });
        console.log(`[session:join] ${socket.id} → ${sessionId}`);
      } catch (err) {
        socket.emit('error', { event: 'session:join', message: err.message });
      }
    });

    // ── hero:select ───────────────────────────────────────────────────────
    socket.on('hero:select', (data = {}) => {
      try {
        const { sessionId, seat } = data;
        if (!sessionId || seat === undefined) throw new Error('sessionId and seat required');

        gameManager.setHeroSeat(sessionId, socket.id, seat);
        // Do NOT clear the hero timer — let it fire to auto-start the hand

        io.to(sessionId).emit('hero:selected', {
          socketId: socket.id,
          seat,
          state: gameManager.getSessionState(sessionId),
        });
      } catch (err) {
        socket.emit('error', { event: 'hero:select', message: err.message });
      }
    });

    // ── decision:submit ───────────────────────────────────────────────────
    socket.on('decision:submit', async (data = {}) => {
      try {
        const { sessionId, decision } = data;
        if (!sessionId || !decision) throw new Error('sessionId and decision required');

        const session = gameManager.submitViewerDecision(sessionId, socket.id, decision);
        const hand = session.currentHand;
        if (!hand) throw new Error('No active hand');

        const player = session.players.find((p) => p.socketId === socket.id);
        const heroSeat = player?.heroSeat;
        const seatObj = heroSeat !== null && heroSeat !== undefined
          ? hand.seats.find((s) => s.position === heroSeat)
          : null;
        const heroCards = seatObj?.holeCards || [];

        const boardCards = buildBoardCards(hand);
        const stacks = buildStacks(hand);
        const actualDecision = hand.actualDecision;

        if (actualDecision) {
          const scoreResult = await scoreDecision({
            boardState: boardCards.join(', ') || 'none',
            heroCards,
            actionHistory: hand.actionHistory,
            pot: hand.pot,
            stacks,
            viewerDecision: decision,
            actualDecision,
            street: hand.currentStreet,
          });

          gameManager.applyScore(sessionId, socket.id, scoreResult);

          socket.emit('decision:scored', {
            sessionId, street: hand.currentStreet, decision, scoreResult, actualDecision,
            leaderboard: gameManager.getSessionState(sessionId).leaderboard,
          });

          io.to(sessionId).emit('decision:reveal', {
            sessionId, socketId: socket.id,
            alias: player?.alias,
            viewerDecision: decision, actualDecision, scoreResult,
          });

          io.to(sessionId).emit('leaderboard:update', {
            leaderboard: gameManager.getSessionState(sessionId).leaderboard,
          });
        } else {
          socket.emit('decision:received', {
            sessionId, decision,
            message: 'Decision recorded. Waiting for actual action.',
          });
        }
      } catch (err) {
        console.error('[decision:submit]', err.message);
        socket.emit('error', { event: 'decision:submit', message: err.message });
      }
    });

    // ── gm:start_hand ─────────────────────────────────────────────────────
    socket.on('gm:start_hand', async (data = {}) => {
      try {
        const { sessionId, handData, handId } = data;
        if (!sessionId) throw new Error('sessionId required');

        // Load hand: prefer full handData, fallback to handId lookup
        let hand = handData;
        if (!hand && handId) {
          hand = getHandById(handId);
          if (!hand) throw new Error(`Hand ${handId} not found`);
        }
        if (!hand) throw new Error('handData or handId required');

        // Normalize hand for gameManager
        // flop/turn/river stored server-side in _allCommunityCards, revealed street by street
        const normalizedHandData = {
          seats: (hand.seats || []).map((s, i) => ({
            position: s.position !== undefined ? s.position : i,
            playerName: s.playerName || `Player ${i + 1}`,
            stackSize: s.stackSize || 10000,
            holeCards: s.holeCards || [],
            folded: false,
          })),
          // All community cards stored for progressive reveal — NOT sent to clients yet
          flop: hand.streets?.flop?.cards || [],
          turn: hand.streets?.turn?.card || null,
          river: hand.streets?.river?.card || null,
          pot: hand.startingPot || 0,
          handTitle: hand.title,
          narrative: hand.narrative,
        };

        const session = gameManager.startHand(sessionId, normalizedHandData);

        // Store raw hand data on session for autoGameEngine
        session._rawHand = hand;

        io.to(sessionId).emit('hand:started', {
          sessionId,
          handTitle: hand.title,
          event: hand.event,
          hand: session.currentHand,
          state: gameManager.getSessionState(sessionId),
        });

        io.to(sessionId).emit('hero:selection:open', {
          sessionId,
          seats: session.currentHand.seats.map((s) => ({
            position: s.position,
            playerName: s.playerName,
            stackSize: s.stackSize,
          })),
          timeoutMs: 10000,
        });

        // 10-second hero selection timer → auto-assign any unselected heroes → auto-play hand
        gameManager.setHeroSelectionTimer(sessionId, () => {
          const s = gameManager.sessions.get(sessionId);
          if (!s) return;
          const unassigned = s.players.filter((p) => p.heroSeat === null);
          unassigned.forEach((p, i) => {
            const fallback = s.currentHand?.seats[i % s.currentHand.seats.length]?.position ?? 0;
            try { gameManager.setHeroSeat(sessionId, p.socketId, fallback); } catch (_) {}
          });
          io.to(sessionId).emit('hero:selection:closed', {
            sessionId,
            state: gameManager.getSessionState(sessionId),
          });
          // Start fully automatic hand play
          autoPlayHand(io, sessionId, gameManager, hand, scoreDecision, reviewHand);
        }, 10000);

        console.log(`[gm:start_hand] "${hand.title}" in ${sessionId}`);
      } catch (err) {
        console.error('[gm:start_hand]', err.message);
        socket.emit('error', { event: 'gm:start_hand', message: err.message });
      }
    });

    // ── gm:request_decision ───────────────────────────────────────────────
    socket.on('gm:request_decision', (data = {}) => {
      try {
        const { sessionId, street, callAmount = 0, availableActions, timeoutMs = 15000 } = data;
        if (!sessionId) throw new Error('sessionId required');

        const session = gameManager.sessions.get(sessionId);
        if (!session || !session.currentHand) throw new Error('No active hand');

        // Reset viewer decisions for this decision point
        session.currentHand.viewerDecisions = {};
        session.currentHand.actualDecision = null;
        session.gamePhase = GAME_PHASES.PLAYER_ACTION;

        io.to(sessionId).emit('decision:request', {
          sessionId,
          requestId: Date.now(),
          street: street || session.currentHand.currentStreet,
          pot: session.currentHand.pot,
          callAmount,
          availableActions: availableActions || ['FOLD', 'CHECK', 'CALL', 'RAISE'],
          timeoutMs,
        });

        // 15-second timeout
        gameManager.setDecisionTimer(sessionId, () => {
          io.to(sessionId).emit('decision:timeout', { sessionId });
        }, timeoutMs);

        console.log(`[gm:request_decision] in ${sessionId}`);
      } catch (err) {
        socket.emit('error', { event: 'gm:request_decision', message: err.message });
      }
    });

    // ── gm:action ─────────────────────────────────────────────────────────
    socket.on('gm:action', async (data = {}) => {
      try {
        const { sessionId, action } = data;
        if (!sessionId || !action) throw new Error('sessionId and action required');

        const session = gameManager.gmAction(sessionId, action);
        const hand = session.currentHand;

        io.to(sessionId).emit('gm:action:broadcast', {
          sessionId, action, pot: hand.pot,
          actionHistory: hand.actionHistory,
          state: gameManager.getSessionState(sessionId),
        });

        // Score any pending viewer decisions
        const pending = Object.entries(hand.viewerDecisions).filter(([, d]) => !d.scored);
        for (const [vSocketId, vDecision] of pending) {
          const vPlayer = session.players.find((p) => p.socketId === vSocketId);
          const seatObj = vPlayer?.heroSeat !== null && vPlayer?.heroSeat !== undefined
            ? hand.seats.find((s) => s.position === vPlayer.heroSeat)
            : null;

          try {
            const scoreResult = await scoreDecision({
              boardState: buildBoardCards(hand).join(', ') || 'none',
              heroCards: seatObj?.holeCards || [],
              actionHistory: hand.actionHistory,
              pot: hand.pot,
              stacks: buildStacks(hand),
              viewerDecision: vDecision.decision,
              actualDecision: action,
              street: hand.currentStreet,
            });

            gameManager.applyScore(sessionId, vSocketId, scoreResult);

            io.to(vSocketId).emit('decision:scored', {
              sessionId,
              street: hand.currentStreet,
              decision: vDecision.decision,
              actualDecision: action,
              scoreResult,
              leaderboard: gameManager.getSessionState(sessionId).leaderboard,
            });

            io.to(sessionId).emit('decision:reveal', {
              sessionId, socketId: vSocketId,
              alias: vPlayer?.alias,
              viewerDecision: vDecision.decision,
              actualDecision: action,
              scoreResult,
            });
          } catch (scoreErr) {
            console.error(`[gm:action] scoring error for ${vSocketId}:`, scoreErr.message);
          }
        }

        io.to(sessionId).emit('leaderboard:update', {
          leaderboard: gameManager.getSessionState(sessionId).leaderboard,
        });

        console.log(`[gm:action] ${JSON.stringify(action)} in ${sessionId}`);
      } catch (err) {
        console.error('[gm:action]', err.message);
        socket.emit('error', { event: 'gm:action', message: err.message });
      }
    });

    // ── gm:next_street ────────────────────────────────────────────────────
    socket.on('gm:next_street', (data = {}) => {
      try {
        const { sessionId, streetData = {} } = data;
        if (!sessionId) throw new Error('sessionId required');

        const session = gameManager.advanceStreet(sessionId, streetData);

        if (session.gamePhase === GAME_PHASES.HAND_COMPLETE) {
          io.to(sessionId).emit('hand:complete', {
            sessionId, state: gameManager.getSessionState(sessionId),
          });
        } else {
          io.to(sessionId).emit('street:advanced', {
            sessionId,
            street: session.currentHand.currentStreet,
            communityCards: session.currentHand.communityCards,
            pot: session.currentHand.pot,
            state: gameManager.getSessionState(sessionId),
          });
        }
      } catch (err) {
        socket.emit('error', { event: 'gm:next_street', message: err.message });
      }
    });

    // ── gm:reveal_actual ──────────────────────────────────────────────────
    socket.on('gm:reveal_actual', async (data = {}) => {
      try {
        const { sessionId, actualDecision } = data;
        if (!sessionId) throw new Error('sessionId required');

        const session = gameManager.sessions.get(sessionId);
        if (!session || !session.currentHand) throw new Error('No active hand');

        // Use provided actualDecision or fall back to last recorded
        const actual = actualDecision || session.currentHand.actualDecision;
        if (actual) {
          session.currentHand.actualDecision = actual;
        }
        session.gamePhase = GAME_PHASES.REVEAL;

        const hand = session.currentHand;
        const pending = Object.entries(hand.viewerDecisions).filter(([, d]) => !d.scored);

        for (const [vSocketId, vDecision] of pending) {
          const vPlayer = session.players.find((p) => p.socketId === vSocketId);
          const seatObj = vPlayer?.heroSeat !== null
            ? hand.seats.find((s) => s.position === vPlayer.heroSeat)
            : null;

          try {
            const scoreResult = await scoreDecision({
              boardState: buildBoardCards(hand).join(', ') || 'none',
              heroCards: seatObj?.holeCards || [],
              actionHistory: hand.actionHistory,
              pot: hand.pot,
              stacks: buildStacks(hand),
              viewerDecision: vDecision.decision,
              actualDecision: actual,
              street: hand.currentStreet,
            });

            gameManager.applyScore(sessionId, vSocketId, scoreResult);

            io.to(vSocketId).emit('decision:scored', {
              sessionId, street: hand.currentStreet, decision: vDecision.decision,
              actualDecision: actual, scoreResult,
              leaderboard: gameManager.getSessionState(sessionId).leaderboard,
            });
          } catch (e) {
            console.error(`[gm:reveal_actual] scoring error:`, e.message);
          }
        }

        io.to(sessionId).emit('decision:reveal', {
          sessionId, actualDecision: actual,
          pot: hand.pot, state: gameManager.getSessionState(sessionId),
        });

        io.to(sessionId).emit('leaderboard:update', {
          leaderboard: gameManager.getSessionState(sessionId).leaderboard,
        });
      } catch (err) {
        console.error('[gm:reveal_actual]', err.message);
        socket.emit('error', { event: 'gm:reveal_actual', message: err.message });
      }
    });

    // ── gm:end_hand ───────────────────────────────────────────────────────
    socket.on('gm:end_hand', async (data = {}) => {
      try {
        const { sessionId } = data;
        if (!sessionId) throw new Error('sessionId required');

        const session = gameManager.sessions.get(sessionId);
        if (!session || !session.currentHand) throw new Error('No active hand');

        const hand = session.currentHand;

        const handReview = await reviewHand({
          handHistory: hand.actionHistory,
          viewerDecisions: hand.viewerDecisions,
          heroCards: hand.seats[0]?.holeCards || [],
          communityCards: hand.communityCards,
          pot: hand.pot,
          handTitle: hand.handTitle,
        }).catch((err) => {
          console.error('[gm:end_hand] reviewHand error:', err.message);
          return {
            perDecisionBreakdown: [],
            narrative: 'Great hand! Review unavailable right now.',
            keyMoment: '',
            overallScore: 50,
          };
        });

        gameManager.completeHand(sessionId, handReview);

        io.to(sessionId).emit('hand:complete', {
          sessionId,
          review: handReview,
          state: gameManager.getSessionState(sessionId),
        });

        io.to(sessionId).emit('leaderboard:update', {
          leaderboard: gameManager.getSessionState(sessionId).leaderboard,
        });

        console.log(`[gm:end_hand] Hand ended in ${sessionId}`);
      } catch (err) {
        console.error('[gm:end_hand]', err.message);
        socket.emit('error', { event: 'gm:end_hand', message: err.message });
      }
    });

    // ── session:get_state ─────────────────────────────────────────────────
    socket.on('session:get_state', (data = {}) => {
      try {
        const { sessionId } = data;
        if (!sessionId) throw new Error('sessionId required');
        const state = gameManager.getSessionState(sessionId);
        if (!state) throw new Error('Session not found');
        socket.emit('session:state', { state });
      } catch (err) {
        socket.emit('error', { event: 'session:get_state', message: err.message });
      }
    });

    // ── xrpl:balance:check ────────────────────────────────────────────────
    socket.on('xrpl:balance:check', async (data = {}) => {
      try {
        const { address } = data;
        if (!address) throw new Error('address required');
        const balance = await getBalance(address);
        socket.emit('xrpl:balance', { address, balance });
      } catch (err) {
        socket.emit('error', { event: 'xrpl:balance:check', message: err.message });
      }
    });

    // ── disconnect ────────────────────────────────────────────────────────
    socket.on('disconnect', (reason) => {
      console.log(`[socket] disconnected: ${socket.id} (${reason})`);
      for (const [sessionId, session] of gameManager.sessions.entries()) {
        const player = session.players.find((p) => p.socketId === socket.id);
        if (player) {
          io.to(sessionId).emit('player:disconnected', {
            sessionId, socketId: socket.id, alias: player.alias,
          });
        }
      }
    });
  });
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildBoardCards(hand) {
  return [
    ...(hand.communityCards?.flop || []),
    hand.communityCards?.turn,
    hand.communityCards?.river,
  ].filter(Boolean);
}

function buildStacks(hand) {
  const stacks = {};
  hand.seats.forEach((s) => {
    stacks[`seat_${s.position}`] = s.stackSize;
  });
  return stacks;
}
