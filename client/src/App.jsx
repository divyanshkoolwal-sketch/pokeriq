import React, { useState, useEffect, useCallback } from 'react';
import { AnimatePresence } from 'framer-motion';
import useSocket from './hooks/useSocket.js';
import useXRPL from './hooks/useXRPL.js';
import PlayerLobby from './components/PlayerLobby.jsx';
import GMLobby from './components/GMLobby.jsx';
import TableView from './components/TableView.jsx';
import DecisionPanel from './components/DecisionPanel.jsx';
import DecisionReveal from './components/DecisionReveal.jsx';
import HandReview from './components/HandReview.jsx';
import Leaderboard from './components/Leaderboard.jsx';
import GameMasterPanel from './components/GameMasterPanel.jsx';

const PHASES = {
  LOBBY: 'lobby',
  HERO_SELECTION: 'hero_selection',
  DEALING: 'dealing',
  PLAYER_ACTION: 'player_action',
  REVEAL: 'reveal',
  HAND_COMPLETE: 'hand_complete',
  SESSION_END: 'session_end',
};

export default function App() {
  const [sessionId, setSessionId] = useState(null);
  const [playerId] = useState(() => {
    const stored = localStorage.getItem('pokeriq_player_id');
    if (stored) return stored;
    const id = 'player_' + Math.random().toString(36).slice(2, 9);
    localStorage.setItem('pokeriq_player_id', id);
    return id;
  });
  const [playerAlias, setPlayerAlias] = useState(
    () => localStorage.getItem('pokeriq_alias') || 'Player'
  );
  const [gamePhase, setGamePhase] = useState(PHASES.LOBBY);
  const [sessionState, setSessionState] = useState(null);
  const [myDecisions, setMyDecisions] = useState([]);
  const [decisionRequest, setDecisionRequest] = useState(null);
  const [scoredDecision, setScoredDecision] = useState(null);
  const [handResult, setHandResult] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [xrplPayout, setXrplPayout] = useState(null);
  const [selectedHero, setSelectedHero] = useState(null);
  const [isGM, setIsGM] = useState(false);
  const [myScore, setMyScore] = useState(0);
  const [serverError, setServerError] = useState(null);
  const [gmInTable, setGmInTable] = useState(false);

  const { socket, emit, on, connected } = useSocket('http://localhost:3001');
  const { wallet, balance, address, loading: walletLoading } = useXRPL();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('gm') === 'true') setIsGM(true);
  }, []);

  const applyState = useCallback((rawData) => {
    if (!rawData) return;
    const state = rawData.state || rawData;
    if (!state || typeof state !== 'object') return;
    setSessionState(state);
    if (state.gamePhase) setGamePhase(state.gamePhase);
    if (state.id) setSessionId(state.id);
    if (Array.isArray(state.leaderboard)) setLeaderboard(state.leaderboard);
    // Recover selectedHero from server state if not set locally
    if (state.players && socket) {
      const me = state.players.find(p => p.socketId === socket.id);
      if (me && me.heroSeat !== null && me.heroSeat !== undefined) {
        setSelectedHero((prev) => prev !== null ? prev : me.heroSeat);
      }
    }
  }, [socket]);

  useEffect(() => {
    if (!socket) return;

    const offCreated = on('session:created', (data) => {
      const state = data.state || {};
      setSessionId(data.sessionId || state.id);
      setSessionState(state);
      setGamePhase(state.gamePhase || PHASES.LOBBY);
      if (state.leaderboard) setLeaderboard(state.leaderboard);
    });

    const offJoined = on('session:joined', (data) => {
      const state = data.state || {};
      setSessionId(data.sessionId || state.id);
      setSessionState(state);
      setGamePhase(state.gamePhase || PHASES.LOBBY);
      if (state.leaderboard) setLeaderboard(state.leaderboard);
    });

    const offState = on('session:state', (data) => {
      applyState(data);
    });

    const offHandStarted = on('hand:started', (data) => {
      applyState(data);
      setSelectedHero(null);
      setDecisionRequest(null);
      setScoredDecision(null);
      setMyDecisions([]);
      setGamePhase(PHASES.HERO_SELECTION);
    });

    const offHeroOpen = on('hero:selection:open', () => {
      setGamePhase(PHASES.HERO_SELECTION);
    });

    const offHeroSelected = on('hero:selected', (data) => {
      if (data.state) applyState(data.state);
    });

    const offHeroClosed = on('hero:selection:closed', (data) => {
      if (data?.state) applyState(data.state);
      // Always transition to dealing after hero selection closes
      setGamePhase(PHASES.DEALING);
    });

    const offStreet = on('street:advanced', (data) => {
      applyState(data);
      setScoredDecision(null);
      setDecisionRequest(null);
    });

    const offDecisionReq = on('decision:request', (data) => {
      setScoredDecision(null); // clear previous street's reveal
      setDecisionRequest({
        requestId: data.requestId || Date.now(),
        availableActions: data.availableActions || ['FOLD', 'CHECK', 'CALL', 'RAISE'],
        callAmount: data.callAmount || 0,
        pot: data.pot || 0,
        timeLimit: Math.round((data.timeoutMs || 15000) / 1000),
        street: data.street,
        position: data.position,
      });
      setGamePhase(PHASES.PLAYER_ACTION);
    });

    const offDecisionTimeout = on('decision:timeout', (data) => {
      // Server decision window closed -- clear the decision panel if player didn't submit
      setDecisionRequest(null);
    });

    const offDecisionScored = on('decision:scored', (data) => {
      const sr = data.scoreResult || {};
      const evStr = String(sr.viewerEV || '0');
      const evVal = parseFloat(evStr.replace(/[^0-9.-]/g, '')) || 0;

      setMyScore((prev) => {
        const newScore = prev + evVal;
        setScoredDecision({
          myAction: data.decision?.action,
          myAmount: data.decision?.amount || 0,
          actualAction: data.actualDecision?.move || data.actualDecision?.action || null,
          actualAmount: data.actualDecision?.amount || 0,
          evDelta: evVal,
          analysis: sr.explanation || sr.narrative || '',
          runningScore: newScore,
          viewerEV: sr.viewerEV,
          actualEV: sr.actualEV,
          score: sr.score || 0,
        });
        return newScore;
      });

      setMyDecisions((prev) => [...prev, {
        street: data.street || data.scoreResult?.street || '',
        myAction: data.decision?.action,
        myAmount: data.decision?.amount || 0,
        actualAction: data.actualDecision?.move || data.actualDecision?.action || null,
        actualAmount: data.actualDecision?.amount || 0,
        evDelta: evVal,
        score: sr.score || 0,
      }]);
      setGamePhase(PHASES.REVEAL);
    });

    const offReveal = on('decision:reveal', (data) => {
      // Only apply state if the data actually contains a state object
      if (data?.state) applyState(data.state);
    });

    const offGmBroadcast = on('gm:action:broadcast', (data) => {
      applyState(data);
    });

    const offHandComplete = on('hand:complete', (data) => {
      setHandResult(data.review || data);
      applyState(data);
      setGamePhase(PHASES.HAND_COMPLETE);
    });

    const offLeaderboard = on('leaderboard:update', (data) => {
      const lb = Array.isArray(data) ? data : (data?.leaderboard || []);
      setLeaderboard(lb);
    });

    const offPayout = on('xrpl:payout', (data) => {
      setXrplPayout(data);
    });

    const offError = on('error', (data) => {
      console.error('[socket error]', data);
      setServerError(data.message || 'Server error');
      setTimeout(() => setServerError(null), 4000);
    });

    return () => {
      offCreated(); offJoined(); offState(); offHandStarted();
      offHeroOpen(); offHeroSelected(); offHeroClosed(); offStreet();
      offDecisionReq(); offDecisionTimeout(); offDecisionScored(); offReveal();
      offGmBroadcast(); offHandComplete(); offLeaderboard();
      offPayout(); offError();
    };
  }, [socket, on, applyState]);

  const handleCreateSession = useCallback((buyIn) => {
    emit('session:create', { playerId, alias: playerAlias, walletAddress: address, buyIn });
  }, [emit, playerId, playerAlias, address]);

  const handleJoinSession = useCallback((code) => {
    emit('session:join', { sessionId: code, playerId, alias: playerAlias, walletAddress: address });
  }, [emit, playerId, playerAlias, address]);

  const handleHeroSelect = useCallback((seatPosition) => {
    if (selectedHero !== null) return;
    setSelectedHero(seatPosition);
    // FIX: server expects 'seat', not 'seatIndex'
    emit('hero:select', { sessionId, seat: seatPosition });
  }, [emit, sessionId, selectedHero]);

  const handleDecision = useCallback((action, amount) => {
    emit('decision:submit', {
      sessionId,
      playerId,
      decision: { action, amount },
      requestId: decisionRequest?.requestId,
    });
    setDecisionRequest(null);
  }, [emit, sessionId, playerId, decisionRequest]);

  const handleNextHand = useCallback(() => {
    setHandResult(null);
    setMyDecisions([]);
    setScoredDecision(null);
    setDecisionRequest(null);
    setSelectedHero(null);
    setMyScore(0);
    setGamePhase(PHASES.LOBBY);
  }, []);

  const handleAliasChange = useCallback((alias) => {
    setPlayerAlias(alias);
    localStorage.setItem('pokeriq_alias', alias);
  }, []);

  // Players auto-enter on join; GM waits until they click 'Go to Table'
  const isInGame = isGM ? gmInTable : !!sessionId;

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#0D1117', overflow: 'hidden', position: 'relative' }}>
      {!isInGame ? (
        isGM ? (
          <GMLobby
            connected={connected}
            sessionId={sessionId}
            onCreateSession={handleCreateSession}
            onEnterTable={() => setGmInTable(true)}
          />
        ) : (
          <PlayerLobby
            connected={connected}
            sessionId={sessionId}
            playerAlias={playerAlias}
            onAliasChange={handleAliasChange}
            onJoinSession={handleJoinSession}
          />
        )
      ) : (
        <div style={{ position: 'relative', width: '100vw', height: '100vh', background: '#0D1117' }}>
          <TableView
            sessionState={sessionState}
            gamePhase={gamePhase}
            selectedHero={selectedHero}
            onHeroSelect={handleHeroSelect}
            playerId={playerId}
            myScore={myScore}
            playerAlias={playerAlias}
          />

          <AnimatePresence>
            {gamePhase === PHASES.PLAYER_ACTION && decisionRequest && (
              <DecisionPanel
                key="decision"
                request={decisionRequest}
                sessionState={sessionState}
                onDecision={handleDecision}
              />
            )}
          </AnimatePresence>

          <AnimatePresence>
            {gamePhase === PHASES.REVEAL && scoredDecision && (
              <DecisionReveal
                key="reveal"
                scoredDecision={scoredDecision}
                sessionState={sessionState}
              />
            )}
          </AnimatePresence>

          <AnimatePresence>
            {gamePhase === PHASES.HAND_COMPLETE && handResult && (
              <HandReview
                key="review"
                handResult={handResult}
                decisions={myDecisions}
                onNextHand={handleNextHand}
              />
            )}
          </AnimatePresence>

          {isGM && (
            <GameMasterPanel
              socket={socket}
              emit={emit}
              on={on}
              sessionId={sessionId}
              sessionState={sessionState}
            />
          )}
        </div>
      )}

      {isInGame && (
        <Leaderboard
          leaderboard={leaderboard}
          playerId={playerId}
          playerAlias={playerAlias}
          myScore={myScore}
          xrplPayout={xrplPayout}
          sessionState={sessionState}
        />
      )}

      {serverError && (
        <div style={{
          position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)',
          background: '#7F1D1D', border: '1px solid #EF4444', borderRadius: 8,
          padding: '8px 16px', fontSize: 12, color: '#FCA5A5', fontFamily: 'monospace',
          zIndex: 999, whiteSpace: 'nowrap',
        }}>
          ⚠ {serverError}
        </div>
      )}

      <div style={{
        position: 'fixed', bottom: 8, left: 12,
        fontSize: 10, color: '#4B5563', fontFamily: 'monospace', zIndex: 200,
      }}>
        <span style={{ color: connected ? '#22C55E' : '#EF4444' }}>●</span>
        {' '}{connected ? 'connected' : 'disconnected'}
      </div>
    </div>
  );
}
