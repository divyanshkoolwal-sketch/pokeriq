import React from 'react';
import { motion } from 'framer-motion';
import { getCardSymbol, getSuitColor } from '../utils/pokerUtils.js';

const SIZES = {
  sm: { width: 40, height: 56, fontSize: 14, symbolSize: 18 },
  md: { width: 60, height: 84, fontSize: 18, symbolSize: 26 },
  lg: { width: 80, height: 112, fontSize: 22, symbolSize: 34 },
};

export default function PlayingCard({ rank, suit, faceDown = false, size = 'md', animate = true }) {
  const dims = SIZES[size] || SIZES.md;
  const symbol = getCardSymbol(suit);
  const color = getSuitColor(suit);

  const cardStyle = {
    width: dims.width,
    height: dims.height,
    borderRadius: 6,
    position: 'relative',
    display: 'inline-flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    padding: '4px 5px',
    userSelect: 'none',
    flexShrink: 0,
  };

  const faceDownCard = (
    <div
      style={{
        ...cardStyle,
        background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
        border: '1px solid #334155',
        boxShadow: '0 2px 8px rgba(0,0,0,0.5)',
      }}
    >
      <div style={{
        position: 'absolute', inset: 3,
        borderRadius: 4,
        border: '1px solid #1e3a5f',
        backgroundImage: `repeating-linear-gradient(
          45deg,
          transparent,
          transparent 4px,
          rgba(249,115,22,0.05) 4px,
          rgba(249,115,22,0.05) 5px
        )`,
      }} />
    </div>
  );

  const faceUpCard = (
    <div
      style={{
        ...cardStyle,
        background: '#FFFFFF',
        border: '1px solid #e2e8f0',
        boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1 }}>
        <span style={{ fontSize: dims.fontSize, fontWeight: 700, color, fontFamily: 'monospace' }}>{rank}</span>
        <span style={{ fontSize: dims.fontSize - 4, color }}>{symbol}</span>
      </div>
      <div style={{
        position: 'absolute', top: '50%', left: '50%',
        transform: 'translate(-50%, -50%)',
        fontSize: dims.symbolSize, color, opacity: 0.15, userSelect: 'none',
      }}>
        {symbol}
      </div>
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'flex-end',
        transform: 'rotate(180deg)', lineHeight: 1,
      }}>
        <span style={{ fontSize: dims.fontSize, fontWeight: 700, color, fontFamily: 'monospace' }}>{rank}</span>
        <span style={{ fontSize: dims.fontSize - 4, color }}>{symbol}</span>
      </div>
    </div>
  );

  if (!animate) {
    return faceDown ? faceDownCard : faceUpCard;
  }

  return (
    <motion.div
      initial={{ rotateY: faceDown ? 0 : 90, opacity: 0, scale: 0.8 }}
      animate={{ rotateY: 0, opacity: 1, scale: 1 }}
      exit={{ rotateY: 90, opacity: 0, scale: 0.8 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      style={{ display: 'inline-block', perspective: 600 }}
    >
      {faceDown ? faceDownCard : faceUpCard}
    </motion.div>
  );
}
