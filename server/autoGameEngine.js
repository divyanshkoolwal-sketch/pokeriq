/**
 * autoGameEngine.js
 * Runs an entire hand automatically after hero selection closes.
 * Flow per street:
 *   1. Advance street (reveal community cards) — skipped for preflop
 *   2. Open 15-second decision window → viewers submit decisions
 *   3. Reveal the hero's actual action from the hand JSON
 *   4. Score all viewer decisions via Claude
 *   5. Wait 3.5s before next street
 * After all streets: trigger Claude full hand review.
 */

const DECISION_WINDOW_MS = 15000;
const STREET_REVEAL_PAUSE_MS = 2000; // pause after revealing new community cards
const BETWEEN_STREETS_MS = 3500;     // pause after scoring before next street

const STREETS = ['preflop', 'flop', 'turn', 'river'];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function autoPlayHand(io, sessionId, gameManager, hand, scoreDecisionFn, reviewHandFn) {
  const getSession = () => gameManager.sessions.get(sessionId);

  let session = getSession();
  if (!session || !session.currentHand) return;

  console.log(`[autoGameEngine] Starting "${hand.title}" in ${sessionId}`);

  for (const street of STREETS) {
    session = getSession();
    if (!session || !session.currentHand) return;

    // ── Advance street (reveal community cards) ─────────────────────────────
    if (street !== 'preflop') {
      try {
        const s = gameManager.advanceStreet(sessionId);
        io.to(sessionId).emit('street:advanced', {
          sessionId,
          street: s.currentHand.currentStreet,
          communityCards: s.currentHand.communityCards,
          pot: s.currentHand.pot,
          state: gameManager.getSessionState(sessionId),
        });
        console.log(`[autoGameEngine] → ${street}`);
      } catch (err) {
        console.error(`[autoGameEngine] advanceStreet error:`, err.message);
        return;
      }
      await sleep(STREET_REVEAL_PAUSE_MS);
    }

    session = getSession();
    if (!session || !session.currentHand) return;

    const streetData = hand.streets?.[street];
    if (!streetData?.actions?.length) {
      console.log(`[autoGameEngine] No actions for ${street}, skipping`);
      continue;
    }

    // ── Open decision window ────────────────────────────────────────────────
    session.currentHand.viewerDecisions = {};
    session.currentHand.actualDecision = null;
    session.gamePhase = 'player_action';

    io.to(sessionId).emit('decision:request', {
      sessionId,
      requestId: Date.now(),
      street,
      pot: session.currentHand.pot,
      callAmount: 0,
      availableActions: ['FOLD', 'CHECK', 'CALL', 'RAISE'],
      timeoutMs: DECISION_WINDOW_MS,
    });

    console.log(`[autoGameEngine] Decision window open (${DECISION_WINDOW_MS / 1000}s) on ${street}`);
    await sleep(DECISION_WINDOW_MS);

    // Notify all clients that the decision window is closed
    io.to(sessionId).emit('decision:timeout', { sessionId, street });

    session = getSession();
    if (!session || !session.currentHand) return;

    // ── Find the hero's actual action ───────────────────────────────────────
    // Prefer action from a designated decision point player; fall back to first action
    const decisionPoint = hand.decisionPoints?.find((dp) => dp.street === street);
    const heroPlayerName = decisionPoint?.player || hand.seats?.[0]?.playerName || '';

    let heroAction = streetData.actions.find(
      (a) => a.player?.toLowerCase() === heroPlayerName.toLowerCase(),
    );
    if (!heroAction) {
      // Fall back to most "interesting" action, then first action
      heroAction =
        streetData.actions.find((a) => !['check'].includes(a.action)) ||
        streetData.actions[0];
    }

    const actualDecision = heroAction
      ? { player: heroAction.player, move: heroAction.action, amount: heroAction.amount || 0 }
      : { player: heroPlayerName, move: 'check', amount: 0 };

    // Record actual decision
    session.currentHand.actualDecision = actualDecision;
    session.gamePhase = 'reveal';

    session.currentHand.actionHistory.push({
      player: actualDecision.player,
      move: actualDecision.move,
      amount: actualDecision.amount,
      street,
      timestamp: Date.now(),
    });

    if (['bet', 'call', 'raise'].includes(actualDecision.move)) {
      session.currentHand.pot += actualDecision.amount || 0;
    }

    // ── Score viewer decisions ──────────────────────────────────────────────
    const pending = Object.entries(session.currentHand.viewerDecisions).filter(
      ([, d]) => !d.scored,
    );
    console.log(`[autoGameEngine] Scoring ${pending.length} viewer decisions on ${street}`);

    for (const [vSocketId, vDecision] of pending) {
      const vPlayer = session.players.find((p) => p.socketId === vSocketId);
      const seatObj =
        vPlayer?.heroSeat !== null && vPlayer?.heroSeat !== undefined
          ? session.currentHand.seats.find((s) => s.position === vPlayer.heroSeat)
          : null;

      try {
        const boardCards = [
          ...(session.currentHand.communityCards?.flop || []),
          session.currentHand.communityCards?.turn,
          session.currentHand.communityCards?.river,
        ]
          .filter(Boolean)
          .map((c) => (typeof c === 'string' ? c : `${c.rank} of ${c.suit}`));

        const stacks = {};
        session.currentHand.seats.forEach((s) => {
          stacks[`seat_${s.position}`] = s.stackSize;
        });

        const scoreResult = await scoreDecisionFn({
          boardState: boardCards.join(', ') || 'none',
          heroCards: seatObj?.holeCards || [],
          actionHistory: session.currentHand.actionHistory,
          pot: session.currentHand.pot,
          stacks,
          viewerDecision: vDecision.decision,
          actualDecision,
          street,
        });

        gameManager.applyScore(sessionId, vSocketId, scoreResult);

        io.to(vSocketId).emit('decision:scored', {
          sessionId,
          street,
          decision: vDecision.decision,
          actualDecision,
          scoreResult,
          leaderboard: gameManager.getSessionState(sessionId).leaderboard,
        });

        io.to(sessionId).emit('decision:reveal', {
          sessionId,
          socketId: vSocketId,
          alias: vPlayer?.alias,
          viewerDecision: vDecision.decision,
          actualDecision,
          scoreResult,
        });
      } catch (err) {
        console.error(`[autoGameEngine] scoring error for ${vSocketId}:`, err.message);
      }
    }

    io.to(sessionId).emit('leaderboard:update', {
      leaderboard: gameManager.getSessionState(sessionId).leaderboard,
    });

    await sleep(BETWEEN_STREETS_MS);
  }

  // ── All streets done — Claude full hand review ──────────────────────────────
  session = getSession();
  if (!session?.currentHand) return;

  const finishedHand = session.currentHand;
  console.log(`[autoGameEngine] Generating Claude hand review for ${sessionId}...`);

  const handReview = await reviewHandFn({
    handHistory: finishedHand.actionHistory,
    viewerDecisions: finishedHand.viewerDecisions,
    heroCards: finishedHand.seats[0]?.holeCards || [],
    communityCards: finishedHand.communityCards,
    pot: finishedHand.pot,
    handTitle: finishedHand.handTitle,
  }).catch((err) => {
    console.error('[autoGameEngine] reviewHand error:', err.message);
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

  console.log(`[autoGameEngine] Auto-play complete for ${sessionId}`);
}
