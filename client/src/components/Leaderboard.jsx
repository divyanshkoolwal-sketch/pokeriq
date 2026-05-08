import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatEV, truncateAddress } from '../utils/pokerUtils.js';

const RANK_COLORS = ['#F97316', '#9CA3AF', '#CD7F32'];
const RANK_LABELS = ['1ST', '2ND', '3RD'];

function PayoutRow({ payout, index }) {
  const txUrl = `https://testnet.xrpl.org/transactions/${payout.txHash}`;
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      style={{
        background: 'rgba(34,197,94,0.05)', border: '1px solid rgba(34,197,94,0.2)',
        borderRadius: 8, padding: '10px 12px', marginBottom: 6,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: '#86EFAC', fontFamily: 'monospace' }}>
          {payout.alias || truncateAddress(payout.address)}
        </span>
        <span style={{ fontSize: 12, color: '#22C55E', fontFamily: 'monospace', fontWeight: 700 }}>
          {payout.amount} XRP
        </span>
      </div>
      <a
        href={txUrl}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          fontSize: 10, color: '#3B82F6', fontFamily: 'monospace',
          textDecoration: 'none',
          display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}
      >
        TX: {payout.txHash?.slice(0, 24)}...
      </a>
    </motion.div>
  );
}

export default function Leaderboard({ leaderboard, playerId, playerAlias, myScore, xrplPayout, sessionState }) {
  const [open, setOpen] = useState(false);

  const prizePool = sessionState?.prizePool || 0;
  const entries = leaderboard.length > 0 ? leaderboard : (myScore !== 0 ? [{
    playerId, alias: playerAlias, score: myScore, handsPlayed: 0,
  }] : []);

  return (
    <>
      {/* Toggle tab */}
      <div
        onClick={() => setOpen(o => !o)}
        style={{
          position: 'fixed', right: open ? 280 : 0, top: '50%',
          transform: 'translateY(-50%)',
          width: 28, height: 80, background: '#161B22',
          border: '1px solid #21262D', borderRight: 'none',
          borderRadius: '8px 0 0 8px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', zIndex: 300,
          transition: 'right 0.3s ease',
          writingMode: 'vertical-rl',
          fontSize: 9, color: '#F97316', fontFamily: 'monospace',
          letterSpacing: 2,
        }}
      >
        {open ? '▶' : '◀'}
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ x: 280 }}
            animate={{ x: 0 }}
            exit={{ x: 280 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            style={{
              position: 'fixed', right: 0, top: 0, bottom: 0,
              width: 280, zIndex: 299,
              background: '#161B22',
              borderLeft: '1px solid #21262D',
              display: 'flex', flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div style={{
              padding: '16px 16px 12px',
              borderBottom: '1px solid #21262D',
            }}>
              <div style={{
                fontSize: 12, color: '#F97316', fontFamily: 'monospace',
                fontWeight: 700, letterSpacing: 1,
              }}>
                LEADERBOARD
              </div>
              {prizePool > 0 && (
                <div style={{ fontSize: 11, color: '#6B7280', fontFamily: 'monospace', marginTop: 4 }}>
                  Prize pool: <span style={{ color: '#22C55E' }}>{prizePool} XRP</span>
                </div>
              )}
            </div>

            {/* Rankings */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px' }}>
              {entries.length === 0 ? (
                <div style={{ fontSize: 12, color: '#4B5563', fontFamily: 'monospace', textAlign: 'center', paddingTop: 20 }}>
                  No players yet
                </div>
              ) : (
                entries
                  .sort((a, b) => (b.score || 0) - (a.score || 0))
                  .map((entry, i) => {
                    const isMe = entry.playerId === playerId;
                    const rankColor = RANK_COLORS[i] || '#6B7280';

                    return (
                      <motion.div
                        key={entry.playerId || i}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '8px 10px', borderRadius: 8, marginBottom: 4,
                          background: isMe ? 'rgba(249,115,22,0.08)' : 'transparent',
                          border: isMe ? '1px solid rgba(249,115,22,0.2)' : '1px solid transparent',
                        }}
                      >
                        {/* Rank */}
                        <div style={{
                          width: 28, fontSize: 10, fontWeight: 700,
                          color: rankColor, fontFamily: 'monospace', flexShrink: 0,
                        }}>
                          {RANK_LABELS[i] || `${i + 1}.`}
                        </div>

                        {/* Player info */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{
                            fontSize: 12, color: isMe ? '#F97316' : '#E2E8F0',
                            fontFamily: 'monospace', fontWeight: isMe ? 700 : 400,
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                          }}>
                            {entry.alias || `Player ${i + 1}`}
                            {isMe && <span style={{ fontSize: 9, marginLeft: 4, color: '#F97316' }}>YOU</span>}
                          </div>
                          <div style={{ fontSize: 10, color: '#4B5563', fontFamily: 'monospace' }}>
                            {entry.handsPlayed || 0} hands
                          </div>
                        </div>

                        {/* Score */}
                        <div style={{
                          fontSize: 12, fontWeight: 700, fontFamily: 'monospace', flexShrink: 0,
                          color: (entry.score || 0) >= 0 ? '#22C55E' : '#EF4444',
                        }}>
                          {formatEV(entry.score || 0)}
                        </div>
                      </motion.div>
                    );
                  })
              )}

              {/* XRPL Payouts */}
              {xrplPayout && xrplPayout.payouts?.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <div style={{
                    fontSize: 10, color: '#6B7280', fontFamily: 'monospace',
                    textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10,
                    borderTop: '1px solid #21262D', paddingTop: 12,
                  }}>
                    XRPL Payouts Confirmed
                  </div>
                  {xrplPayout.payouts.map((p, i) => (
                    <PayoutRow key={i} payout={p} index={i} />
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div style={{
              padding: '10px 16px',
              borderTop: '1px solid #21262D',
              fontSize: 10, color: '#374151', fontFamily: 'monospace',
              textAlign: 'center',
            }}>
              Scores in expected value (BB/hand)
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
