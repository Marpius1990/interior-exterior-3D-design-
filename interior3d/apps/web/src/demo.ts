import type { CatalogItem, Opening, Pose, Room, Wall } from '@interior3d/geometry-kernel';

/** Progetto di esempio: un soggiorno 5 x 4 m con una porta sul muro sud. */
export const demoRoom: Room = {
  id: 'room-1',
  label: 'Soggiorno',
  polygon: [
    { x: 0, y: 0 },
    { x: 5, y: 0 },
    { x: 5, y: 4 },
    { x: 0, y: 4 },
  ],
};

const T = 0.2;
export const demoWalls: Wall[] = [
  { id: 'w1', a: { x: 0 - T / 2, y: 0 - T / 2 }, b: { x: 5 + T / 2, y: 0 - T / 2 }, thickness: T, height: 2.7 },
  { id: 'w2', a: { x: 5 + T / 2, y: 0 - T / 2 }, b: { x: 5 + T / 2, y: 4 + T / 2 }, thickness: T, height: 2.7 },
  { id: 'w3', a: { x: 5 + T / 2, y: 4 + T / 2 }, b: { x: 0 - T / 2, y: 4 + T / 2 }, thickness: T, height: 2.7 },
  { id: 'w4', a: { x: 0 - T / 2, y: 4 + T / 2 }, b: { x: 0 - T / 2, y: 0 - T / 2 }, thickness: T, height: 2.7 },
];

export const demoOpenings: Opening[] = [
  { id: 'd1', wallId: 'w1', kind: 'door', offset: 1.1, width: 0.9, height: 2.1, sill: 0, swingSide: 1 },
];

export const demoCatalog: CatalogItem[] = [
  {
    id: 'sofa-3',
    brand: 'Demo Brand',
    name: 'Divano 3 posti',
    widthCm: 210,
    depthCm: 95,
    heightCm: 85,
    anchor: 'floor',
    clearanceCm: { front: 60 },
  },
  {
    id: 'table-4',
    brand: 'Demo Brand',
    name: 'Tavolo 160x90',
    widthCm: 160,
    depthCm: 90,
    heightCm: 75,
    anchor: 'floor',
    clearanceCm: { front: 40, back: 40, left: 40, right: 40 },
  },
  {
    id: 'bookcase',
    brand: 'Demo Brand',
    name: 'Libreria',
    widthCm: 90,
    depthCm: 35,
    heightCm: 200,
    anchor: 'floor',
    clearanceCm: { front: 60 },
  },
];

export interface Placement {
  id: string;
  itemId: string;
  pose: Pose;
  color: string;
}

export const initialPlacements: Placement[] = [
  { id: 'p1', itemId: 'sofa-3', pose: { x: 3.6, y: 3.3, rotation: Math.PI }, color: '#6d8fb3' },
  { id: 'p2', itemId: 'table-4', pose: { x: 2.2, y: 1.5, rotation: 0 }, color: '#b58b5a' },
  { id: 'p3', itemId: 'bookcase', pose: { x: 4.6, y: 1.2, rotation: Math.PI / 2 }, color: '#8a8f6a' },
];
