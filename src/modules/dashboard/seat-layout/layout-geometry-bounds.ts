/**
 * Bounding box in editor "world" units (same as `screen_meta_data` seat localX/localY space).
 */

export type WorldBounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

const PADDING_RATIO = 0.08;

function seatsBounds(seats: Record<string, unknown>): WorldBounds | null {
  const values = Object.values(seats);
  if (values.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of values) {
    if (!s || typeof s !== 'object') continue;
    const o = s as Record<string, unknown>;
    const x = Number(o['localX']) || 0;
    const y = Number(o['localY']) || 0;
    const w = Number(o['width']) || 20;
    const h = Number(o['height']) || 20;
    const hw = w / 2;
    const hh = h / 2;
    minX = Math.min(minX, x - hw);
    minY = Math.min(minY, y - hh);
    maxX = Math.max(maxX, x + hw);
    maxY = Math.max(maxY, y + hh);
  }
  if (minX === Infinity) return null;
  return { minX, minY, maxX, maxY };
}

function elementsBounds(elements: Record<string, unknown>): WorldBounds | null {
  const values = Object.values(elements);
  if (values.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of values) {
    if (!el || typeof el !== 'object') continue;
    const e = el as Record<string, unknown>;
    const type = String(e['type'] ?? '');
    const scale = Number(e['scale']) || 1;
    const ex = Number(e['x']) || 0;
    const ey = Number(e['y']) || 0;

    if (type === 'standing-section' || type === 'seating-section') {
      const w = (Number(e['width']) || 0) * scale;
      const h = (Number(e['height']) || 0) * scale;
      minX = Math.min(minX, ex - w / 2);
      minY = Math.min(minY, ey - h / 2);
      maxX = Math.max(maxX, ex + w / 2);
      maxY = Math.max(maxY, ey + h / 2);
    } else if (type === 'circle') {
      const r =
        (Number(e['radius']) || Math.min(Number(e['width']) || 0, Number(e['height']) || 0) / 2) * scale;
      minX = Math.min(minX, ex - r);
      minY = Math.min(minY, ey - r);
      maxX = Math.max(maxX, ex + r);
      maxY = Math.max(maxY, ey + r);
    } else if (type === 'rectangle') {
      const w = (Number(e['width']) || 0) * scale;
      const h = (Number(e['height']) || 0) * scale;
      minX = Math.min(minX, ex - w / 2);
      minY = Math.min(minY, ey - h / 2);
      maxX = Math.max(maxX, ex + w / 2);
      maxY = Math.max(maxY, ey + h / 2);
    } else if (type === 'path' && Array.isArray(e['points'])) {
      for (const p of e['points'] as unknown[]) {
        if (!p || typeof p !== 'object') continue;
        const pt = p as Record<string, unknown>;
        const px = (Number(pt['x']) || 0) * scale;
        const py = (Number(pt['y']) || 0) * scale;
        minX = Math.min(minX, px);
        minY = Math.min(minY, py);
        maxX = Math.max(maxX, px);
        maxY = Math.max(maxY, py);
      }
    }
  }
  if (minX === Infinity) return null;
  return { minX, minY, maxX, maxY };
}

function mergeBounds(a: WorldBounds, b: WorldBounds): WorldBounds {
  return {
    minX: Math.min(a.minX, b.minX),
    minY: Math.min(a.minY, b.minY),
    maxX: Math.max(a.maxX, b.maxX),
    maxY: Math.max(a.maxY, b.maxY),
  };
}

function padBounds(b: WorldBounds): WorldBounds {
  const w = Math.max(b.maxX - b.minX, 1);
  const h = Math.max(b.maxY - b.minY, 1);
  const pw = w * (1 + PADDING_RATIO * 2);
  const ph = h * (1 + PADDING_RATIO * 2);
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  return {
    minX: cx - pw / 2,
    minY: cy - ph / 2,
    maxX: cx + pw / 2,
    maxY: cy + ph / 2,
  };
}

/** Parse `screen_meta_data` JSON and return padded world bounds for camera fit. */
export function computeWorldBoundsFromScreenMeta(screenMetaData: unknown): WorldBounds | null {
  let scene: Record<string, unknown>;
  if (screenMetaData == null) return null;
  if (typeof screenMetaData === 'string') {
    try {
      scene = JSON.parse(screenMetaData) as Record<string, unknown>;
    } catch {
      return null;
    }
  } else if (typeof screenMetaData === 'object') {
    scene = screenMetaData as Record<string, unknown>;
  } else {
    return null;
  }

  const seats = scene['seats'];
  const sb =
    seats && typeof seats === 'object' ? seatsBounds(seats as Record<string, unknown>) : null;

  const elements = scene['elements'];
  const eb =
    elements && typeof elements === 'object'
      ? elementsBounds(elements as Record<string, unknown>)
      : null;

  let combined: WorldBounds | null = sb;
  if (eb) {
    combined = combined ? mergeBounds(combined, eb) : eb;
  }
  if (!combined) return null;
  return padBounds(combined);
}
