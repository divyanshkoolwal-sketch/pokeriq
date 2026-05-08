import { v4 as uuidv4 } from 'uuid';

// Game phases
export const GAME_PHASES = {
  LOBBY: 'lobby',
  HERO_SELECTION: 'hero_selection',
  DEALING: 'dealing',
  PLAYER_ACTION: 'player_action',
  REVEAL: 'reveal',
  HAND_COMPLETE: 'hand_complete',
  SESSION_END: 'session_end',
};

class GameManager {
  constructor() {
    this.sessions = new Map();
    this.timers = new Map(); // sessionId -> { heroTimer, decisionTimer }
  }

  createSession({ buyIn = 10, alias = 'GM' } = {}) {
    const id = uuidv4();
    const session = {
      id,
      players: [],
      gamePhase: GAME_PHASES.LOBBY,
      currentHand: null,
      handHistory: [],
      leaderboard: [],
      prizePool: 0,
      buyIn,
      gmAlias: alias,
      createdAt: Date.now(),
    };
    this.sessions.set(id, session);
    return session;
  }

  joinSession(sessionId, socketId, wallet, alias) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Session ${sessionId} not found`);
    // Prevent duplicate socket joins
    const existing = session.players.find((p) => p.socketId === socketId);
    if (existing) return session;

    const player = {
      socketId,
      walletAddress: wallet || null,
      alias: alias || `Player${session.players.length + 1}`,
      heroSeat: null,
      score: 0,
      evTotal: 0,
      decisionsCount: 0,
      handsPlayed: 0,
    };

    session.players.push(player);
    session.prizePool += session.buyIn;
    this._updateLeaderboard(session);
    return session;
  }

  startHand(sessionId, handData) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Session ${sessionId} not found`);

    const handId = uuidv4();

    // Build seats from provided data or defaults
    const seats = (handData.seats || []).map((s, i) => ({
      position: s.position !== undefined ? s.position : i,
      playerName: s.playerName || `Player${i + 1}`,
      stackSize: s.stackSize || 1000,
      holeCards: s.holeCards || [],
      folded: false,
      isHero: false,
    }));

    session.currentHand = {
      handId,
      seats,
      // _allCommunityCards holds all cards server-side for progressive reveal
      _allCommunityCards: {
        flop: handData.flop || [],
        turn: handData.turn || null,
        river: handData.river || null,
      },
      // communityCards holds only what has been revealed so far
      communityCards: { flop: [], turn: null, river: null },
      pot: handData.pot || 0,
      actionHistory: [],
      currentStreet: 'preflop',
      heroSeat: null,
      activePlayer: handData.activePlayer !== undefined ? handData.activePlayer : null,
      viewerDecisions: {},
      actualDecision: null,
      streetComplete: false,
    };

    session.gamePhase = GAME_PHASES.HERO_SELECTION;

    // Reset hero seat for each player for new hand
    session.players.forEach((p) => {
      p.heroSeat = null;
    });

    return session;
  }

  setHeroSeat(sessionId, socketId, seat) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Session ${sessionId} not found`);
    if (!session.currentHand) throw new Error('No active hand');
    if (session.gamePhase !== GAME_PHASES.HERO_SELECTION) {
      throw new Error('Not in hero selection phase');
    }

    const seatNum = parseInt(seat, 10);
    const seatExists = session.currentHand.seats.find((s) => s.position === seatNum);
    if (!seatExists) throw new Error(`Seat ${seat} does not exist`);

    const player = session.players.find((p) => p.socketId === socketId);
    if (!player) throw new Error('Player not found in session');

    player.heroSeat = seatNum;
    return session;
  }

  requestDecision(sessionId, position) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Session ${sessionId} not found`);
    if (!session.currentHand) throw new Error('No active hand');

    session.currentHand.activePlayer = position;
    session.currentHand.viewerDecisions = {};
    session.currentHand.actualDecision = null;
    session.gamePhase = GAME_PHASES.PLAYER_ACTION;
    return session;
  }

  submitViewerDecision(sessionId, socketId, decision) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Session ${sessionId} not found`);
    if (!session.currentHand) throw new Error('No active hand');

    // Record the decision keyed by socketId
    session.currentHand.viewerDecisions[socketId] = {
      decision,
      timestamp: Date.now(),
      scored: false,
    };

    return session;
  }

  gmAction(sessionId, action) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Session ${sessionId} not found`);
    if (!session.currentHand) throw new Error('No active hand');

    const { player, move, amount } = action;

    // Record the actual action
    session.currentHand.actionHistory.push({
      player,
      move,
      amount: amount || 0,
      street: session.currentHand.currentStreet,
      timestamp: Date.now(),
    });

    // Update pot on bet/call/raise
    if (['bet', 'call', 'raise'].includes(move)) {
      session.currentHand.pot += amount || 0;
    }

    // Mark seat as folded
    if (move === 'fold') {
      const seatObj = session.currentHand.seats.find((s) => s.position === player);
      if (seatObj) seatObj.folded = true;
    }

    session.currentHand.actualDecision = action;
    session.gamePhase = GAME_PHASES.REVEAL;

    return session;
  }

  advanceStreet(sessionId, streetData = {}) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Session ${sessionId} not found`);
    if (!session.currentHand) throw new Error('No active hand');

    const streets = ['preflop', 'flop', 'turn', 'river'];
    const currentIndex = streets.indexOf(session.currentHand.currentStreet);

    if (currentIndex < streets.length - 1) {
      session.currentHand.currentStreet = streets[currentIndex + 1];
      const all = session.currentHand._allCommunityCards || {};

      // Reveal community cards progressively as streets advance
      // streetData can override (custom GM input), otherwise use stored hand data
      if (session.currentHand.currentStreet === 'flop') {
        session.currentHand.communityCards.flop =
          (streetData.flop && streetData.flop.length > 0) ? streetData.flop : (all.flop || []);
      }
      if (session.currentHand.currentStreet === 'turn') {
        session.currentHand.communityCards.turn =
          streetData.turn || all.turn || null;
      }
      if (session.currentHand.currentStreet === 'river') {
        session.currentHand.communityCards.river =
          streetData.river || all.river || null;
      }

      // Reset decisions for this new street
      session.currentHand.viewerDecisions = {};
      session.currentHand.actualDecision = null;
      // Phase goes to dealing — GM must explicitly request viewer decisions
      session.gamePhase = GAME_PHASES.DEALING;
    } else {
      // River done — hand complete
      session.gamePhase = GAME_PHASES.HAND_COMPLETE;
    }

    return session;
  }

  revealActualDecision(sessionId, actualDecision) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Session ${sessionId} not found`);
    if (!session.currentHand) throw new Error('No active hand');

    session.currentHand.actualDecision = actualDecision;
    session.gamePhase = GAME_PHASES.REVEAL;
    return session;
  }

  applyScore(sessionId, socketId, scoreResult) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Session ${sessionId} not found`);

    const player = session.players.find((p) => p.socketId === socketId);
    if (!player) return session;

    const points = scoreResult.score || 0;
    player.score += points;
    player.evTotal += parseFloat(scoreResult.viewerEV) || 0;
    player.decisionsCount += 1;

    // Mark decision as scored
    if (session.currentHand && session.currentHand.viewerDecisions[socketId]) {
      session.currentHand.viewerDecisions[socketId].scored = true;
      session.currentHand.viewerDecisions[socketId].scoreResult = scoreResult;
    }

    this._updateLeaderboard(session);
    return session;
  }

  completeHand(sessionId, handReview) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Session ${sessionId} not found`);
    if (!session.currentHand) throw new Error('No active hand');

    // Archive hand
    session.handHistory.push({
      ...session.currentHand,
      review: handReview,
      completedAt: Date.now(),
    });

    // Update handsPlayed
    session.players.forEach((p) => {
      p.handsPlayed += 1;
    });

    session.currentHand = null;
    session.gamePhase = GAME_PHASES.LOBBY;
    this._updateLeaderboard(session);
    return session;
  }

  endSession(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Session ${sessionId} not found`);
    session.gamePhase = GAME_PHASES.SESSION_END;
    this._clearTimers(sessionId);
    return session;
  }

  calculateScores(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Session ${sessionId} not found`);
    this._updateLeaderboard(session);
    return session.leaderboard;
  }

  getSessionState(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) return null;

    // Sanitize: don't expose other players' hole cards to viewers
    return {
      id: session.id,
      gamePhase: session.gamePhase,
      players: session.players.map((p) => ({
        socketId: p.socketId,
        alias: p.alias,
        heroSeat: p.heroSeat,
        score: p.score,
        evTotal: p.evTotal,
        decisionsCount: p.decisionsCount,
        handsPlayed: p.handsPlayed,
        hasWallet: !!p.walletAddress,
      })),
      currentHand: session.currentHand
        ? {
            handId: session.currentHand.handId,
            seats: session.currentHand.seats.map((s) => ({
              position: s.position,
              playerName: s.playerName,
              stackSize: s.stackSize,
              folded: s.folded,
              // Always expose hole cards — clients only render the hero's cards face-up
              holeCards: s.holeCards || [],
            })),
            communityCards: session.currentHand.communityCards,
            pot: session.currentHand.pot,
            currentStreet: session.currentHand.currentStreet,
            heroSeat: session.currentHand.heroSeat,
            activePlayer: session.currentHand.activePlayer,
            actionHistory: session.currentHand.actionHistory,
          }
        : null,
      leaderboard: session.leaderboard,
      prizePool: session.prizePool,
      buyIn: session.buyIn,
      handCount: session.handHistory.length,
    };
  }

  // ----- Private helpers -----

  _updateLeaderboard(session) {
    session.leaderboard = session.players
      .map((p) => ({
        socketId: p.socketId,
        alias: p.alias,
        score: p.score,
        evTotal: p.evTotal,
        decisionsCount: p.decisionsCount,
      }))
      .sort((a, b) => b.score - a.score);
  }

  setHeroSelectionTimer(sessionId, callback, ms = 10000) {
    this._clearHeroTimer(sessionId);
    const timer = setTimeout(() => {
      callback();
    }, ms);
    const existing = this.timers.get(sessionId) || {};
    this.timers.set(sessionId, { ...existing, heroTimer: timer });
  }

  setDecisionTimer(sessionId, callback, ms = 15000) {
    this._clearDecisionTimer(sessionId);
    const timer = setTimeout(() => {
      callback();
    }, ms);
    const existing = this.timers.get(sessionId) || {};
    this.timers.set(sessionId, { ...existing, decisionTimer: timer });
  }

  _clearHeroTimer(sessionId) {
    const timers = this.timers.get(sessionId);
    if (timers && timers.heroTimer) {
      clearTimeout(timers.heroTimer);
      timers.heroTimer = null;
    }
  }

  _clearDecisionTimer(sessionId) {
    const timers = this.timers.get(sessionId);
    if (timers && timers.decisionTimer) {
      clearTimeout(timers.decisionTimer);
      timers.decisionTimer = null;
    }
  }

  _clearTimers(sessionId) {
    this._clearHeroTimer(sessionId);
    this._clearDecisionTimer(sessionId);
  }
}

// Singleton export
export const gameManager = new GameManager();
export default GameManager;
