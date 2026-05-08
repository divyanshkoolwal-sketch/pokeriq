import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import PlayingCard from './PlayingCard.jsx';
import { formatEV, parseCard } from '../utils/pokerUtils.js';

function ActionBadge({ action, amount }) {
  const colors = {
    FOLD:  { bg: '#7F1D1D', border: '#EF4444', text: '#FCA5A5' },
    CHECK: { bg: '#1e3a5f', border: '#3B82F6', text: '#93C5FD' },
    CALL:  { bg: '#1e3a5f', border: '#3B82F6', text: '#93C5FD' },
    RAISE: { bg: '#14532D', border: '#22C55E', text: '#86EFAC' },
    BET:   { bg: '#14532D', border: '#22C55E', text: '#86EFAC' },
  };
  const cfg = colors[action?.toUpperCase()] || colors.CALL;

  return (
    <div style={{
      padding: '10px 20px', borderRadius: 8,
      background: cfg.bg, border: `1px solid ${cfg.border}`,
      textAlign: 'center',
    }}>
      <div style={{ fontSize: 22, fontWeight: 900, color: cfg.text, fontFamily: 'monospace' }}>
        {action?.toUpperCase() || '—'}
      </div>
      {amount > 0 && (
        <div style={{ fontSize: 13, color: cfg.text, opacity: 0.7, marginTop: 2, fontFamily: 'monospace' }}>
          {amount}
        </div>
      )}
    </div>
  );
}

export default function DecisionReveal({ scoredDecision, sessionState }) {
  const {
    myAction,
    myAmount = 0,
    actualAction,
    actualAmount = 0,
    evDelta = 0,
    analysis = '',
    runningScore = 0,
    heroCards = [],
  } = scoredDecision || {};

  const evPositive = evDelta >= 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      style={{
        position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 90,
        background: 'rgba(13, 17, 23, 0.97)',
        backdropFilter: 'blur(16px)',
        borderTop: '1px solid #21262D',
        padding: '20px 24px',
        maxHeight: '55vh', overflowY: 'auto',
      }}
    >
      {/* Hero cards */}
      {heroCards.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 16 }}>
          {heroCards.map((card, i) => {
            const parsed = typeof card === 'string' ? parseCard(card) : card;
            return <PlayingCard key={i} rank={parsed.rank} suit={parsed.suit} size="sm" />;
          })}
        </div>
      )}

      {/* Side-by-side comparison */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
        {/* My play */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
          style={{ flex: 1 }}
        >
          <div style={{
            fontSize: 10, color: '#6B7280', fontFamily: 'monospace',
            textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8, textAlign: 'center',
          }}>
            Your Play
          </div>
          <ActionBadge action={myAction} amount={myAmount} />
        </motion.div>

        {/* VS divider */}
        <div style={{
          fontSize: 18, fontWeight: 900, color: '#374151',
          fontFamily: 'monospace', flexShrink: 0,
        }}>
          VS
        </div>

        {/* Actual play */}
        <motion.div
          initial={{ opacity: 0, x: 20, rotateY: -90 }}
          animate={{ opacity: 1, x: 0, rotateY: 0 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          style={{ flex: 1, perspective: 600 }}
        >
          <div style={{
            fontSize: 10, color: '#6B7280', fontFamily: 'monospace',
            textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8, textAlign: 'center',
          }}>
            Actual Play
          </div>
          <ActionBadge action={actualAction} amount={actualAmount} />
        </motion.div>
      </div>

      {/* Claude Analysis */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        style={{
          background: '#161B22', border: '1px solid #21262D',
          borderRadius: 10, padding: '14px 16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <div style={{ fontSize: 11, color: '#6B7280', fontFamily: 'monospace', letterSpacing: 1 }}>
            CLAUDE ANALYSIS
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.6, type: 'spring', stiffness: 400 }}
              style={{
                padding: '4px 12px', borderRadius: 20,
                background: evPositive ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)',
                border: `1px solid ${evPositive ? '#22C55E' : '#EF4444'}`,
                fontSize: 13, fontWeight: 700, fontFamily: 'monospace',
                color: evPositive ? '#22C55E' : '#EF4444',
              }}
            >
              {formatEV(evDelta)}
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8 }}
              style={{
                fontSize: 11, color: '#9CA3AF', fontFamily: 'monospace',
              }}
            >
              Total: <span style={{ color: runningScore >= 0 ? '#22C55E' : '#EF4444' }}>
                {formatEV(runningScore)}
              </span>
            </motion.div>
          </div>
        </div>

        {analysis ? (
          <p style={{
            fontSize: 13, color: '#D1D5DB', lineHeight: 1.6,
            fontFamily: 'ui-sans-serif, system-ui, sans-serif',
            margin: 0,
          }}>
            {analysis}
          </p>
        ) : (
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <div style={{
              width: 6, height: 6, borderRadius: '50%', background: '#F97316',
              animation: 'pulse 1s ease-in-out infinite',
            }} />
            <span style={{ fontSize: 12, color: '#6B7280', fontFamily: 'monospace' }}>
              Claude is analyzing...
            </span>
          </div>
        )}
      </motion.div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
      `}</style>
    </motion.div>
  );
}
