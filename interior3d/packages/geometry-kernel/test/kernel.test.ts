import { describe, expect, it } from 'vitest';
import {
  checkPlacement,
  doorSwingZone,
  findValidPoses,
  formatArea,
  itemToPlaced,
  obbOverlap2D,
  polygonCentroid,
  roomAreaM2,
  type CatalogItem,
  type Obb,
  type Opening,
  type PlacementContext,
  type Vec2,
  type Wall,
} from '../src';

const room: Vec2[] = [
  { x: 0, y: 0 },
  { x: 5, y: 0 },
  { x: 5, y: 4 },
  { x: 0, y: 4 },
];

const sofa: CatalogItem = {
  id: 'sofa',
  brand: 'Demo',
  name: 'Divano',
  widthCm: 200,
  depthCm: 90,
  heightCm: 85,
  anchor: 'floor',
};

const painting: CatalogItem = {
  id: 'painting',
  brand: 'Demo',
  name: 'Quadro',
  widthCm: 100,
  depthCm: 4,
  heightCm: 60,
  anchor: 'wall',
  mountHeightCm: 150,
};

const wall: Wall = { id: 'w1', a: { x: 0, y: 0 }, b: { x: 5, y: 0 }, thickness: 0.2, height: 2.7 };
const door: Opening = {
  id: 'd1',
  wallId: 'w1',
  kind: 'door',
  offset: 1,
  width: 0.9,
  height: 2.1,
  sill: 0,
  swingSide: 1,
};

const ctx = (others: PlacementContext['others'] = [], withDoor = true): PlacementContext => ({
  room,
  others,
  doorSwings: withDoor ? [doorSwingZone(wall, door)] : [],
});

describe('aree e stanze', () => {
  it('calcola i mq di un rettangolo 5x4', () => {
    expect(roomAreaM2(room)).toBeCloseTo(20, 6);
    expect(formatArea(20)).toBe('20,00 m²');
  });

  it('calcola i mq di una stanza a L', () => {
    const l: Vec2[] = [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 2 },
      { x: 2, y: 2 },
      { x: 2, y: 4 },
      { x: 0, y: 4 },
    ];
    expect(roomAreaM2(l)).toBeCloseTo(12, 6);
  });

  it('trova il centroide', () => {
    const c = polygonCentroid(room);
    expect(c.x).toBeCloseTo(2.5, 6);
    expect(c.y).toBeCloseTo(2, 6);
  });
});

describe('SAT su OBB', () => {
  const a: Obb = { cx: 0, cy: 0, hw: 1, hh: 0.5, angle: 0, z0: 0, z1: 1 };

  it('rileva la sovrapposizione', () => {
    expect(obbOverlap2D(a, { ...a, cx: 1.5 })).toBe(true);
  });

  it('il semplice contatto non è collisione', () => {
    expect(obbOverlap2D(a, { ...a, cx: 2 })).toBe(false);
  });

  it('gestisce le rotazioni', () => {
    const rotated = { ...a, cx: 1.2, cy: 0.8, angle: Math.PI / 4 };
    expect(obbOverlap2D(a, rotated)).toBe(true);
    expect(obbOverlap2D(a, { ...rotated, cx: 3 })).toBe(false);
  });
});

describe('checkPlacement', () => {
  it('accetta un divano libero', () => {
    const p = itemToPlaced(sofa, { x: 3.5, y: 2, rotation: 0 }, 'sofa1');
    expect(checkPlacement(p, ctx())).toEqual({ ok: true });
  });

  it('rifiuta un divano che esce dalla stanza', () => {
    const p = itemToPlaced(sofa, { x: 0.9, y: 2, rotation: 0 }, 'sofa1');
    expect(checkPlacement(p, ctx())).toMatchObject({ ok: false, reason: 'OUT_OF_BOUNDS' });
  });

  it('rifiuta la collisione con un altro arredo', () => {
    const other = itemToPlaced(sofa, { x: 3.5, y: 2, rotation: 0 }, 'sofa2');
    const p = itemToPlaced(sofa, { x: 3.5, y: 2.5, rotation: 0 }, 'sofa1');
    expect(checkPlacement(p, ctx([other]))).toMatchObject({ ok: false, reason: 'COLLISION', with: 'sofa2' });
  });

  it('rifiuta un arredo che blocca l\'anta della porta', () => {
    const p = itemToPlaced(sofa, { x: 1.45, y: 0.6, rotation: 0 }, 'sofa1');
    expect(checkPlacement(p, ctx())).toMatchObject({ ok: false, reason: 'CLEARANCE' });
    expect(checkPlacement(p, ctx([], false))).toEqual({ ok: true });
  });

  it('un quadro in alto non collide con un divano sotto (intervallo verticale)', () => {
    const s = itemToPlaced(sofa, { x: 2.5, y: 0.6, rotation: 0 }, 'sofa1');
    const q = itemToPlaced(painting, { x: 2.5, y: 0.1, rotation: 0 }, 'painting1');
    expect(checkPlacement(q, ctx([s], false))).toEqual({ ok: true });
  });

  it('rispetta la zona di rispetto davanti all\'oggetto', () => {
    const tv: CatalogItem = { ...sofa, id: 'tv', clearanceCm: { front: 100 } };
    const a = itemToPlaced(tv, { x: 3.5, y: 1, rotation: 0 }, 'tv1');
    const b = itemToPlaced(sofa, { x: 3.5, y: 2, rotation: 0 }, 'sofa1');
    expect(checkPlacement(b, ctx([a], false))).toMatchObject({ ok: false, reason: 'CLEARANCE', with: 'tv1' });
  });
});

describe('findValidPoses (ci sta?)', () => {
  it('trova pose valide per un divano 200x90 in una stanza 5x4', () => {
    const poses = findValidPoses(sofa, ctx([], false), { step: 0.25, maxResults: 5 });
    expect(poses.length).toBeGreaterThan(0);
  });

  it('non trova pose per un oggetto 6x6 m', () => {
    const huge: CatalogItem = { ...sofa, id: 'huge', widthCm: 600, depthCm: 600 };
    expect(findValidPoses(huge, ctx([], false), { step: 0.5 })).toEqual([]);
  });
});
