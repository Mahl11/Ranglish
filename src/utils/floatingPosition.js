/**
 * Geometry helpers for positioning floating drawers/panels anchored cleanly
 * directly to the trigger button that opened them.
 */

export function clampFloatingBox(x, y, width, height, viewportW, viewportH, margin = 12) {
  const maxX = Math.max(margin, viewportW - width - margin);
  const maxY = Math.max(margin, viewportH - height - margin);
  return {
    x: Math.min(Math.max(margin, Math.round(x)), Math.round(maxX)),
    y: Math.min(Math.max(margin, Math.round(y)), Math.round(maxY)),
  };
}

export function computeAnchoredWindowPos(
  anchorRect,
  winWidth = 350,
  winHeight = 340,
  viewportW = typeof window !== 'undefined' ? window.innerWidth : 1280,
  viewportH = typeof window !== 'undefined' ? window.innerHeight : 720,
  margin = 12
) {
  const w = Math.min(winWidth, Math.max(240, viewportW - margin * 2));
  const h = Math.min(winHeight, Math.max(220, viewportH - margin * 2));

  const safeAnchor = anchorRect || {
    left: Math.max(margin, viewportW - 220),
    top: Math.max(margin, viewportH - 80),
    right: Math.max(margin + 120, viewportW - 28),
    bottom: Math.max(margin + 48, viewportH - 28),
  };

  const centerX = (safeAnchor.left + safeAnchor.right) / 2;
  const centerY = (safeAnchor.top + safeAnchor.bottom) / 2;
  const isRightSide = centerX >= viewportW / 2;
  const isBottomHalf = centerY >= viewportH / 2;

  const rawX = isRightSide ? safeAnchor.right - w : safeAnchor.left;
  const rawY = isBottomHalf ? safeAnchor.bottom - h : safeAnchor.top;

  const clamped = clampFloatingBox(rawX, rawY, w, h, viewportW, viewportH, margin);
  return {
    x: clamped.x,
    y: clamped.y,
    transformOrigin: `${isBottomHalf ? 'bottom' : 'top'} ${isRightSide ? 'right' : 'left'}`,
  };
}
