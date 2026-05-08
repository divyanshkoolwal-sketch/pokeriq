import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { truncateAddress } from '../utils/pokerUtils.js';

const BUY_IN_OPTIONS = [100, 250, 500, 1000];

export default function SessionLobby({
  wallet, balance, address, walletLoading,
  connected, sessionState, sessionId, playerAlias,
  onAliasChange, onCreateSession, onJoinSession,
}) {
  const [joinCode, setJoinCode] = useState('');
  const [selectedBuyIn, setSelectedBuyIn] = useState(250);
  const [aliasInput, setAliasInput] = useState(playerAlias);
  const [mode, setMode] = useState(null); // null | 'create' | 'join'
  const [joining, setJoining] = useState(false);

  const handleJoin = () => {
    if (!joinCode.trim()) return;
    setJoining(true);
    onJoinSession(joinCode.trim());
  };

  const handleCreate = () => {
    onCreateSession(selectedBuyIn);
    setMode('create');
  };

  const handleAliasBlur = () => {
    if (aliasInput.trim()) onAliasChange(aliasInput.trim());
  };

  return (
    <div style={{
      minHeight: '100vh', background: '#0D1117',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      padding: '24px 16px', position: 'relative', overflow: 'hidden',
    }}>
      {/* Background felt texture */}
      <div style={{
        position: 'absolute', inset: 0, opacity: 0.03,
        backgroundImage: `radial-gradient(circle at 50% 50%, #1B4332 0%, transparent 70%)`,
        pointerEvents: 'none',
      }} />

      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        style={{ textAlign: 'center', marginBottom: 48 }}
      >
        <div style={{
          fontSize: 48, fontWeight: 900, letterSpacing: '-2px',
          fontFamily: 'monospace', marginBottom: 8,
        }}>
          <span style={{ color: '#F97316' }}>Poker</span>
          <span style={{ color: '#E2E8F0' }}>IQ</span>
        </div>
        <div style={{
          color: '#6B7280', fontSize: 13, maxWidth: 420, margin: '0 auto',
          lineHeight: 1.6, fontStyle: 'italic',
        }}>
          "You make money not by playing poker,<br />but by being smarter than the person playing poker."
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        style={{
          background: '#161B22', border: '1px solid #21262D',
          borderRadius: 12, padding: 24, width: '100%', maxWidth: 420,
          display: 'flex', flexDirection: 'column', gap: 20,
        }}
      >
        {/* Wallet Section */}
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
            XRPL Wallet
          </div>
          <div style={{
            background: '#0D1117', border: '1px solid #21262D',
            borderRadius: 8, padding: '10px 14px',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            {walletLoading ? (
              <span style={{ color: '#6B7280', fontSize: 13 }}>Generating wallet...</span>
            ) : (
              <>
                <span style={{ color: '#E2E8F0', fontSize: 13, fontFamily: 'monospace' }}>
                  {truncateAddress(address) || 'No wallet'}
                </span>
                <span style={{ color: '#F97316', fontSize: 13, fontWeight: 600 }}>
                  {balance !== null ? `${balance} XRP` : '—'}
                </span>
              </>
            )}
          </div>
          {!walletLoading && (
            <button
              onClick={() => {}}
              style={{
                marginTop: 8, background: 'transparent', border: '1px solid #21262D',
                borderRadius: 6, padding: '6px 12px', color: '#6B7280',
                fontSize: 11, cursor: 'pointer', width: '100%',
                fontFamily: 'monospace',
              }}
              onMouseEnter={e => e.target.style.color = '#E2E8F0'}
              onMouseLeave={e => e.target.style.color = '#6B7280'}
            >
              Fund from Testnet Faucet
            </button>
          )}
        </div>

        {/* Alias */}
        <div>
          <div style={{ fontSize: 11, color: '#6B7280', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
            Your Alias
          </div>
          <input
            value={aliasInput}
            onChange={e => setAliasInput(e.target.value)}
            onBlur={handleAliasBlur}
            placeholder="Enter alias..."
            style={{
              width: '100%', background: '#0D1117', border: '1px solid #21262D',
              borderRadius: 8, padding: '10px 14px', color: '#E2E8F0',
              fontSize: 14, fontFamily: 'monospace', outline: 'none',
              boxSizing: 'border-box',
            }}
            onFocus={e => e.target.style.borderColor = '#F97316'}
            onBlurCapture={e => e.target.style.borderColor = '#21262D'}
          />
        </div>

        {/* Connection status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
          <div style={{
            width: 8, height: 8, borderRadius: '50%',
            background: connected ? '#22C55E' : '#EF4444',
            boxShadow: connected ? '0 0 6px #22C55E' : 'none',
          }} />
          <span style={{ color: '#6B7280' }}>
            {connected ? 'Connected to server' : 'Connecting...'}
          </span>
        </div>

        {/* Session info if available */}
        {sessionState && (
          <div style={{
            background: '#0D1117', border: '1px solid #21262D',
            borderRadius: 8, padding: '10px 14px', fontSize: 12, color: '#9CA3AF',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span>Buy-in</span>
              <span style={{ color: '#F97316' }}>{sessionState.buyIn || 250} chips</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span>Prize Pool</span>
              <span style={{ color: '#22C55E' }}>{sessionState.prizePool || 0} chips</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Players</span>
              <span>{sessionState.playerCount || 0} joined</span>
            </div>
          </div>
        )}

        <div style={{ borderTop: '1px solid #21262D', paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Create Session */}
          <div>
            <div style={{ fontSize: 11, color: '#6B7280', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
              Create Session (Game Master)
            </div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
              {BUY_IN_OPTIONS.map(b => (
                <button
                  key={b}
                  onClick={() => setSelectedBuyIn(b)}
                  style={{
                    flex: 1, minWidth: 60, padding: '6px 0',
                    background: selectedBuyIn === b ? '#F97316' : '#1e293b',
                    border: `1px solid ${selectedBuyIn === b ? '#F97316' : '#334155'}`,
                    borderRadius: 6, color: selectedBuyIn === b ? '#fff' : '#9CA3AF',
                    fontSize: 12, cursor: 'pointer', fontFamily: 'monospace',
                  }}
                >
                  {b}
                </button>
              ))}
            </div>
            <button
              onClick={handleCreate}
              disabled={!connected}
              style={{
                width: '100%', padding: '12px 0',
                background: connected ? '#F97316' : '#374151',
                border: 'none', borderRadius: 8,
                color: connected ? '#fff' : '#6B7280',
                fontSize: 14, fontWeight: 700, cursor: connected ? 'pointer' : 'not-allowed',
                fontFamily: 'monospace', letterSpacing: 0.5,
              }}
            >
              Create Session
            </button>

            {/* Session Code — shown after creation */}
            {sessionId && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                style={{
                  marginTop: 12,
                  background: 'rgba(249,115,22,0.08)',
                  border: '1px solid rgba(249,115,22,0.4)',
                  borderRadius: 8,
                  padding: '12px 14px',
                }}
              >
                <div style={{ fontSize: 10, color: '#F97316', fontFamily: 'monospace', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>
                  ✓ Session Created — Share This Code
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{
                    flex: 1,
                    background: '#0D1117',
                    border: '1px solid #21262D',
                    borderRadius: 6,
                    padding: '8px 12px',
                    fontSize: 13,
                    fontFamily: 'monospace',
                    color: '#E2E8F0',
                    letterSpacing: 1,
                    wordBreak: 'break-all',
                  }}>
                    {sessionId}
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(sessionId);
                    }}
                    style={{
                      flexShrink: 0,
                      background: '#F97316',
                      border: 'none',
                      borderRadius: 6,
                      padding: '8px 14px',
                      color: '#fff',
                      fontSize: 12,
                      fontFamily: 'monospace',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Copy
                  </button>
                </div>
                <div style={{ fontSize: 10, color: '#6B7280', fontFamily: 'monospace', marginTop: 6 }}>
                  Players paste this code in "Join Session" below
                </div>
              </motion.div>
            )}
          </div>

          {/* Join Session */}
          <div>
            <div style={{ fontSize: 11, color: '#6B7280', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
              Join Session
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                value={joinCode}
                onChange={e => setJoinCode(e.target.value.trim())}
                onKeyDown={e => e.key === 'Enter' && handleJoin()}
                placeholder="Session code..."
                maxLength={36}
                style={{
                  flex: 1, background: '#0D1117', border: '1px solid #21262D',
                  borderRadius: 8, padding: '10px 14px', color: '#E2E8F0',
                  fontSize: 14, fontFamily: 'monospace', outline: 'none',
                }}
                onFocus={e => e.target.style.borderColor = '#F97316'}
                onBlur={e => e.target.style.borderColor = '#21262D'}
              />
              <button
                onClick={handleJoin}
                disabled={!joinCode.trim() || !connected}
                style={{
                  padding: '10px 20px',
                  background: joinCode.trim() && connected ? '#1e3a5f' : '#1e293b',
                  border: `1px solid ${joinCode.trim() && connected ? '#3B82F6' : '#334155'}`,
                  borderRadius: 8, color: joinCode.trim() && connected ? '#93C5FD' : '#6B7280',
                  fontSize: 14, cursor: joinCode.trim() && connected ? 'pointer' : 'not-allowed',
                  fontFamily: 'monospace',
                }}
              >
                {joining ? '...' : 'Join'}
              </button>
            </div>
          </div>
        </div>
      </motion.div>

      <div style={{ marginTop: 24, color: '#374151', fontSize: 11, fontFamily: 'monospace' }}>
        PokerIQ v1.0 · XRPL Testnet · Powered by Claude AI
      </div>
    </div>
  );
}
