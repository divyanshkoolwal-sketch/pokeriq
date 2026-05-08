import React, { useState } from 'react';
import { motion } from 'framer-motion';

const BUY_INS = [50, 100, 250, 500];

export default function GMLobby({ connected, sessionId, onCreateSession, onEnterTable }) {
  const [buyIn, setBuyIn] = useState(100);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCreate = () => {
    if (creating) return;
    setCreating(true);
    onCreateSession(buyIn);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(sessionId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{
      minHeight: '100vh', background: '#0D1117',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', padding: 24,
    }}>
      {/* Logo */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        style={{ textAlign: 'center', marginBottom: 40 }}
      >
        <div style={{ fontSize: 52, fontWeight: 900, fontFamily: 'monospace', letterSpacing: -2 }}>
          <span style={{ color: '#F97316' }}>Poker</span>
          <span style={{ color: '#E2E8F0' }}>IQ</span>
        </div>
        <div style={{ color: '#4B5563', fontSize: 13, fontFamily: 'monospace', marginTop: 6 }}>
          Game Master Console
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        style={{
          width: '100%', maxWidth: 420,
          background: '#161B22', border: '1px solid #21262D',
          borderRadius: 14, overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div style={{
          background: 'linear-gradient(135deg, rgba(249,115,22,0.15), rgba(249,115,22,0.05))',
          padding: '20px 24px',
          borderBottom: '1px solid rgba(249,115,22,0.2)',
        }}>
          <div style={{ fontSize: 11, color: '#F97316', fontFamily: 'monospace', letterSpacing: 2, marginBottom: 4 }}>
            ⚙ GAME MASTER
          </div>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#E2E8F0', fontFamily: 'monospace' }}>
            {sessionId ? 'Session Ready' : 'Create a Session'}
          </div>
        </div>

        <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: 20 }}>

          {!sessionId ? (
            <>
              {/* Buy-in selector */}
              <div>
                <Label>Session Buy-In (XRP testnet)</Label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {BUY_INS.map(b => (
                    <button
                      key={b}
                      onClick={() => setBuyIn(b)}
                      style={{
                        flex: 1, padding: '10px 0',
                        background: buyIn === b ? '#F97316' : '#0D1117',
                        border: `1px solid ${buyIn === b ? '#F97316' : '#21262D'}`,
                        borderRadius: 8,
                        color: buyIn === b ? '#fff' : '#6B7280',
                        fontSize: 13, fontFamily: 'monospace',
                        fontWeight: buyIn === b ? 700 : 400,
                        cursor: 'pointer',
                      }}
                    >
                      {b}
                    </button>
                  ))}
                </div>
                <div style={{ fontSize: 10, color: '#4B5563', fontFamily: 'monospace', marginTop: 6 }}>
                  50% to 1st · 30% to 2nd · 20% to 3rd
                </div>
              </div>

              {/* Info boxes */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <InfoBox icon="♠" label="Hands" value="10 iconic" />
                <InfoBox icon="🤖" label="AI Scoring" value="Claude AI" />
                <InfoBox icon="⛓" label="Payouts" value="XRPL live" />
                <InfoBox icon="⏱" label="Per decision" value="15 seconds" />
              </div>

              {/* Create button */}
              <button
                onClick={handleCreate}
                disabled={!connected || creating}
                style={{
                  width: '100%', padding: '14px 0',
                  background: connected ? '#F97316' : '#374151',
                  border: 'none', borderRadius: 8,
                  color: '#fff', fontSize: 15, fontWeight: 800,
                  fontFamily: 'monospace', cursor: connected ? 'pointer' : 'not-allowed',
                  letterSpacing: 1,
                }}
                onMouseEnter={e => { if (connected) e.target.style.opacity = '0.85'; }}
                onMouseLeave={e => { e.target.style.opacity = '1'; }}
              >
                {creating ? 'CREATING...' : 'CREATE SESSION →'}
              </button>
            </>
          ) : (
            <>
              {/* Session code to share */}
              <div>
                <Label>Share This Code With Players</Label>
                <div style={{
                  background: '#0D1117', border: '1px solid rgba(249,115,22,0.4)',
                  borderRadius: 8, padding: '14px',
                  fontFamily: 'monospace', fontSize: 13,
                  color: '#E2E8F0', letterSpacing: 1,
                  wordBreak: 'break-all', lineHeight: 1.7,
                  marginBottom: 10,
                }}>
                  {sessionId}
                </div>
                <button
                  onClick={handleCopy}
                  style={{
                    width: '100%', padding: '12px 0',
                    background: copied ? '#22C55E' : '#F97316',
                    border: 'none', borderRadius: 8,
                    color: '#fff', fontSize: 14, fontWeight: 700,
                    fontFamily: 'monospace', cursor: 'pointer',
                    letterSpacing: 1, transition: 'background 0.2s',
                  }}
                >
                  {copied ? '✓ COPIED!' : '📋 COPY SESSION CODE'}
                </button>
                <button
                  onClick={onEnterTable}
                  style={{
                    width: '100%', padding: '14px 0',
                    background: '#F97316',
                    border: 'none', borderRadius: 8,
                    color: '#fff', fontSize: 15, fontWeight: 800,
                    fontFamily: 'monospace', cursor: 'pointer',
                    letterSpacing: 1, marginTop: 4,
                  }}
                  onMouseEnter={e => e.target.style.opacity = '0.85'}
                  onMouseLeave={e => e.target.style.opacity = '1'}
                >
                  GO TO TABLE →
                </button>
              </div>

              {/* Next step instructions */}
              <div style={{
                background: 'rgba(249,115,22,0.06)',
                border: '1px solid rgba(249,115,22,0.15)',
                borderRadius: 8, padding: '14px',
              }}>
                <div style={{ fontSize: 11, color: '#F97316', fontFamily: 'monospace', fontWeight: 700, marginBottom: 10, letterSpacing: 1 }}>
                  NEXT STEPS
                </div>
                <div style={{ fontSize: 11, color: '#9CA3AF', fontFamily: 'monospace', lineHeight: 2 }}>
                  <div>1. Share the code above with players</div>
                  <div>2. Players open <span style={{ color: '#E2E8F0' }}>localhost:3000</span> and join</div>
                  <div>3. Use the <span style={{ color: '#F97316' }}>⚙ GM panel</span> (top-left) to run the hand</div>
                  <div>4. Select a hand → Start → request decisions</div>
                </div>
              </div>

              {/* Status */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                justifyContent: 'center',
              }}>
                <motion.div
                  animate={{ opacity: [0.4, 1, 0.4] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                  style={{
                    width: 6, height: 6, borderRadius: '50%',
                    background: '#22C55E',
                    boxShadow: '0 0 6px #22C55E',
                  }}
                />
                <span style={{ fontSize: 11, color: '#4B5563', fontFamily: 'monospace' }}>
                  Waiting for players to join...
                </span>
              </div>
            </>
          )}

          {/* Connection status */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
            <div style={{
              width: 6, height: 6, borderRadius: '50%',
              background: connected ? '#22C55E' : '#EF4444',
            }} />
            <span style={{ fontSize: 10, color: '#4B5563', fontFamily: 'monospace' }}>
              {connected ? 'Server connected' : 'Connecting...'}
            </span>
          </div>
        </div>
      </motion.div>

      <div style={{ marginTop: 24, fontSize: 10, color: '#374151', fontFamily: 'monospace' }}>
        PokerIQ · Game Master Mode · Claude AI + XRPL
      </div>
    </div>
  );
}

function Label({ children }) {
  return (
    <div style={{
      fontSize: 11, color: '#6B7280', fontFamily: 'monospace',
      textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8,
    }}>
      {children}
    </div>
  );
}

function InfoBox({ icon, label, value }) {
  return (
    <div style={{
      background: '#0D1117', border: '1px solid #21262D',
      borderRadius: 8, padding: '10px 12px',
    }}>
      <div style={{ fontSize: 16, marginBottom: 4 }}>{icon}</div>
      <div style={{ fontSize: 9, color: '#4B5563', fontFamily: 'monospace', textTransform: 'uppercase', letterSpacing: 1 }}>{label}</div>
      <div style={{ fontSize: 12, color: '#E2E8F0', fontFamily: 'monospace', fontWeight: 700, marginTop: 2 }}>{value}</div>
    </div>
  );
}
