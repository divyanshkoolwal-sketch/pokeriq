import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import CountdownRing from './CountdownRing.jsx';
import { calculatePotOdds, formatStack } from '../utils/pokerUtils.js';

const ACTIONS = {
  FOLD:  { label: 'FOLD',  key: 'f', bg: '#7F1D1D', border: '#EF4444', color: '#FCA5A5' },
  CHECK: { label: 'CHECK', key: 'c', bg: '#1e3a5f', border: '#3B82F6', color: '#93C5FD' },
  CALL:  { label: 'CALL',  key: 'c', bg: '#1e3a5f', border: '#3B82F6', color: '#93C5FD' },
  RAISE: { label: 'RAISE', key: 'r', bg: '#14532D', border: '#22C55E', color: '#86EFAC' },
};

export default function DecisionPanel({ request, sessionState, onDecision }) {
  const {
    availableActions = ['FOLD', 'CHECK', 'RAISE'],
    callAmount = 0,
    pot = 0,
    timeLimit = 15,
  } = request || {};

  const [selectedAction, setSelectedAction] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [raiseAmount, setRaiseAmount] = useState(Math.round(pot * 0.75) || 100);
  const [showRaiseSlider, setShowRaiseSlider] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const confirmedRef = useRef(false);

  const minRaise = callAmount > 0 ? callAmount * 2 : Math.round(pot * 0.5) || 50;
  const maxRaise = pot * 3 || 3000;

  useEffect(() => {
    setSelectedAction(null);
    setConfirmed(false);
    setTimedOut(false);
    setShowRaiseSlider(false);
    confirmedRef.current = false;
    setRaiseAmount(Math.round(pot * 0.75) || 100);
  }, [request]);

  const handleActionClick = (action) => {
    if (confirmed) return;
    if (selectedAction === action) {
      // Second click = confirm
      confirmedRef.current = true;
      setConfirmed(true);
      const amount = action === 'RAISE' ? raiseAmount : (action === 'CALL' ? callAmount : 0);
      onDecision(action, amount);
    } else {
      setSelectedAction(action);
      setShowRaiseSlider(action === 'RAISE');
    }
  };

  const handleTimeout = useCallback(() => {
    if (confirmedRef.current) return;
    confirmedRef.current = true;
    setTimedOut(true);
    setConfirmed(true);
    // Do NOT auto-submit — server will emit decision:timeout to clear the panel
    // and the actual hero action will be revealed by the auto engine
  }, []);

  useEffect(() => {
    const handleKey = (e) => {
      if (confirmed) return;
      const key = e.key.toLowerCase();
      if (key === 'f' && availableActions.includes('FOLD')) handleActionClick('FOLD');
      if (key === 'c') {
        if (availableActions.includes('CHECK')) handleActionClick('CHECK');
        else if (availableActions.includes('CALL')) handleActionClick('CALL');
      }
      if (key === 'r' && availableActions.includes('RAISE')) handleActionClick('RAISE');
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [confirmed, selectedAction, availableActions]);

  const potOdds = callAmount > 0 ? calculatePotOdds(callAmount, pot) : null;

  return (
    <motion.div
      initial={{ y: '100%', opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: '100%', opacity: 0 }}
      transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      style={{
        position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 100,
        background: 'rgba(13, 17, 23, 0.97)',
        backdropFilter: 'blur(12px)',
        borderTop: '1px solid #21262D',
        padding: '16px 24px 24px',
      }}
    >
      {/* Top row: info + timer */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ fontSize: 12, color: '#6B7280', fontFamily: 'monospace' }}>
          {potOdds ? (
            <span>
              Pot: <span style={{ color: '#E2E8F0' }}>{formatStack(pot)}</span>
              {' | '}Call: <span style={{ color: '#E2E8F0' }}>{formatStack(callAmount)}</span>
              {' | '}Pot odds: <span style={{ color: '#F97316' }}>{potOdds}</span>
            </span>
          ) : (
            <span>Pot: <span style={{ color: '#E2E8F0' }}>{formatStack(pot)}</span></span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {timedOut && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              style={{ fontSize: 11, color: '#EF4444', fontFamily: 'monospace' }}
            >
              TIMEOUT -10 pts
            </motion.span>
          )}
          <CountdownRing seconds={timeLimit} onExpire={handleTimeout} running={!confirmed} />
        </div>
      </div>

      {/* Action buttons */}
      <div style={{ display: 'flex', gap: 12, marginBottom: showRaiseSlider ? 16 : 0 }}>
        {availableActions.map((action) => {
          const cfg = ACTIONS[action] || ACTIONS.CALL;
          const isSelected = selectedAction === action;
          const isPending = isSelected && !confirmed;

          return (
            <motion.button
              key={action}
              onClick={() => handleActionClick(action)}
              disabled={confirmed}
              whileTap={{ scale: 0.97 }}
              animate={isPending ? {
                boxShadow: [`0 0 0px ${cfg.border}`, `0 0 16px ${cfg.border}66`, `0 0 0px ${cfg.border}`],
              } : {}}
              transition={{ repeat: isPending ? Infinity : 0, duration: 0.8 }}
              style={{
                flex: 1, padding: '14px 0', borderRadius: 8,
                background: isSelected ? cfg.bg : '#161B22',
                border: `2px solid ${isSelected ? cfg.border : '#21262D'}`,
                color: isSelected ? cfg.color : '#6B7280',
                fontSize: 15, fontWeight: 700, fontFamily: 'monospace',
                cursor: confirmed ? 'not-allowed' : 'pointer',
                letterSpacing: 1,
                transition: 'all 0.15s ease',
              }}
            >
              {cfg.label}
              {action === 'CALL' && callAmount > 0 && (
                <div style={{ fontSize: 10, fontWeight: 400, marginTop: 2 }}>
                  {formatStack(callAmount)}
                </div>
              )}
              {action === 'RAISE' && isSelected && (
                <div style={{ fontSize: 10, fontWeight: 400, marginTop: 2 }}>
                  {formatStack(raiseAmount)}
                </div>
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Raise slider */}
      <AnimatePresence>
        {showRaiseSlider && !confirmed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{ paddingTop: 8 }}>
              <div style={{
                display: 'flex', justifyContent: 'space-between',
                fontSize: 11, color: '#6B7280', fontFamily: 'monospace', marginBottom: 6,
              }}>
                <span>0.5x pot ({formatStack(Math.round(pot * 0.5))})</span>
                <span style={{ color: '#F97316', fontWeight: 700 }}>{formatStack(raiseAmount)}</span>
                <span>3x pot ({formatStack(pot * 3)})</span>
              </div>
              <input
                type="range"
                min={minRaise}
                max={maxRaise}
                value={raiseAmount}
                onChange={e => setRaiseAmount(Number(e.target.value))}
                style={{
                  width: '100%', accentColor: '#F97316', height: 4, cursor: 'pointer',
                }}
              />
              <div style={{
                display: 'flex', gap: 8, marginTop: 8,
              }}>
                {[0.5, 0.75, 1, 1.5, 2, 3].map(mult => (
                  <button
                    key={mult}
                    onClick={() => setRaiseAmount(Math.round(pot * mult))}
                    style={{
                      flex: 1, padding: '4px 0', background: '#1e293b',
                      border: '1px solid #334155', borderRadius: 4,
                      color: '#9CA3AF', fontSize: 10, cursor: 'pointer', fontFamily: 'monospace',
                    }}
                  >
                    {mult}x
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Confirmation feedback */}
      {confirmed && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            marginTop: 12, textAlign: 'center',
            fontSize: 13, color: timedOut ? '#EF4444' : '#22C55E', fontFamily: 'monospace',
          }}
        >
          {timedOut ? '⏱ Time\'s up — revealing actual play...' : `✓ ${selectedAction} locked in`}
          {selectedAction === 'RAISE' && !timedOut && ` · ${formatStack(raiseAmount)}`}
        </motion.div>
      )}

      {/* Key hints */}
      {!confirmed && (
        <div style={{
          marginTop: 10, textAlign: 'center', fontSize: 10,
          color: '#374151', fontFamily: 'monospace',
        }}>
          F = Fold · C = Check/Call · R = Raise · Click twice to confirm
        </div>
      )}
    </motion.div>
  );
}
