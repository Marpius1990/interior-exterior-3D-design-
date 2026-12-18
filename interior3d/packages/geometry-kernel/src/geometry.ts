import type { Obb, Vec2 } from './types';

export const EPS = 1e-6;

export function obbCorners(o: Obb): Vec2[] {
  const c = Math.cos(o.angle);
  const s = Math.sin(o.angle);
  const ax = { x: c, y: s };
  const ay = { x: -s, y: c };
  const p = (sx: number, sy: number): Vec2 => ({
    x: o.cx + ax.x * o.hw * sx + ay.x * o.hh * sy,
    y: o.cy + ax.y * o.hw * sx + ay.y * o.hh * sy,
  });
  return [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)];
}

function project(corners: Vec2[], axis: Vec2): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const k of corners) {
    const v = k.x * axis.x + k.y * axis.y;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return [min, max];
}

/** SAT su due rettangoli orientati nel piano. Il semplice contatto non è sovrapposizione. */
export function obbOverlap2D(a: Obb, b: Obb): boolean {
  const ca = obbCorners(a);
  const cb = obbCorners(b);
  const axes: Vec2[] = [
    { x: Math.cos(a.angle), y: Math.sin(a.angle) },
    { x: -Math.sin(a.angle), y: Math.cos(a.angle) },
    { x: Math.cos(b.angle), y: Math.sin(b.angle) },
    { x: -Math.sin(b.angle), y: Math.cos(b.angle) },
  ];
  for (const axis of axes) {
    const [minA, maxA] = project(ca, axis);
    const [minB, maxB] = project(cb, axis);
    if (maxA - minB <= EPS || maxB - minA <= EPS) return false;
  }
  return true;
}

/** Sovrapposizione degli intervalli verticali [z0, z1]. */
export function zOverlap(a: Obb, b: Obb): boolean {
  return Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > EPS;
}

/** Collisione 3D approssimata: SAT nel piano + intervallo verticale. */
export function obbCollides(a: Obb, b: Obb): boolean {
  return zOverlap(a, b) && obbOverlap2D(a, b);
}

// ───────── Poligoni ─────────

export function polygonSignedArea(poly: Vec2[]): number {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    sum += p.x * q.y - q.x * p.y;
  }
  return sum / 2;
}

export function polygonArea(poly: Vec2[]): number {
  return Math.abs(polygonSignedArea(poly));
}

export function polygonCentroid(poly: Vec2[]): Vec2 {
  const a = polygonSignedArea(poly);
  if (Math.abs(a) < EPS) {
    const n = poly.length || 1;
    return {
      x: poly.reduce((s, p) => s + p.x, 0) / n,
      y: poly.reduce((s, p) => s + p.y, 0) / n,
    };
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const f = p.x * q.y - q.x * p.y;
    cx += (p.x + q.x) * f;
    cy += (p.y + q.y) * f;
  }
  return { x: cx / (6 * a), y: cy / (6 * a) };
}

export function distancePointSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Punto dentro il poligono; i punti sul bordo contano come dentro. */
export function pointInPolygon(p: Vec2, poly: Vec2[], tol = 1e-5): boolean {
  for (let i = 0; i < poly.length; i++) {
    if (distancePointSegment(p, poly[i], poly[(i + 1) % poly.length]) <= tol) return true;
  }
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const pi = poly[i];
    const pj = poly[j];
    if (pi.y > p.y !== pj.y > p.y && p.x < ((pj.x - pi.x) * (p.y - pi.y)) / (pj.y - pi.y) + pi.x) {
      inside = !inside;
    }
  }
  return inside;
}

function cross(o: Vec2, a: Vec2, b: Vec2): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/** Incrocio vero tra due segmenti (contatti e sovrapposizioni collineari esclusi). */
export function segmentsProperlyCross(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const eps = 1e-9;
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return ((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps)) && ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps));
}

/** Il footprint (poligono convesso o rettangolo) sta tutto dentro la stanza, anche non convessa. */
export function polygonContains(room: Vec2[], footprint: Vec2[]): boolean {
  if (!footprint.every((p) => pointInPolygon(p, room))) return false;
  for (let i = 0; i < footprint.length; i++) {
    const a = footprint[i];
    const b = footprint[(i + 1) % footprint.length];
    for (let j = 0; j < room.length; j++) {
      if (segmentsProperlyCross(a, b, room[j], room[(j + 1) % room.length])) return false;
    }
  }
  return true;
}

export function bounds(poly: Vec2[]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
}
