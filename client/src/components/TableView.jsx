import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import PlayingCard from './PlayingCard.jsx';
import CountdownRing from './CountdownRing.jsx';
import { formatStack, parseCard, getPositionLabel } from '../utils/pokerUtils.js';

// Positions around the oval table (% of container)
const SEAT_POSITIONS = [
  { x: 50, y: 92 },   // 0 - bottom center
  { x: 22, y: 80 },   // 1 - bottom left
  { x: 8,  y: 55 },   // 2 - mid left
  { x: 15, y: 25 },   // 3 - top left
  { x: 35, y: 8  },   // 4 - top center-left
  { x: 65, y: 8  },   // 5 - top center-right
  { x: 85, y: 25 },   // 6 - top right
  { x: 92, y: 55 },   // 7 - mid right
  { x: 78, y: 80 },   // 8 - bottom right
];

const STREET_LABELS = { preflop: 'PREFLOP', flop: 'FLOP', turn: 'TURN', river: 'RIVER' };

// Colors per player name initials for avatars
const PLAYER_COLORS = [
  '#F97316', '#3B82F6', '#22C55E', '#A855F7', '#EF4444',
  '#06B6D4', '#F59E0B', '#EC4899', '#10B981', '#6366F1',
];

// Known famous players with colors — mapped by name fragments
const FAMOUS_PLAYERS = {
  'moneymaker': { color: '#F97316', country: '🇺🇸' },
  'farha':      { color: '#EF4444', country: '🇱🇧' },
  'ivey':       { color: '#A855F7', country: '🇺🇸' },
  'negreanu':   { color: '#22C55E', country: '🇨🇦' },
  'dwan':       { color: '#3B82F6', country: '🇺🇸' },
  'durrr':      { color: '#3B82F6', country: '🇺🇸' },
  'antonius':   { color: '#06B6D4', country: '🇫🇮' },
  'isildur':    { color: '#F59E0B', country: '🇸🇪' },
  'hellmuth':   { color: '#EC4899', country: '🇺🇸' },
  'galfond':    { color: '#10B981', country: '🇺🇸' },
  'polk':       { color: '#6366F1', country: '🇺🇸' },
};

function getPlayerStyle(name) {
  if (!name) return { color: '#6B7280', country: '' };
  const lower = name.toLowerCase();
  for (const [key, val] of Object.entries(FAMOUS_PLAYERS)) {
    if (lower.includes(key)) return val;
  }
  // Generate color from name hash
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return { color: PLAYER_COLORS[Math.abs(hash) % PLAYER_COLORS.length], country: '' };
}

function PlayerAvatar({ name, size = 56, isHero, isSelectable, folded }) {
  const style = getPlayerStyle(name);
  const initials = name
    ? name.split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2)
    : '?';

  return (
    <motion.div
      animate={isSelectable ? {
        boxShadow: [
          '0 0 0px rgba(249,115,22,0)',
          '0 0 16px rgba(249,115,22,0.7)',
          '0 0 0px rgba(249,115,22,0)',
        ],
      } : {}}
      transition={{ repeat: Infinity, duration: 1.4 }}
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: folded
          ? '#1a1a1a'
          : `radial-gradient(circle at 35% 35%, ${style.color}44, ${style.color}22)`,
        border: isHero
          ? `2px solid ${style.color}`
          : isSelectable
          ? '2px solid rgba(249,115,22,0.5)'
          : `1px solid ${style.color}33`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: isHero ? `0 0 20px ${style.color}55` : 'none',
        opacity: folded ? 0.4 : 1,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <div style={{
        fontSize: size > 50 ? 16 : 12,
        fontWeight: 800,
        color: folded ? '#4B5563' : style.color,
        fontFamily: 'monospace',
        letterSpacing: -0.5,
        lineHeight: 1,
      }}>
        {initials}
      </div>
      {style.country && (
        <div style={{ fontSize: 8, position: 'absolute', bottom: 2, right: 2 }}>
          {style.country}
        </div>
      )}
    </motion.div>
  );
}

function Seat({ index, seatData, isHero, isSelected, isSelectable, onClick, dealerIndex, totalSeats }) {
  const pos = SEAT_POSITIONS[index % SEAT_POSITIONS.length];
  const posLabel = getPositionLabel(index, totalSeats, dealerIndex || 0);
  const name = seatData?.playerName || null;
  const stack = seatData?.stackSize || 0;
  const folded = seatData?.folded || false;

  return (
    <div
      onClick={isSelectable ? onClick : undefined}
      style={{
        position: 'absolute',
        left: `${pos.x}%`,
        top: `${pos.y}%`,
        transform: 'translate(-50%, -50%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 3,
        cursor: isSelectable ? 'pointer' : 'default',
        zIndex: 10,
        userSelect: 'none',
      }}
    >
      {seatData ? (
        <>
          <PlayerAvatar
            name={name}
            size={58}
            isHero={isHero}
            isSelectable={isSelectable}
            folded={folded}
          />

          {/* Player name */}
          <div style={{
            fontSize: 10,
            fontWeight: 700,
            color: isHero ? '#F97316' : (folded ? '#4B5563' : '#E2E8F0'),
            fontFamily: 'monospace',
            textAlign: 'center',
            maxWidth: 80,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            letterSpacing: 0.3,
          }}>
            {name}
          </div>

          {/* Stack */}
          <div style={{
            fontSize: 9,
            color: '#F97316',
            fontFamily: 'monospace',
            fontWeight: 600,
          }}>
            {formatStack(stack)}
          </div>

          {/* Position badge */}
          <div style={{
            fontSize: 8,
            fontWeight: 700,
            color: '#F97316',
            background: 'rgba(249,115,22,0.1)',
            border: '1px solid rgba(249,115,22,0.2)',
            borderRadius: 4,
            padding: '1px 5px',
            fontFamily: 'monospace',
            letterSpacing: 0.5,
          }}>
            {posLabel}
          </div>

          {/* Face-down hole cards for non-heroes */}
          {!isHero && !folded && (
            <div style={{ display: 'flex', gap: 2, marginTop: 1 }}>
              <PlayingCard faceDown size="sm" animate={false} />
              <PlayingCard faceDown size="sm" animate={false} />
            </div>
          )}

          {/* Folded indicator */}
          {folded && (
            <div style={{
              fontSize: 9, color: '#4B5563', fontFamily: 'monospace',
              fontStyle: 'italic',
            }}>
              FOLDED
            </div>
          )}

          {/* Hero selection prompt */}
          {isSelectable && !isSelected && (
            <motion.div
              animate={{ opacity: [0.6, 1, 0.6] }}
              transition={{ repeat: Infinity, duration: 1.2 }}
              style={{
                fontSize: 8, color: '#F97316', fontFamily: 'monospace',
                fontWeight: 700, letterSpacing: 0.5,
              }}
            >
              SELECT
            </motion.div>
          )}
        </>
      ) : (
        // Empty seat
        <div style={{
          width: 58, height: 58, borderRadius: '50%',
          background: '#0D1117',
          border: '1px dashed #21262D',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <span style={{ color: '#21262D', fontSize: 18 }}>+</span>
        </div>
      )}
    </div>
  );
}

export default function TableView({
  sessionState, gamePhase, selectedHero, onHeroSelect,
  playerId, myScore, playerAlias,
}) {
  const [heroTimer, setHeroTimer] = useState(10);

  // FIX: access data from sessionState.currentHand, not sessionState directly
  const currentHand = sessionState?.currentHand || null;
  const seats = currentHand?.seats || [];
  const pot = currentHand?.pot || 0;
  const street = currentHand?.currentStreet || 'preflop';

  // Community cards revealed progressively — preflop=none, flop=3, turn=4, river=5
  const communityCards = (() => {
    if (!currentHand) return [];
    const { flop = [], turn, river } = currentHand.communityCards || {};
    switch (street) {
      case 'preflop': return [];
      case 'flop':    return [...flop];
      case 'turn':    return [...flop, ...(turn ? [turn] : [])];
      case 'river':   return [...flop, ...(turn ? [turn] : []), ...(river ? [river] : [])];
      default:        return [];
    }
  })();
  const dealerIndex = 0; // default dealer at seat 0

  const isHeroSelection = gamePhase === 'hero_selection';

  useEffect(() => {
    if (!isHeroSelection) { setHeroTimer(10); return; }
    setHeroTimer(10);
    const interval = setInterval(() => {
      setHeroTimer((prev) => {
        if (prev <= 1) { clearInterval(interval); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isHeroSelection]);

  // Find hero's hole cards from the seat they selected
  const heroSeat = seats.find(s => s.position === selectedHero);
  const heroCards = heroSeat?.holeCards || [];

  // Map seats to positions. Seats have position 0-8, place them at the right spot.
  const seatsByIndex = Array(9).fill(null);
  seats.forEach((s, i) => {
    const idx = typeof s.position === 'number' ? s.position : i;
    if (idx < 9) seatsByIndex[idx] = s;
  });

  // Waiting for GM to start a hand
  if (gamePhase === 'lobby' || !currentHand) {
    return (
      <div style={{
        width: '100vw', height: '100vh', background: '#0D1117',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', gap: 24,
      }}>
        <div style={{ fontSize: 40, fontFamily: 'monospace', fontWeight: 900 }}>
          <span style={{ color: '#F97316' }}>Poker</span>
          <span style={{ color: '#E2E8F0' }}>IQ</span>
        </div>
        <motion.div
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ repeat: Infinity, duration: 2 }}
          style={{ fontSize: 14, color: '#6B7280', fontFamily: 'monospace', letterSpacing: 2 }}
        >
          ● WAITING FOR GAME MASTER TO START A HAND
        </motion.div>
        <div style={{
          background: '#161B22', border: '1px solid #21262D',
          borderRadius: 10, padding: '16px 24px', fontSize: 12,
          color: '#4B5563', fontFamily: 'monospace', textAlign: 'center', lineHeight: 2,
        }}>
          <div>Playing as: <span style={{ color: '#E2E8F0' }}>{playerAlias}</span></div>
          <div>Score: <span style={{ color: myScore >= 0 ? '#22C55E' : '#EF4444' }}>{myScore >= 0 ? '+' : ''}{myScore.toFixed(1)} BB EV</span></div>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      width: '100vw', height: '100vh', background: '#0D1117',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', position: 'relative', overflow: 'hidden',
    }}>
      {/* Hero selection / locked banner */}
      <AnimatePresence mode="wait">
        {isHeroSelection && selectedHero === null && (
          <motion.div
            key="pick"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            style={{
              position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20,
              background: 'linear-gradient(to bottom, rgba(249,115,22,0.2), transparent)',
              height: 80,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16,
              borderBottom: '1px solid rgba(249,115,22,0.2)',
            }}
          >
            <span style={{ color: '#F97316', fontSize: 16, fontWeight: 800, fontFamily: 'monospace', letterSpacing: 2 }}>
              ♠ PICK YOUR HERO PLAYER ♠
            </span>
            <CountdownRing seconds={10} onExpire={() => {}} running={true} />
          </motion.div>
        )}

        {selectedHero !== null && (isHeroSelection || gamePhase === 'dealing' || gamePhase === 'player_action' || gamePhase === 'reveal') && (
          <motion.div
            key="locked"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            style={{
              position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20,
              background: 'linear-gradient(to bottom, rgba(34,197,94,0.12), transparent)',
              height: 64,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12,
              borderBottom: '1px solid rgba(34,197,94,0.15)',
            }}
          >
            <span style={{ fontSize: 16 }}>✅</span>
            <span style={{ color: '#22C55E', fontSize: 13, fontWeight: 800, fontFamily: 'monospace', letterSpacing: 1 }}>
              Following: {seats.find(s => s.position === selectedHero)?.playerName || `Seat ${selectedHero + 1}`}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Poker table */}
      <div style={{
        position: 'relative',
        width: '90vw', maxWidth: 820,
        height: '65vh', maxHeight: 540,
      }}>
        {/* Wood rail outer */}
        <div style={{
          position: 'absolute',
          left: '6%', top: '2%',
          width: '88%', height: '96%',
          borderRadius: '50%',
          background: 'radial-gradient(ellipse, #5C3317 0%, #3B1F0A 100%)',
          boxShadow: '0 8px 40px rgba(0,0,0,0.9)',
        }} />

        {/* Felt surface */}
        <div style={{
          position: 'absolute',
          left: '10%', top: '6%',
          width: '80%', height: '88%',
          borderRadius: '50%',
          background: 'radial-gradient(ellipse at center, #1B4332 50%, #14532D 85%, #0f3d24 100%)',
          border: '6px solid #0f2d1c',
          boxShadow: 'inset 0 0 80px rgba(0,0,0,0.4)',
        }} />

        {/* Community cards + pot */}
        <div style={{
          position: 'absolute',
          left: '50%', top: '44%',
          transform: 'translate(-50%, -50%)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
          zIndex: 5,
        }}>
          {/* Street label — always visible */}
          <div style={{
            fontSize: 10, color: '#F97316', fontFamily: 'monospace',
            letterSpacing: 3, fontWeight: 800, marginBottom: 4,
          }}>
            {STREET_LABELS[street] || 'PREFLOP'}
          </div>

          {/* Community card slots — 5 total, revealed progressively */}
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            {[0,1,2,3,4].map((i) => {
              const card = communityCards[i];
              const isFlop = i < 3;
              const isTurn = i === 3;
              const isRiver = i === 4;
              // Divider between flop and turn
              const showDivider = i === 3 || i === 4;

              return (
                <React.Fragment key={i}>
                  {showDivider && (
                    <div style={{ width: 1, height: 48, background: 'rgba(255,255,255,0.06)' }} />
                  )}
                  {card ? (
                    <motion.div
                      initial={{ scale: 0, rotateY: -90 }}
                      animate={{ scale: 1, rotateY: 0 }}
                      transition={{ delay: (i % 3) * 0.1, type: 'spring', stiffness: 300 }}
                    >
                      {(() => { const parsed = typeof card === 'string' ? parseCard(card) : card; return <PlayingCard rank={parsed?.rank} suit={parsed?.suit} faceDown={false} size="md" />; })()}
                    </motion.div>
                  ) : (
                    <div style={{
                      width: 44, height: 60, borderRadius: 6,
                      border: '1px dashed rgba(255,255,255,0.1)',
                      background: 'rgba(0,0,0,0.2)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <span style={{ fontSize: 14, color: 'rgba(255,255,255,0.08)' }}>?</span>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          <div style={{
            background: 'rgba(0,0,0,0.5)', borderRadius: 20,
            padding: '4px 16px', fontSize: 13, fontWeight: 700,
            color: '#E2E8F0', fontFamily: 'monospace',
            border: '1px solid rgba(255,255,255,0.08)',
          }}>
            POT: {formatStack(pot)}
          </div>
        </div>

        {/* Hero hole cards (above pot) */}
        {selectedHero !== null && heroCards.length > 0 && (
          <div style={{
            position: 'absolute',
            left: '50%', top: '62%',
            transform: 'translate(-50%, -50%)',
            display: 'flex', gap: 8, zIndex: 5,
          }}>
            {heroCards.map((card, i) => {
              const parsed = typeof card === 'string' ? parseCard(card) : card;
              return (
                <motion.div
                  key={i}
                  initial={{ scale: 0, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  transition={{ delay: i * 0.1, type: 'spring' }}
                >
                  <PlayingCard rank={parsed?.rank} suit={parsed?.suit} faceDown={false} size="lg" />
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Seats */}
        {SEAT_POSITIONS.map((_, index) => {
          const seatData = seatsByIndex[index];
          const isHero = seatData ? selectedHero === seatData.position : false;
          const isSelectable = isHeroSelection && selectedHero === null && seatData !== null;

          return (
            <Seat
              key={index}
              index={index}
              seatData={seatData}
              isHero={isHero}
              isSelected={selectedHero !== null}
              isSelectable={isSelectable}
              onClick={() => onHeroSelect(seatData ? seatData.position : index)}
              dealerIndex={dealerIndex}
              totalSeats={seats.length || 9}
            />
          );
        })}
      </div>

      {/* Session info — only show hand title if available */}
      {sessionState?.currentHand && (
        <div style={{
          position: 'absolute', top: isHeroSelection ? 90 : 16, left: '50%',
          transform: 'translateX(-50%)',
          fontSize: 11, color: '#6B7280', fontFamily: 'monospace',
          background: 'rgba(13,17,23,0.7)', padding: '4px 12px', borderRadius: 20,
          border: '1px solid #21262D',
        }}>
          Hand #{sessionState.handCount || 1} · {STREET_LABELS[street] || 'PREFLOP'}
        </div>
      )}

      {/* Bottom status bar */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        background: '#161B22', borderTop: '1px solid #21262D',
        padding: '10px 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', gap: 20, fontSize: 12, fontFamily: 'monospace', alignItems: 'center' }}>
          <span style={{ color: '#9CA3AF' }}>{playerAlias}</span>
          {selectedHero !== null && (
            <span style={{ color: '#F97316' }}>
              → {seats.find(s => s.position === selectedHero)?.playerName || `Seat ${selectedHero + 1}`}
            </span>
          )}
          <span style={{ color: '#4B5563' }}>|</span>
          <span style={{ color: '#6B7280' }}>
            Street: <span style={{ color: '#E2E8F0' }}>{STREET_LABELS[street] || 'PREFLOP'}</span>
          </span>
        </div>
        <div style={{
          fontSize: 14, fontWeight: 700, fontFamily: 'monospace',
          color: myScore >= 0 ? '#22C55E' : '#EF4444',
        }}>
          {myScore >= 0 ? '+' : ''}{myScore.toFixed(1)} BB EV
        </div>
      </div>
    </div>
  );
}
