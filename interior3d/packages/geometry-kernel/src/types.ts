/** Tutte le lunghezze del kernel sono in metri; gli angoli in radianti. */

export interface Vec2 {
  x: number;
  y: number;
}

/** Parallelepipedo orientato: rettangolo nel piano (cx, cy) con semi-lati hw/hh, esteso in verticale da z0 a z1. */
export interface Obb {
  cx: number;
  cy: number;
  hw: number;
  hh: number;
  angle: number;
  z0: number;
  z1: number;
}

export interface Wall {
  id: string;
  a: Vec2;
  b: Vec2;
  thickness: number;
  height: number;
}

export interface Opening {
  id: string;
  wallId: string;
  kind: 'door' | 'window';
  /** distanza dall'inizio del muro (a -> b) al bordo dell'apertura */
  offset: number;
  width: number;
  height: number;
  sill: number;
  /** +1 = l'anta si apre a sinistra della direzione a -> b, -1 = a destra */
  swingSide: 1 | -1;
}

export interface Room {
  id: string;
  label: string;
  /** Contorno della faccia interna dei muri, senso antiorario. */
  polygon: Vec2[];
}

export type Anchor = 'floor' | 'wall' | 'ceiling';

export interface ClearanceCm {
  front: number;
  back: number;
  left: number;
  right: number;
}

/** Sistema locale dell'oggetto: x = larghezza, y = profondità; "front" è il lato +y. */
export interface CatalogItem {
  id: string;
  brand: string;
  name: string;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  anchor: Anchor;
  clearanceCm?: Partial<ClearanceCm>;
  /** Altezza da terra del bordo inferiore per gli oggetti a parete. */
  mountHeightCm?: number;
}

export interface Pose {
  x: number;
  y: number;
  rotation: number;
}

/** Oggetto già calato nel mondo: corpo + zone di rispetto. */
export interface Placed {
  id: string;
  body: Obb;
  clearance: Obb[];
}

export type PlacementResult =
  | { ok: true }
  | { ok: false; reason: 'COLLISION' | 'OUT_OF_BOUNDS' | 'CLEARANCE'; with?: string };

export interface PlacementContext {
  room: Vec2[];
  others: Placed[];
  /** Aree da tenere libere per l'apertura delle ante. */
  doorSwings: Obb[];
}
