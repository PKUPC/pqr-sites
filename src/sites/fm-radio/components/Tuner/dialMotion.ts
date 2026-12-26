// The fixed scale and the grip share one angle. Only the readout snaps to steps
// while the pointer is down.
export const dialArc = 250;
const slideDistance = 18;

interface Point {
  clientX: number;
  clientY: number;
}

export function beginDialMotion(
  point: Point,
  box: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  level: number,
  total: number,
) {
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const radius = box.width / 2;
  const x0 = point.clientX - cx;
  const y0 = point.clientY - cy;
  // The black readout occupies the inner half of the knob's radius.
  const startRadius = Math.hypot(x0, y0);
  const onHub = startRadius < radius * 0.5;
  const axle = radius * 0.33;
  const diameterBand = radius * 0.2;
  let across = Math.abs(y0) <= diameterBand;
  const pitch = dialArc / total;
  let previous: number | null = Math.atan2(y0, x0);
  let angle = pitch * level;
  let mode: 'slide' | 'rotate' | undefined;
  const limit = (value: number) => Math.min(dialArc, Math.max(0, value));

  // Null is a tap. Once a drag begins, returning to the initial step cancels it.
  return (sample: Point) => {
    const x = sample.clientX - cx;
    const y = sample.clientY - cy;
    const dx = x - x0;
    const dy = y - y0;
    const distance = Math.hypot(x, y);
    if (!mode) {
      // Allow a small wobble on a tap while keeping short arcs responsive.
      if (Math.hypot(dx, dy) < 7 && (onHub || Math.abs(x0 * dy - y0 * dx) < 1.5 * startRadius))
        return null;
      mode = onHub ? 'slide' : 'rotate';
    }
    // A radial start on the metal is still a turn. Only a straight swipe
    // that actually crosses the axle can take over from the rim.
    if (mode === 'rotate' && across) {
      across = Math.abs(y) <= diameterBand;
      if (across && x0 * x < 0 && Math.abs(x) > axle) mode = 'slide';
    }
    if (mode === 'slide') {
      const offset =
        Math.abs(dy) > Math.abs(dx) ? 0 : Math.max(-1, Math.min(1, dx / slideDistance));
      const step = Math.min(total, Math.max(0, level + Math.trunc(offset)));
      return { angle: limit(pitch * (level + offset)), step };
    }

    // Re-anchor across the axle. Take the shortest signed increment at ±π,
    // and discard all excess rotation at a stop so reversal is immediate.
    if (distance < axle) {
      previous = null;
    } else {
      const bearing = Math.atan2(y, x);
      const delta = bearing - (previous ?? bearing);
      previous = bearing;
      const degrees = (Math.atan2(Math.sin(delta), Math.cos(delta)) * 180) / Math.PI;
      if (Math.abs(degrees) <= 135) angle = limit(angle + degrees);
    }
    return { angle, step: Math.round(angle / pitch) };
  };
}
