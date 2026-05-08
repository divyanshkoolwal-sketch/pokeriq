import React, { useEffect, useState, useRef } from 'react';

const RADIUS = 28;
const STROKE = 4;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const TOTAL_SIZE = (RADIUS + STROKE) * 2;

export default function CountdownRing({ seconds = 15, onExpire, running = true }) {
  const [remaining, setRemaining] = useState(seconds);
  const intervalRef = useRef(null);
  const startRef = useRef(Date.now());
  const totalRef = useRef(seconds);
  const expiredRef = useRef(false);

  useEffect(() => {
    setRemaining(seconds);
    totalRef.current = seconds;
    startRef.current = Date.now();
    expiredRef.current = false;
  }, [seconds]);

  useEffect(() => {
    if (!running) return;

    intervalRef.current = setInterval(() => {
      const elapsed = (Date.now() - startRef.current) / 1000;
      const left = Math.max(0, totalRef.current - elapsed);
      setRemaining(left);

      if (left <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        clearInterval(intervalRef.current);
        onExpire && onExpire();
      }
    }, 100);

    return () => clearInterval(intervalRef.current);
  }, [running, onExpire]);

  const fraction = remaining / totalRef.current;
  const dashOffset = CIRCUMFERENCE * (1 - fraction);
  const isUrgent = remaining <= 5;

  const strokeColor = isUrgent
    ? '#EF4444'
    : remaining <= 10
    ? '#F97316'
    : '#F97316';

  return (
    <div style={{ position: 'relative', width: TOTAL_SIZE, height: TOTAL_SIZE }}>
      <svg width={TOTAL_SIZE} height={TOTAL_SIZE} style={{ transform: 'rotate(-90deg)' }}>
        {/* Background ring */}
        <circle
          cx={TOTAL_SIZE / 2}
          cy={TOTAL_SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="#1e293b"
          strokeWidth={STROKE}
        />
        {/* Progress ring */}
        <circle
          cx={TOTAL_SIZE / 2}
          cy={TOTAL_SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke={strokeColor}
          strokeWidth={STROKE}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          style={{
            transition: 'stroke-dashoffset 0.1s linear, stroke 0.3s ease',
            animation: isUrgent ? 'pulse 0.5s ease-in-out infinite alternate' : 'none',
          }}
        />
      </svg>
      <div style={{
        position: 'absolute', inset: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 16, fontWeight: 700, fontFamily: 'monospace',
        color: isUrgent ? '#EF4444' : '#E2E8F0',
      }}>
        {Math.ceil(remaining)}
      </div>
      <style>{`
        @keyframes pulse {
          from { opacity: 1; }
          to { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
}
