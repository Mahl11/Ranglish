import React, { useState } from 'react';

const MASCOT_MOOD_SRC = {
  smile: '/mascot/maya-smile.webp',
  happy: '/mascot/maya-happy.webp',
  thinking: '/mascot/maya-thinking.webp',
  surprised: '/mascot/maya-surprised.webp',
  full: '/mascot/maya-full.webp',
};

const SIZE_CLASSES = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-xl',
  xl: 'w-20 h-20 text-2xl',
};

const DOT_SIZES = {
  xs: 'w-2 h-2 border',
  sm: 'w-2.5 h-2.5 border-2',
  md: 'w-3 h-3 border-2',
  lg: 'w-3.5 h-3.5 border-2',
  xl: 'w-4 h-4 border-2',
};

export default function MayaMascotAvatar({
  mood = 'smile',
  size = 'md',
  showStatus = false,
  isTyping = false,
  className = '',
  alt = 'Kak Maya — Mentor Oxford Ranglish',
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = MASCOT_MOOD_SRC[mood] || MASCOT_MOOD_SRC.smile;
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const dotClass = DOT_SIZES[size] || DOT_SIZES.md;

  return (
    <div
      className={`relative rounded-full shrink-0 select-none ${sizeClass} ${className}`}
    >
      <div className="w-full h-full rounded-full overflow-hidden bg-gradient-to-tr from-[#ede9fe] via-[#f5f3ff] to-[#fef3c7] ring-2 ring-white/85 dark:ring-[#7c6cf0]/45 shadow-sm flex items-center justify-center">
        {!imgFailed ? (
          <img
            src={src}
            alt={alt}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-top scale-105"
          />
        ) : (
          <span className="font-black text-[#5842f5]">M</span>
        )}
      </div>

      {showStatus && (
        <span
          className={`absolute bottom-0 right-0 rounded-full border-white dark:border-[#161927] ${dotClass} ${
            isTyping ? 'bg-emerald-400 animate-ping' : 'bg-emerald-500'
          }`}
          title={isTyping ? 'Kak Maya sedang mengetik...' : 'Online'}
        />
      )}
    </div>
  );
}
