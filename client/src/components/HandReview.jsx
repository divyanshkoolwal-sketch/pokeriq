import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import PlayingCard from './PlayingCard.jsx';
import { formatEV, parseCard } from '../utils/pokerUtils.js';

const ACTION_COLORS = {
  FOLD:  '#EF4444',
  CHECK: '#3B82F6',
  CALL:  '#3B82F6',
  RAISE: '#22C55E',
  BET:   '#22C55E',
};

function DecisionRow({ decision, index }) {
  const evPositive = (decision.evDelta || 0) >= 0;
  const matched = decision.myAction?.toUpperCase() === decision.actualAction?.toUpperCase();

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.1 }}
      style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '10px 14px', borderRadius: 8,
        background: '#0D1117', border: '1px solid #21262D',
        marginBottom: 6,
      }}
    >
      {/* Street label */}
      <div style={{
        width: 60, fontSize: 10, color: '#6B7280',
        fontFamily: 'monospace', textTransform: 'uppercase', flexShrink: 0,
      }}>
        {decision.street || `Action ${index + 1}`}
      </div>

      {/* My action */}
      <div style={{
        flex: 1, fontSize: 12, fontWeight: 700, fontFamily: 'monospace',
        color: ACTION_COLORS[decision.myAction?.toUpperCase()] || '#E2E8F0',
      }}>
        {decision.myAction?.toUpperCase() || '—'}
        {decision.myAmount > 0 && <span style={{ fontWeight: 400, opacity: 0.7 }}> {decision.myAmount}</span>}
      </div>

      {/* Match indicator */}
      <div style={{
        width: 24, height: 24, borderRadius: '50%', flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: matched ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.1)',
        border: `1px solid ${matched ? '#22C55E44' : '#EF444444'}`,
        fontSize: 11,
      }}>
        {matched ? '=' : '≠'}
      </div>

      {/* Actual action */}
      <div style={{
        flex: 1, fontSize: 12, fontWeight: 700, fontFamily: 'monospace',
        color: ACTION_COLORS[decision.actualAction?.toUpperCase()] || '#E2E8F0',
        textAlign: 'right',
      }}>
        {decision.actualAction?.toUpperCase() || '—'}
        {decision.actualAmount > 0 && <span style={{ fontWeight: 400, opacity: 0.7 }}> {decision.actualAmount}</span>}
      </div>

      {/* EV delta */}
      <div style={{
        width: 72, textAlign: 'right', flexShrink: 0,
        fontSize: 12, fontWeight: 700, fontFamily: 'monospace',
        color: evPositive ? '#22C55E' : '#EF4444',
      }}>
        {formatEV(decision.evDelta)}
      </div>
    </motion.div>
  );
}

export default function HandReview({ handResult, decisions, onNextHand }) {
  const {
    narrative = '',
    heroCards = [],
    communityCards = [],
    winners = [],
    potSize = 0,
  } = handResult || {};

  // Compute totalEV from this hand's scored decisions (server review doesn't include this)
  const totalEV = decisions.reduce((sum, d) => sum + (d.evDelta || 0), 0);
  const totalEvPositive = totalEV >= 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{
        position: 'fixed', inset: 0, zIndex: 200,
        background: 'rgba(13, 17, 23, 0.97)',
        backdropFilter: 'blur(20px)',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        padding: '24px 24px', overflowY: 'auto',
      }}
    >
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        style={{ textAlign: 'center', marginBottom: 24, width: '100%', maxWidth: 640 }}
      >
        <div style={{ fontSize: 13, color: '#6B7280', fontFamily: 'monospace', letterSpacing: 2, marginBottom: 8 }}>
          HAND COMPLETE
        </div>
        <div style={{
          fontSize: 36, fontWeight: 900, fontFamily: 'monospace',
          color: totalEvPositive ? '#22C55E' : '#EF4444',
        }}>
          {formatEV(totalEV)}
        </div>
        <div style={{ fontSize: 12, color: '#6B7280', fontFamily: 'monospace', marginTop: 4 }}>
          total EV this hand
        </div>
      </motion.div>

      <div style={{ width: '100%', maxWidth: 640, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Cards revealed */}
        {(heroCards.length > 0 || communityCards.length > 0) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            style={{
              background: '#161B22', border: '1px solid #21262D',
              borderRadius: 10, padding: '16px',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
            }}
          >
            {heroCards.length > 0 && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: '#6B7280', fontFamily: 'monospace', marginRight: 8 }}>HERO</span>
                {heroCards.map((card, i) => {
                  const parsed = typeof card === 'string' ? parseCard(card) : card;
                  return (
                    <motion.div
                      key={i}
                      initial={{ rotateY: -90, opacity: 0 }}
                      animate={{ rotateY: 0, opacity: 1 }}
                      transition={{ delay: 0.3 + i * 0.1 }}
                    >
                      <PlayingCard rank={parsed.rank} suit={parsed.suit} size="md" animate={false} />
                    </motion.div>
                  );
                })}
              </div>
            )}

            {communityCards.length > 0 && (
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: '#6B7280', fontFamily: 'monospace', marginRight: 8 }}>BOARD</span>
                {communityCards.map((card, i) => {
                  const parsed = typeof card === 'string' ? parseCard(card) : card;
                  return (
                    <motion.div
                      key={i}
                      initial={{ rotateY: -90, opacity: 0 }}
                      animate={{ rotateY: 0, opacity: 1 }}
                      transition={{ delay: 0.5 + i * 0.15 }}
                    >
                      <PlayingCard rank={parsed.rank} suit={parsed.suit} size="md" animate={false} />
                    </motion.div>
                  );
                })}
              </div>
            )}

            {winners.length > 0 && (
              <div style={{ fontSize: 12, color: '#F97316', fontFamily: 'monospace' }}>
                Winner: {winners.map(w => w.name || w).join(', ')}
                {potSize > 0 && ` · Pot: ${potSize}`}
              </div>
            )}
          </motion.div>
        )}

        {/* Decision timeline */}
        {decisions.length > 0 && (
          <div>
            <div style={{
              fontSize: 11, color: '#6B7280', fontFamily: 'monospace',
              textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10,
              display: 'flex', justifyContent: 'space-between',
            }}>
              <span>Decision Timeline</span>
              <span>
                <span style={{ color: '#6B7280', marginRight: 24 }}>You</span>
                <span style={{ color: '#6B7280' }}>Actual</span>
                <span style={{ color: '#6B7280', marginLeft: 24 }}>EV</span>
              </span>
            </div>
            {decisions.map((d, i) => <DecisionRow key={i} decision={d} index={i} />)}
          </div>
        )}

        {/* Claude narrative */}
        {narrative && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            style={{
              background: '#161B22', border: '1px solid #21262D',
              borderRadius: 10, padding: '16px',
            }}
          >
            <div style={{
              fontSize: 10, color: '#6B7280', fontFamily: 'monospace',
              letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase',
            }}>
              Claude's Hand Review
            </div>
            <p style={{
              fontSize: 14, color: '#D1D5DB', lineHeight: 1.7,
              fontFamily: 'ui-sans-serif, system-ui, sans-serif',
              margin: 0,
            }}>
              {narrative}
            </p>
          </motion.div>
        )}

        {/* EV breakdown */}
        {decisions.length > 0 && (
          <div style={{
            background: '#161B22', border: '1px solid #21262D',
            borderRadius: 10, padding: '14px 16px',
          }}>
            <div style={{
              fontSize: 10, color: '#6B7280', fontFamily: 'monospace',
              letterSpacing: 1, marginBottom: 10,
            }}>
              EV BREAKDOWN
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {decisions.map((d, i) => (
                <div key={i} style={{
                  display: 'flex', justifyContent: 'space-between',
                  fontSize: 12, fontFamily: 'monospace',
                }}>
                  <span style={{ color: '#9CA3AF' }}>
                    {d.street || `Decision ${i + 1}`}: {d.myAction?.toUpperCase()}
                  </span>
                  <span style={{ color: (d.evDelta || 0) >= 0 ? '#22C55E' : '#EF4444' }}>
                    {formatEV(d.evDelta)}
                  </span>
                </div>
              ))}
              <div style={{
                borderTop: '1px solid #21262D', paddingTop: 6, marginTop: 4,
                display: 'flex', justifyContent: 'space-between',
                fontSize: 13, fontWeight: 700, fontFamily: 'monospace',
              }}>
                <span style={{ color: '#E2E8F0' }}>Total</span>
                <span style={{ color: totalEvPositive ? '#22C55E' : '#EF4444' }}>
                  {formatEV(totalEV)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Next hand button */}
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          whileTap={{ scale: 0.98 }}
          onClick={onNextHand}
          style={{
            padding: '14px 0', background: '#F97316',
            border: 'none', borderRadius: 8,
            color: '#fff', fontSize: 15, fontWeight: 700,
            cursor: 'pointer', fontFamily: 'monospace', letterSpacing: 1,
            marginTop: 8,
          }}
        >
          NEXT HAND →
        </motion.button>
      </div>
    </motion.div>
  );
}
