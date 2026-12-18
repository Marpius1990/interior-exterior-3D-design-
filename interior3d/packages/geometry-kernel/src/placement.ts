import { bounds, obbCollides, obbCorners, polygonContains } from './geometry';
import type { CatalogItem, Obb, Opening, PlacementContext, PlacementResult, Placed, Pose, Vec2, Wall } from './types';

export interface PlaceOptions {
  ceilingHeight?: number;
}

function rotate(x: number, y: number, angle: number): Vec2 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: x * c - y * s, y: x * s + y * c };
}

/** Porta un oggetto del catalogo (misure reali in cm) nel mondo: corpo OBB + zone di rispetto. */
export function itemToPlaced(item: CatalogItem, pose: Pose, id: string, opts: PlaceOptions = {}): Placed {
  const ceiling = opts.ceilingHeight ?? 2.7;
  const w = item.widthCm / 100;
  const d = item.depthCm / 100;
  const h = item.heightCm / 100;

  let z0 = 0;
  if (item.anchor === 'wall') z0 = (item.mountHeightCm ?? 120) / 100;
  if (item.anchor === 'ceiling') z0 = ceiling - h;
  const z1 = z0 + h;

  const body: Obb = { cx: pose.x, cy: pose.y, hw: w / 2, hh: d / 2, angle: pose.rotation, z0, z1 };
  const clearance: Obb[] = [];
  const zone = (lx: number, ly: number, hw: number, hh: number) => {
    const o = rotate(lx, ly, pose.rotation);
    clearance.push({ cx: pose.x + o.x, cy: pose.y + o.y, hw, hh, angle: pose.rotation, z0, z1 });
  };

  const c = item.clearanceCm ?? {};
  const front = (c.front ?? 0) / 100;
  const back = (c.back ?? 0) / 100;
  const left = (c.left ?? 0) / 100;
  const right = (c.right ?? 0) / 100;
  if (front > 0) zone(0, d / 2 + front / 2, w / 2, front / 2);
  if (back > 0) zone(0, -d / 2 - back / 2, w / 2, back / 2);
  if (left > 0) zone(-w / 2 - left / 2, 0, left / 2, d / 2);
  if (right > 0) zone(w / 2 + right / 2, 0, right / 2, d / 2);

  return { id, body, clearance };
}

/** Area che l'anta di una porta spazza: quadrato di lato = larghezza sul lato di apertura. */
export function doorSwingZone(wall: Wall, opening: Opening): Obb {
  const dx = wall.b.x - wall.a.x;
  const dy = wall.b.y - wall.a.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy * opening.swingSide;
  const ny = ux * opening.swingSide;
  const half = opening.width / 2;
  const t = opening.offset + half;
  const push = wall.thickness / 2 + half;
  return {
    cx: wall.a.x + ux * t + nx * push,
    cy: wall.a.y + uy * t + ny * push,
    hw: half,
    hh: half,
    angle: Math.atan2(dy, dx),
    z0: 0,
    z1: opening.height,
  };
}

/** Verifica una posa: bordi della stanza, collisioni, ante delle porte e zone di rispetto. */
export function checkPlacement(candidate: Placed, ctx: PlacementContext): PlacementResult {
  if (!polygonContains(ctx.room, obbCorners(candidate.body))) {
    return { ok: false, reason: 'OUT_OF_BOUNDS' };
  }
  for (const other of ctx.others) {
    if (other.id === candidate.id) continue;
    if (obbCollides(candidate.body, other.body)) {
      return { ok: false, reason: 'COLLISION', with: other.id };
    }
  }
  for (const swing of ctx.doorSwings) {
    if (obbCollides(candidate.body, swing)) {
      return { ok: false, reason: 'CLEARANCE', with: 'door-swing' };
    }
  }
  for (const other of ctx.others) {
    if (other.id === candidate.id) continue;
    for (const zone of candidate.clearance) {
      if (obbCollides(zone, other.body)) return { ok: false, reason: 'CLEARANCE', with: other.id };
    }
    for (const zone of other.clearance) {
      if (obbCollides(zone, candidate.body)) return { ok: false, reason: 'CLEARANCE', with: other.id };
    }
  }
  return { ok: true };
}

export interface FindPosesOptions {
  /** passo della griglia di ricerca, in metri */
  step?: number;
  rotations?: number[];
  maxResults?: number;
  ceilingHeight?: number;
}

/**
 * Test «ci sta?»: cerca pose valide per un oggetto nella stanza.
 * Campiona una griglia nel box della stanza e per ogni rotazione verifica la posa con checkPlacement.
 * Lista vuota = nessuna posa valida alla risoluzione richiesta.
 */
export function findValidPoses(item: CatalogItem, ctx: PlacementContext, opts: FindPosesOptions = {}): Pose[] {
  const step = opts.step ?? 0.1;
  const rotations = opts.rotations ?? [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
  const max = opts.maxResults ?? 50;
  const { minX, minY, maxX, maxY } = bounds(ctx.room);
  const poses: Pose[] = [];

  for (const rotation of rotations) {
    for (let x = minX; x <= maxX + 1e-9; x += step) {
      for (let y = minY; y <= maxY + 1e-9; y += step) {
        const pose = { x, y, rotation };
        const placed = itemToPlaced(item, pose, '__probe__', { ceilingHeight: opts.ceilingHeight });
        if (checkPlacement(placed, ctx).ok) {
          poses.push(pose);
          if (poses.length >= max) return poses;
        }
      }
    }
  }
  return poses;
}
