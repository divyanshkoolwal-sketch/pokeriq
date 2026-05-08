import React, { useState } from 'react';
import { motion } from 'framer-motion';

export default function PlayerLobby({ connected, sessionId, onAliasChange, onJoinSession, playerAlias }) {
  const [alias, setAlias] = useState(playerAlias || '');
  const [code, setCode] = useState('');
  const [walletAddress, setWalletAddress] = useState(
    () => localStorage.getItem('pokeriq_wallet') || ''
  );
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  const handleJoin = () => {
    if (!alias.trim()) { setError('Enter your name first'); return; }
    if (!code.trim()) { setError('Enter a session code'); return; }
    setError('');
    setJoining(true);
    onAliasChange(alias.trim());
    if (walletAddress.trim()) localStorage.setItem('pokeriq_wallet', walletAddress.trim());
    onJoinSession(code.trim());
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
          Prove you're smarter than the pro
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        style={{
          width: '100%', maxWidth: 380,
          background: '#161B22', border: '1px solid #21262D',
          borderRadius: 14, overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div style={{
          background: 'linear-gradient(135deg, #1B4332, #14532D)',
          padding: '20px 24px',
          borderBottom: '1px solid #21262D',
        }}>
          <div style={{ fontSize: 11, color: '#86EFAC', fontFamily: 'monospace', letterSpacing: 2, marginBottom: 4 }}>
            PLAYER
          </div>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#E2E8F0', fontFamily: 'monospace' }}>
            Join a Session
          </div>
        </div>

        <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* Name */}
          <div>
            <Label>Your Name</Label>
            <input
              value={alias}
              onChange={e => setAlias(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleJoin()}
              placeholder="e.g. SharkBait99"
              autoFocus
              style={inputStyle}
              onFocus={e => e.target.style.borderColor = '#22C55E'}
              onBlur={e => e.target.style.borderColor = '#21262D'}
            />
          </div>

          {/* Wallet */}
          <div>
            <Label>XRPL Wallet Address <span style={{ color: '#4B5563', fontWeight: 400 }}>(optional — for payouts)</span></Label>
            <input
              value={walletAddress}
              onChange={e => setWalletAddress(e.target.value)}
              placeholder="rXXXXXXXXXXXXXXXXXXXXXXX"
              style={inputStyle}
              onFocus={e => e.target.style.borderColor = '#22C55E'}
              onBlur={e => e.target.style.borderColor = '#21262D'}
            />
            <div style={{ fontSize: 10, color: '#4B5563', fontFamily: 'monospace', marginTop: 5 }}>
              Leave blank to auto-generate a testnet wallet
            </div>
          </div>

          {/* Divider */}
          <div style={{ borderTop: '1px solid #21262D' }} />

          {/* Session Code */}
          <div>
            <Label>Session Code</Label>
            <input
              value={code}
              onChange={e => setCode(e.target.value.trim())}
              onKeyDown={e => e.key === 'Enter' && handleJoin()}
              placeholder="Paste code from Game Master"
              maxLength={36}
              style={{ ...inputStyle, fontFamily: 'monospace', letterSpacing: 1 }}
              onFocus={e => e.target.style.borderColor = '#22C55E'}
              onBlur={e => e.target.style.borderColor = '#21262D'}
            />
          </div>

          {error && (
            <div style={{ fontSize: 11, color: '#EF4444', fontFamily: 'monospace' }}>
              ⚠ {error}
            </div>
          )}

          {/* Join button */}
          <button
            onClick={handleJoin}
            disabled={!connected || joining}
            style={{
              width: '100%', padding: '14px 0',
              background: connected ? '#22C55E' : '#374151',
              border: 'none', borderRadius: 8,
              color: connected ? '#000' : '#6B7280',
              fontSize: 15, fontWeight: 800, fontFamily: 'monospace',
              cursor: connected ? 'pointer' : 'not-allowed',
              letterSpacing: 1,
              transition: 'opacity 0.15s',
            }}
            onMouseEnter={e => { if (connected) e.target.style.opacity = '0.85'; }}
            onMouseLeave={e => { e.target.style.opacity = '1'; }}
          >
            {joining ? 'JOINING...' : 'JOIN SESSION →'}
          </button>

          {/* Connection dot */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
            <div style={{
              width: 6, height: 6, borderRadius: '50%',
              background: connected ? '#22C55E' : '#EF4444',
              boxShadow: connected ? '0 0 6px #22C55E' : 'none',
            }} />
            <span style={{ fontSize: 10, color: '#4B5563', fontFamily: 'monospace' }}>
              {connected ? 'Connected to server' : 'Connecting...'}
            </span>
          </div>
        </div>
      </motion.div>

      <div style={{ marginTop: 24, fontSize: 10, color: '#374151', fontFamily: 'monospace' }}>
        PokerIQ · XRPL Testnet · Powered by Claude AI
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

const inputStyle = {
  width: '100%', background: '#0D1117',
  border: '1px solid #21262D', borderRadius: 8,
  padding: '11px 14px', color: '#E2E8F0',
  fontSize: 14, outline: 'none',
  boxSizing: 'border-box', transition: 'border-color 0.15s',
};
