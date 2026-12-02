import React, { useEffect, useRef } from 'react';

function rotate3D([x, y, z], rx, ry) {
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x1 = x * cosY - z * sinY;
  const z1 = x * sinY + z * cosY;

  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y2 = y * cosX - z1 * sinX;
  const z2 = y * sinX + z1 * cosX;

  return [x1, y2, z2];
}

function project3D([x, y, z], cx, cy, scale, focal = 3.8) {
  const factor = focal / (focal + z);
  return [cx + x * scale * factor, cy + y * scale * factor, z];
}

const PORTAL_SPARKS = Array.from({ length: 14 }, (_, i) => ({
  angle: (i / 14) * Math.PI * 2,
  radius: 0.94 + (i % 3) * 0.14,
  tiltX: ((i % 4) - 1.5) * 0.42,
  speed: 0.7 + (i % 3) * 0.25,
  size: 1.4 + (i % 2) * 0.8,
}));

export default function VoicePortalOrb3D({
  isRecording = false,
  stream = null,
  secondsLeft = 40,
  size = 112,
}) {
  const canvasRef = useRef(null);
  const levelRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    let audioCtx = null;
    let analyser = null;
    let source = null;
    let freqData = null;

    if (isRecording && stream) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          audioCtx = new AudioCtx();
          analyser = audioCtx.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.78;
          source = audioCtx.createMediaStreamSource(stream);
          source.connect(analyser);
          freqData = new Uint8Array(analyser.frequencyBinCount);
        }
      } catch {
        // Fall back smoothly to organic synthetic pulse if browser blocks analyser
        analyser = null;
      }
    }

    let time = 0;
    let rafId = null;

    const drawLoopCircle = (rx, ry, radius, tiltX, tiltZ, color, lineWidth) => {
      const steps = 36;
      const cx = size / 2;
      const cy = size / 2;
      const scale = size * 0.34;
      ctx.beginPath();
      for (let i = 0; i <= steps; i += 1) {
        const th = (i / steps) * Math.PI * 2;
        const lx = Math.cos(th) * radius;
        const lz = Math.sin(th) * radius;
        const ly = Math.sin(th + tiltZ) * radius * Math.sin(tiltX);
        const [rxp, ryp, rzp] = rotate3D([lx, ly, lz], rx, ry);
        const [sx, sy] = project3D([rxp, ryp, rzp], cx, cy, scale);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    };

    const renderFrame = () => {
      let targetLevel = 0;
      if (isRecording) {
        if (analyser && freqData) {
          analyser.getByteFrequencyData(freqData);
          let sum = 0;
          const bins = Math.min(freqData.length, 24);
          for (let i = 0; i < bins; i += 1) {
            sum += freqData[i];
          }
          const avg = sum / (bins * 255);
          targetLevel = Math.min(1, avg * 2.4 + 0.14);
        } else {
          targetLevel = 0.25 + Math.abs(Math.sin(time * 4.5)) * 0.45;
        }
      }

      levelRef.current = levelRef.current * 0.8 + targetLevel * 0.2;
      const lv = reducedMotion ? (isRecording ? 0.35 : 0) : levelRef.current;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const baseScale = size * 0.34;

      // 1. Portal Halo Glow
      const haloRadius = size * (0.42 + lv * 0.08);
      const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, haloRadius);
      if (isRecording) {
        halo.addColorStop(0, `rgba(244, 63, 94, ${0.42 + lv * 0.32})`);
        halo.addColorStop(0.55, `rgba(168, 85, 247, ${0.24 + lv * 0.2})`);
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        halo.addColorStop(0, 'rgba(88, 66, 245, 0.26)');
        halo.addColorStop(0.65, 'rgba(129, 140, 248, 0.1)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, size, size);

      // 2. 3D Geodesic Wireframe Orb (breathing with voice energy)
      const orbRadius = 0.62 + lv * 0.24;
      const orbRotY = time * (isRecording ? 1.45 : 0.45);
      const orbRotX = Math.sin(time * 0.7) * 0.32;
      const wireColor = isRecording
        ? `rgba(251, 191, 36, ${0.42 + lv * 0.35})`
        : 'rgba(129, 140, 248, 0.42)';

      // Latitude bands
      [-0.55, 0, 0.55].forEach((lat) => {
        const ringR = Math.cos(lat) * orbRadius;
        const ringY = Math.sin(lat) * orbRadius;
        const segs = 28;
        ctx.beginPath();
        for (let i = 0; i <= segs; i += 1) {
          const th = (i / segs) * Math.PI * 2;
          const pt = rotate3D(
            [Math.cos(th) * ringR, ringY, Math.sin(th) * ringR],
            orbRotX,
            orbRotY
          );
          const [sx, sy] = project3D(pt, cx, cy, baseScale);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.strokeStyle = wireColor;
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // Longitude meridians
      for (let m = 0; m < 4; m += 1) {
        const merAngle = (m / 4) * Math.PI;
        const segs = 24;
        ctx.beginPath();
        for (let i = 0; i <= segs; i += 1) {
          const phi = (i / segs) * Math.PI * 2;
          const pt = rotate3D(
            [
              Math.cos(phi) * orbRadius * Math.cos(merAngle),
              Math.sin(phi) * orbRadius,
              Math.cos(phi) * orbRadius * Math.sin(merAngle),
            ],
            orbRotX,
            orbRotY
          );
          const [sx, sy] = project3D(pt, cx, cy, baseScale);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.strokeStyle = wireColor;
        ctx.lineWidth = 0.95;
        ctx.stroke();
      }

      // Glowing Energy Core Sphere
      const coreR = size * (0.14 + lv * 0.08);
      const core = ctx.createRadialGradient(
        cx - coreR * 0.25,
        cy - coreR * 0.25,
        1,
        cx,
        cy,
        coreR
      );
      if (isRecording) {
        core.addColorStop(0, '#fffbeb');
        core.addColorStop(0.45, '#f43f5e');
        core.addColorStop(1, 'rgba(168, 85, 247, 0.25)');
      } else {
        core.addColorStop(0, '#eef2ff');
        core.addColorStop(0.55, '#5842f5');
        core.addColorStop(1, 'rgba(88, 66, 245, 0.15)');
      }
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fillStyle = core;
      ctx.fill();

      // 3. 3 Gyroscopic Portal Rings
      const speedMult = isRecording ? 1.85 + lv * 1.4 : 0.65;
      drawLoopCircle(
        0.55,
        time * 0.9 * speedMult,
        0.95 + lv * 0.14,
        0.4,
        0,
        isRecording ? 'rgba(244, 63, 94, 0.78)' : 'rgba(88, 66, 245, 0.52)',
        1.7
      );
      drawLoopCircle(
        -0.5,
        -time * 0.72 * speedMult,
        1.08 + lv * 0.18,
        -0.45,
        1.2,
        isRecording ? 'rgba(251, 191, 36, 0.74)' : 'rgba(129, 140, 248, 0.44)',
        1.4
      );
      drawLoopCircle(
        0.18,
        time * 0.5 * speedMult,
        1.2 + lv * 0.12,
        0.65,
        2.1,
        isRecording ? 'rgba(192, 132, 252, 0.68)' : 'rgba(99, 102, 241, 0.34)',
        1.15
      );

      // 4. Orbiting Mana Sparks
      PORTAL_SPARKS.forEach((sp, idx) => {
        const ang = sp.angle + time * sp.speed * (isRecording ? 1.9 + lv : 0.7);
        const r = sp.radius + lv * 0.16;
        const pt = rotate3D(
          [Math.cos(ang) * r, Math.sin(ang * 2) * 0.22, Math.sin(ang) * r],
          sp.tiltX,
          time * 0.3
        );
        const [sx, sy, sz] = project3D(pt, cx, cy, baseScale);
        const alpha = Math.max(0.2, Math.min(0.95, 0.7 - sz * 0.25));
        ctx.beginPath();
        ctx.arc(sx, sy, sp.size * (isRecording ? 1.15 : 0.85), 0, Math.PI * 2);
        ctx.fillStyle = isRecording
          ? idx % 2 === 0
            ? `rgba(251, 191, 36, ${alpha})`
            : `rgba(251, 113, 133, ${alpha})`
          : `rgba(129, 140, 248, ${alpha})`;
        ctx.fill();
      });

      ctx.restore();
    };

    const tick = () => {
      time += 0.024;
      renderFrame();
      rafId = window.requestAnimationFrame(tick);
    };

    if (reducedMotion) {
      renderFrame();
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (source) {
        try {
          source.disconnect();
        } catch {}
      }
      if (audioCtx) {
        try {
          audioCtx.close();
        } catch {}
      }
    };
  }, [isRecording, stream, size]);

  return (
    <div className="flex flex-col items-center shrink-0 select-none">
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        aria-label={isRecording ? 'Portal suara aktif merekam' : 'Portal suara siap'}
        className="pointer-events-none"
      />
      <span
        className={`-mt-2 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold border tracking-wider uppercase ${
          isRecording
            ? 'bg-rose-500/15 text-rose-600 border-rose-500/35 animate-pulse'
            : 'theme-bg-card theme-border theme-text-faint'
        }`}
      >
        {isRecording ? `Portal Aktif · ${secondsLeft}s` : 'Portal Siap'}
      </span>
    </div>
  );
}
