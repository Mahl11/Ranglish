import React, { useEffect, useRef, useState } from 'react';

const TIER_PALETTES = {
  mythic: {
    name: 'Mythic Crystal',
    baseRgb: [124, 108, 240], // Violet
    hiRgb: [251, 191, 36],   // Gold
    edge: 'rgba(233, 213, 255, 0.78)',
    ringA: 'rgba(251, 191, 36, 0.78)',
    ringB: 'rgba(167, 139, 250, 0.68)',
    glow: 'rgba(124, 108, 240, 0.42)',
    badgeClass: 'bg-amber-400/20 text-amber-200 border-amber-300/40',
  },
  radiant: {
    name: 'Emerald Relic',
    baseRgb: [16, 185, 129],  // Emerald
    hiRgb: [56, 189, 248],   // Cyan
    edge: 'rgba(167, 243, 208, 0.75)',
    ringA: 'rgba(56, 189, 248, 0.72)',
    ringB: 'rgba(52, 211, 153, 0.65)',
    glow: 'rgba(16, 185, 129, 0.36)',
    badgeClass: 'bg-emerald-400/20 text-emerald-200 border-emerald-300/35',
  },
  azure: {
    name: 'Azure Shard',
    baseRgb: [59, 130, 246],  // Blue
    hiRgb: [129, 140, 248],  // Indigo
    edge: 'rgba(191, 219, 254, 0.72)',
    ringA: 'rgba(129, 140, 248, 0.68)',
    ringB: 'rgba(96, 165, 250, 0.58)',
    glow: 'rgba(59, 130, 246, 0.32)',
    badgeClass: 'bg-sky-400/20 text-sky-200 border-sky-300/35',
  },
  amber: {
    name: 'Ember Stone',
    baseRgb: [245, 158, 11],  // Amber
    hiRgb: [251, 113, 133],  // Rose
    edge: 'rgba(253, 230, 138, 0.68)',
    ringA: 'rgba(251, 113, 133, 0.6)',
    ringB: 'rgba(245, 158, 11, 0.55)',
    glow: 'rgba(245, 158, 11, 0.3)',
    badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/35',
  },
};

function getPaletteForScore(score, passed) {
  if (score >= 5) return TIER_PALETTES.mythic;
  if (score === 4) return TIER_PALETTES.radiant;
  if (passed || score >= 3) return TIER_PALETTES.azure;
  return TIER_PALETTES.amber;
}

function rotatePoint([x, y, z], rx, ry) {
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

function projectPoint([x, y, z], cx, cy, scale, focal = 4.2) {
  const factor = focal / (focal + z);
  return [cx + x * scale * factor, cy + y * scale * factor, z];
}

function buildCrystalGeometry() {
  const top = [0, -1.22, 0];
  const bot = [0, 1.22, 0];
  const belt = [];
  const sides = 6;
  for (let i = 0; i < sides; i += 1) {
    const angle = (i / sides) * Math.PI * 2;
    const radius = 0.64;
    belt.push([Math.cos(angle) * radius, (i % 2 === 0 ? -0.04 : 0.04), Math.sin(angle) * radius]);
  }
  // Vertices: 0 = top, 1 = bot, 2..7 = belt
  const vertices = [top, bot, ...belt];
  const faces = [];
  for (let i = 0; i < sides; i += 1) {
    const curr = 2 + i;
    const next = 2 + ((i + 1) % sides);
    faces.push([0, next, curr]); // Top facet (outward winding)
    faces.push([1, curr, next]); // Bottom facet
  }
  return { vertices, faces };
}

const CRYSTAL_GEO = buildCrystalGeometry();

function buildOrbitParticles(count = 16) {
  const list = [];
  for (let i = 0; i < count; i += 1) {
    list.push({
      phase: (i / count) * Math.PI * 2,
      radius: 0.92 + (i % 4) * 0.14,
      tilt: ((i % 5) - 2) * 0.28,
      yAmp: ((i % 3) - 1) * 0.35,
      size: 1.5 + (i % 3) * 0.7,
      speed: 0.55 + (i % 4) * 0.16,
    });
  }
  return list;
}

const ORBIT_PARTICLES = buildOrbitParticles(16);

export default function ManaCrystal3D({ score = 5, passed = true, size = 136 }) {
  const canvasRef = useRef(null);
  const stateRef = useRef({
    rotX: 0.24,
    rotY: 0.4,
    velX: 0,
    velY: 0.011,
    dragging: false,
    lastX: 0,
    lastY: 0,
    time: 0,
  });
  const [isDragging, setIsDragging] = useState(false);

  const palette = getPaletteForScore(score, passed);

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

    let rafId = null;

    const drawRing3D = (rx, ry, radius, tiltA, tiltB, color, width, backHalf) => {
      const steps = 40;
      const cx = size / 2;
      const cy = size / 2;
      const scale = size * 0.34;
      const pts = [];

      for (let i = 0; i <= steps; i += 1) {
        const theta = (i / steps) * Math.PI * 2;
        const px = Math.cos(theta) * radius;
        const pz = Math.sin(theta) * radius;
        // Tilt ring locally before global rotation
        const yTilted = px * Math.sin(tiltA) + pz * Math.sin(tiltB);
        const xTilted = px * Math.cos(tiltA);
        const zTilted = pz * Math.cos(tiltB);

        const rotated = rotatePoint([xTilted, yTilted, zTilted], rx * 0.55, ry * 0.4);
        pts.push(projectPoint(rotated, cx, cy, scale));
      }

      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      for (let i = 0; i < steps; i += 1) {
        const zMid = (pts[i][2] + pts[i + 1][2]) / 2;
        if (backHalf ? zMid <= 0 : zMid > 0) {
          ctx.beginPath();
          ctx.moveTo(pts[i][0], pts[i][1]);
          ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
          ctx.stroke();
        }
      }
    };

    const drawFrame = () => {
      const st = stateRef.current;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2 + Math.sin(st.time * 2) * (reducedMotion ? 0 : 2.5);
      const scale = size * 0.33;

      // Ambient mana glow behind crystal
      const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.45);
      aura.addColorStop(0, palette.glow);
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, size, size);

      // Back halves of 3D rune rings
      drawRing3D(st.rotX, st.rotY + st.time * 0.65, 1.05, 0.42, -0.35, palette.ringA, 1.6, true);
      drawRing3D(st.rotX, st.rotY - st.time * 0.45, 1.2, -0.45, 0.32, palette.ringB, 1.2, true);

      // Transform crystal vertices
      const transformed = CRYSTAL_GEO.vertices.map((v) => rotatePoint(v, st.rotX, st.rotY));
      const projected = transformed.map((v) => projectPoint(v, cx, cy, scale));

      const lightDir = [-0.45, -0.58, -0.68];
      const lightLen = Math.hypot(...lightDir);
      const lx = lightDir[0] / lightLen;
      const ly = lightDir[1] / lightLen;
      const lz = lightDir[2] / lightLen;

      // Z-sort faces (back-to-front Painter's algorithm)
      const sortedFaces = CRYSTAL_GEO.faces
        .map((face) => {
          const [aIdx, bIdx, cIdx] = face;
          const va = transformed[aIdx];
          const vb = transformed[bIdx];
          const vc = transformed[cIdx];

          const ux = vb[0] - va[0];
          const uy = vb[1] - va[1];
          const uz = vb[2] - va[2];
          const wx = vc[0] - va[0];
          const wy = vc[1] - va[1];
          const wz = vc[2] - va[2];

          const nx = uy * wz - uz * wy;
          const ny = uz * wx - ux * wz;
          const nz = ux * wy - uy * wx;
          const nLen = Math.hypot(nx, ny, nz) || 1;
          const nnx = nx / nLen;
          const nny = ny / nLen;
          const nnz = nz / nLen;

          const avgZ = (va[2] + vb[2] + vc[2]) / 3;
          return {
            face,
            avgZ,
            nnx,
            nny,
            nnz,
          };
        })
        .sort((f1, f2) => f2.avgZ - f1.avgZ);

      sortedFaces.forEach(({ face, nnx, nny, nnz }) => {
        // Only draw front-facing crystal sides nicely with semi-translucent mana glass feel
        const dot = Math.max(-0.2, nnx * lx + nny * ly + nnz * lz);
        const diffuse = Math.max(0, dot);
        const spec = Math.pow(Math.max(0, nnx * -0.35 + nny * -0.45 + nnz * -0.82), 8);

        const [br, bg, bb] = palette.baseRgb;
        const [hr, hg, hb] = palette.hiRgb;

        const mixT = Math.min(1, diffuse * 0.65 + spec * 0.85);
        const r = Math.round(br * (1 - mixT * 0.55) + hr * mixT * 0.72 + spec * 90);
        const g = Math.round(bg * (1 - mixT * 0.55) + hg * mixT * 0.72 + spec * 90);
        const b = Math.round(bb * (1 - mixT * 0.55) + hb * mixT * 0.72 + spec * 90);
        const alpha = nnz < 0.05 ? 0.86 : 0.34;

        const pa = projected[face[0]];
        const pb = projected[face[1]];
        const pc = projected[face[2]];

        ctx.beginPath();
        ctx.moveTo(pa[0], pa[1]);
        ctx.lineTo(pb[0], pb[1]);
        ctx.lineTo(pc[0], pc[1]);
        ctx.closePath();

        ctx.fillStyle = `rgba(${Math.min(255, r)}, ${Math.min(255, g)}, ${Math.min(255, b)}, ${alpha})`;
        ctx.fill();
        ctx.strokeStyle = palette.edge;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      });

      // Front halves of 3D rune rings
      drawRing3D(st.rotX, st.rotY + st.time * 0.65, 1.05, 0.42, -0.35, palette.ringA, 1.8, false);
      drawRing3D(st.rotX, st.rotY - st.time * 0.45, 1.2, -0.45, 0.32, palette.ringB, 1.4, false);

      // Orbiting 3D stardust particles
      ORBIT_PARTICLES.forEach((p, idx) => {
        const ang = p.phase + st.time * p.speed;
        const px = Math.cos(ang) * p.radius;
        const py = Math.sin(ang * 1.4) * p.yAmp;
        const pz = Math.sin(ang) * p.radius;
        const rPt = rotatePoint([px, py, pz], p.tilt, st.rotY * 0.25);
        const [sx, sy, sz] = projectPoint(rPt, cx, cy, scale);
        const alpha = Math.max(0.25, Math.min(0.95, 0.65 - sz * 0.28));

        ctx.beginPath();
        ctx.arc(sx, sy, p.size * (sz < 0 ? 1.15 : 0.8), 0, Math.PI * 2);
        ctx.fillStyle = idx % 2 === 0 ? `rgba(255, 255, 255, ${alpha})` : palette.ringA;
        ctx.fill();
      });

      ctx.restore();
    };

    const tick = () => {
      const st = stateRef.current;
      if (!st.dragging) {
        st.rotY += st.velY;
        st.rotX += st.velX;
        // Blend velocity gently back to idle spin
        st.velY = st.velY * 0.96 + 0.011 * 0.04;
        st.velX *= 0.92;
        // Gentle settle on pitch
        st.rotX = st.rotX * 0.985 + 0.24 * 0.015;
      }
      st.time += 0.022;
      drawFrame();
      rafId = window.requestAnimationFrame(tick);
    };

    if (reducedMotion) {
      drawFrame();
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [palette, size]);

  const handlePointerDown = (e) => {
    const st = stateRef.current;
    st.dragging = true;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    const st = stateRef.current;
    if (!st.dragging) return;
    const dx = e.clientX - st.lastX;
    const dy = e.clientY - st.lastY;
    st.lastX = e.clientX;
    st.lastY = e.clientY;

    st.velY = dx * 0.012;
    st.velX = dy * 0.008;
    st.rotY += st.velY;
    st.rotX = Math.max(-0.85, Math.min(0.85, st.rotX + st.velX));
  };

  const handlePointerEnd = () => {
    stateRef.current.dragging = false;
    setIsDragging(false);
  };

  return (
    <div className="relative z-20 flex flex-col items-center select-none">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onPointerLeave={handlePointerEnd}
        style={{ width: size, height: size, touchAction: 'none' }}
        aria-label={`Kristal Mana 3D ${palette.name}`}
        title="Geser kristal untuk memutar 360°"
        className={`rounded-full transition-transform duration-150 ${
          isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-[1.03]'
        }`}
      />
      <span
        className={`-mt-2 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border tracking-wide ${palette.badgeClass}`}
      >
        {palette.name} · Geser 360°
      </span>
    </div>
  );
}
