import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export default function GameMasterPanel({ socket, emit, on, sessionId, sessionState }) {
  const [visible, setVisible] = useState(true);
  const [hands, setHands] = useState([]);
  const [selectedHandId, setSelectedHandId] = useState('');
  const [loadedHand, setLoadedHand] = useState(null);
  const [status, setStatus] = useState('');
  const [statusOk, setStatusOk] = useState(true);
  const [handRunning, setHandRunning] = useState(false);

  // Load available hands from server on mount
  useEffect(() => {
    if (!socket) return;
    socket.emit('hands:list');
    const off = on('hands:list:response', (data) => {
      setHands(data.hands || []);
    });
    return () => off();
  }, [socket, on]);

  // Listen for hand complete
  useEffect(() => {
    if (!socket) return;
    const off = on('hand:complete', () => {
      setHandRunning(false);
      sendStatus('✓ Hand complete — ready for next hand', true);
    });
    return () => off();
  }, [socket, on]);

  const sendStatus = useCallback((msg, ok = true) => {
    setStatus(msg);
    setStatusOk(ok);
    setTimeout(() => setStatus(''), 4000);
  }, []);

  const handleSelectHand = (handId) => {
    setSelectedHandId(handId);
    setLoadedHand(null);
    if (!handId) return;
    socket.emit('hands:get', { id: handId });
  };

  useEffect(() => {
    if (!socket) return;
    const off = on('hands:get:response', (data) => {
      if (data.hand) {
        setLoadedHand(data.hand);
        sendStatus(`Loaded: ${data.hand.title}`, true);
      } else {
        sendStatus('Hand not found', false);
      }
    });
    return () => off();
  }, [socket, on, sendStatus]);

  const handleStartHand = () => {
    if (!loadedHand) { sendStatus('Select a hand first', false); return; }
    if (!sessionId) { sendStatus('No active session', false); return; }
    if (handRunning) { sendStatus('Hand already in progress', false); return; }

    emit('gm:start_hand', { sessionId, handData: loadedHand });
    setHandRunning(true);
    sendStatus(`▶ Started: ${loadedHand.title}`);
  };

  const currentPhase = sessionState?.gamePhase || '—';
  const currentStreet = sessionState?.currentHand?.currentStreet || '—';
  const currentPot = sessionState?.currentHand?.pot || 0;
  const playerCount = sessionState?.players?.length || 0;

  return (
    <>
      {/* Toggle button */}
      <div
        onClick={() => setVisible((v) => !v)}
        style={{
          position: 'fixed', top: 16, left: 16, zIndex: 400,
          background: '#F97316', borderRadius: 6,
          padding: '6px 12px', cursor: 'pointer',
          fontSize: 11, color: '#fff', fontFamily: 'monospace', fontWeight: 700,
          letterSpacing: 1, boxShadow: '0 2px 8px rgba(249,115,22,0.4)',
        }}
      >
        {visible ? '✕ GM' : '⚙ GM'}
      </div>

      <AnimatePresence>
        {visible && (
          <motion.div
            initial={{ opacity: 0, x: -320 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -320 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            style={{
              position: 'fixed', left: 0, top: 0, bottom: 0,
              width: 280, zIndex: 399,
              background: '#161B22',
              borderRight: '1px solid #21262D',
              display: 'flex', flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div style={{
              padding: '52px 16px 12px',
              borderBottom: '1px solid #21262D',
              background: 'linear-gradient(to bottom, rgba(249,115,22,0.08), transparent)',
            }}>
              <div style={{ fontSize: 12, color: '#F97316', fontFamily: 'monospace', fontWeight: 800, letterSpacing: 1.5 }}>
                ⚙ GAME MASTER
              </div>
              <div
                style={{ fontSize: 10, color: '#4B5563', fontFamily: 'monospace', marginTop: 3, cursor: 'pointer' }}
                title={sessionId || ''}
                onClick={() => sessionId && navigator.clipboard.writeText(sessionId)}
              >
                {sessionId ? sessionId.slice(0, 20) + '...' : 'No session'}
              </div>
            </div>

            {/* Content */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>

              {/* Session State */}
              <Section title="Session State">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <StatBox label="Phase" value={currentPhase.replace(/_/g, ' ')} color="#F97316" />
                  <StatBox label="Street" value={currentStreet.toUpperCase()} color="#3B82F6" />
                  <StatBox label="Pot" value={`${currentPot}`} color="#22C55E" />
                  <StatBox label="Players" value={`${playerCount}`} color="#A855F7" />
                </div>
              </Section>

              {/* Hand Selection */}
              <Section title="Select Hand">
                <select
                  value={selectedHandId}
                  onChange={(e) => handleSelectHand(e.target.value)}
                  style={selectStyle}
                  disabled={handRunning}
                >
                  <option value="">Choose an iconic hand...</option>
                  {hands.length === 0 && <option disabled>Loading hands...</option>}
                  {hands.map((h) => (
                    <option key={h.id} value={h.id}>{h.title || h.id}</option>
                  ))}
                </select>

                {loadedHand && (
                  <div style={{
                    background: '#0D1117', border: '1px solid #1B4332',
                    borderRadius: 6, padding: '8px 10px', marginTop: 6,
                    fontSize: 10, color: '#6B7280', fontFamily: 'monospace', lineHeight: 1.7,
                  }}>
                    <div style={{ color: '#22C55E', fontWeight: 700, marginBottom: 2 }}>{loadedHand.title}</div>
                    <div>{loadedHand.event}</div>
                    <div style={{ marginTop: 4, color: '#4B5563' }}>{loadedHand.seats?.length || 0} players · Blinds {loadedHand.blinds?.small}/{loadedHand.blinds?.big}</div>
                    <div style={{ marginTop: 4, color: '#6B7280', fontSize: 9, lineHeight: 1.5 }}>
                      {loadedHand.description}
                    </div>
                  </div>
                )}

                <GMButton
                  onClick={handleStartHand}
                  color="#F97316"
                  disabled={!loadedHand || !sessionId || handRunning}
                >
                  {handRunning ? '⏳ Hand Running Automatically...' : '▶ Start Hand'}
                </GMButton>
              </Section>

              {/* Auto-flow explanation */}
              <Section title="How It Works">
                <div style={{
                  fontSize: 9, color: '#6B7280', fontFamily: 'monospace',
                  lineHeight: 2, background: '#0D1117', borderRadius: 6, padding: '8px 10px',
                }}>
                  <div style={{ color: '#F97316', fontWeight: 700, marginBottom: 4 }}>Automatic flow:</div>
                  <div>1. Start hand → hero selection (10s)</div>
                  <div>2. Viewers pick their hero player</div>
                  <div>3. Preflop decision opens (15s)</div>
                  <div>4. Viewers guess the hero's action</div>
                  <div>5. Claude reveals + scores decisions</div>
                  <div>6. Auto-advance flop → turn → river</div>
                  <div>7. Full Claude review at end</div>
                  <div style={{ marginTop: 6, color: '#4B5563' }}>
                    You only need to select a hand and press Start.
                  </div>
                </div>
              </Section>

              {/* Leaderboard */}
              {sessionState?.leaderboard?.length > 0 && (
                <Section title="Leaderboard">
                  {sessionState.leaderboard.slice(0, 5).map((p, i) => (
                    <div key={p.socketId} style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      padding: '5px 8px', marginBottom: 3,
                      background: i === 0 ? 'rgba(249,115,22,0.08)' : '#0D1117',
                      border: `1px solid ${i === 0 ? 'rgba(249,115,22,0.2)' : '#21262D'}`,
                      borderRadius: 5,
                    }}>
                      <span style={{ fontSize: 10, color: i === 0 ? '#F97316' : '#9CA3AF', fontFamily: 'monospace' }}>
                        {i + 1}. {p.alias}
                      </span>
                      <span style={{ fontSize: 10, color: p.score >= 0 ? '#22C55E' : '#EF4444', fontFamily: 'monospace', fontWeight: 700 }}>
                        {p.score >= 0 ? '+' : ''}{p.score?.toFixed ? p.score.toFixed(1) : p.score}
                      </span>
                    </div>
                  ))}
                </Section>
              )}
            </div>

            {/* Status bar */}
            <AnimatePresence>
              {status && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  style={{
                    padding: '8px 16px',
                    background: '#0D1117',
                    borderTop: `1px solid ${statusOk ? '#1B4332' : '#7F1D1D'}`,
                    fontSize: 11, color: statusOk ? '#22C55E' : '#EF4444',
                    fontFamily: 'monospace',
                  }}
                >
                  {status}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <div style={{
        fontSize: 9, color: '#4B5563', fontFamily: 'monospace',
        textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 8,
        paddingBottom: 4, borderBottom: '1px solid #21262D',
      }}>
        {title}
      </div>
      {children}
    </div>
  );
}

function StatBox({ label, value, color }) {
  return (
    <div style={{
      background: '#0D1117', border: '1px solid #21262D',
      borderRadius: 6, padding: '6px 8px',
    }}>
      <div style={{ fontSize: 8, color: '#4B5563', fontFamily: 'monospace', textTransform: 'uppercase', letterSpacing: 1 }}>{label}</div>
      <div style={{ fontSize: 11, color: color || '#E2E8F0', fontFamily: 'monospace', fontWeight: 700, marginTop: 2 }}>{value}</div>
    </div>
  );
}

function GMButton({ children, onClick, color = '#F97316', disabled }) {
  return (
    <button
      onClick={disabled ? undefined : onClick}
      style={{
        width: '100%', padding: '10px 0', marginTop: 8,
        background: disabled ? '#0D1117' : `${color}22`,
        border: `1px solid ${disabled ? '#21262D' : color + '55'}`,
        borderRadius: 6,
        color: disabled ? '#374151' : color,
        fontSize: 12, cursor: disabled ? 'not-allowed' : 'pointer',
        fontFamily: 'monospace', fontWeight: 700, letterSpacing: 0.5,
        transition: 'background 0.15s ease',
      }}
      onMouseEnter={(e) => { if (!disabled) e.currentTarget.style.background = `${color}33`; }}
      onMouseLeave={(e) => { if (!disabled) e.currentTarget.style.background = `${color}22`; }}
    >
      {children}
    </button>
  );
}

const selectStyle = {
  width: '100%', background: '#0D1117', border: '1px solid #21262D',
  borderRadius: 6, padding: '6px 10px', color: '#E2E8F0',
  fontSize: 12, fontFamily: 'monospace', outline: 'none',
  boxSizing: 'border-box', marginBottom: 4, cursor: 'pointer',
};
