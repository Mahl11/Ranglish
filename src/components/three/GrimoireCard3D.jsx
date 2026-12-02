import React, { useEffect, useRef, useState } from 'react';

export default function GrimoireCard3D({
  children,
  cardKey,
  isRolling = false,
  className = '',
}) {
  const cardRef = useRef(null);
  const sheenRef = useRef(null);
  const [allow3D, setAllow3D] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const motionOk = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    setAllow3D(motionOk && finePointer);
  }, []);

  const handlePointerMove = (e) => {
    if (!allow3D || isRolling || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const normX = ((e.clientX - rect.left) / rect.width - 0.5) * 2; // -1..1
    const normY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;  // -1..1

    const rotY = Math.max(-4.5, Math.min(4.5, normX * 4.5));
    const rotX = Math.max(-4, Math.min(4, -normY * 4));

    cardRef.current.style.transform = `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;

    if (sheenRef.current) {
      const px = ((normX + 1) / 2) * 100;
      const py = ((normY + 1) / 2) * 100;
      sheenRef.current.style.opacity = '1';
      sheenRef.current.style.background = `radial-gradient(circle 280px at ${px.toFixed(1)}% ${py.toFixed(1)}%, rgba(124, 108, 240, 0.12), rgba(251, 191, 36, 0.06) 45%, transparent 75%)`;
    }
  };

  const handlePointerLeave = () => {
    if (cardRef.current) {
      cardRef.current.style.transform = 'rotateX(0deg) rotateY(0deg)';
    }
    if (sheenRef.current) {
      sheenRef.current.style.opacity = '0';
    }
  };

  return (
    <div style={{ perspective: '1100px' }}>
      <div
        key={cardKey}
        ref={cardRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{ transformStyle: 'preserve-3d' }}
        className={`relative transition-transform duration-200 ease-out ${
          isRolling
            ? 'scale-[0.97] opacity-80 ring-2 ring-amber-400/70'
            : 'animate-grimoire-flip'
        } ${className}`}
      >
        {/* Subtle holographic mana sheen layer */}
        <div
          ref={sheenRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-200 z-10"
        />
        <div className="relative z-20 space-y-4">{children}</div>
      </div>
    </div>
  );
}
