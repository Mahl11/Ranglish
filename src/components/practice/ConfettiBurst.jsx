import React, { useState, useEffect } from 'react';

const CONFETTI_COLORS = [
  '#5842f5',
  '#f59e0b',
  '#10b981',
  '#f43f5e',
  '#38bdf8',
  '#a855f7',
];

const PARTICLES = Array.from({ length: 26 }, (_, i) => {
  const left = 6 + ((i * 37) % 88);
  const tx = ((i % 7) - 3) * 28;
  const rot = (i % 2 === 0 ? 1 : -1) * (220 + (i * 45) % 240);
  const delay = (i % 6) * 65;
  const dur = 1400 + (i % 5) * 200;
  const isCircle = i % 4 === 0;
  return {
    id: i,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    left: `${left}%`,
    tx: `${tx}px`,
    rot: `${rot}deg`,
    delay: `${delay}ms`,
    dur: `${dur}ms`,
    isCircle,
  };
});

export default function ConfettiBurst({ active = true }) {
  const [visible, setVisible] = useState(active);

  useEffect(() => {
    if (!active) {
      setVisible(false);
      return;
    }
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 2400);
    return () => clearTimeout(timer);
  }, [active]);

  if (!visible) return null;

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden z-10"
      aria-hidden="true"
    >
      {PARTICLES.map((p) => (
        <span
          key={p.id}
          className={`animate-confetti-fall ${
            p.isCircle ? 'w-2 h-2 rounded-full' : 'w-2 h-3 rounded-xs'
          }`}
          style={{
            left: p.left,
            top: '-10px',
            backgroundColor: p.color,
            '--tx': p.tx,
            '--rot': p.rot,
            '--delay': p.delay,
            '--dur': p.dur,
          }}
        />
      ))}
    </div>
  );
}
