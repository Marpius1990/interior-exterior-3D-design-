import { polygonArea, polygonCentroid } from './geometry';
import type { Room, Vec2 } from './types';

/** Superficie in m² del poligono della stanza. */
export function roomAreaM2(room: Room | Vec2[]): number {
  return polygonArea(Array.isArray(room) ? room : room.polygon);
}

/** Punto dove ancorare l'etichetta della stanza. */
export function roomLabelAnchor(room: Room): Vec2 {
  return polygonCentroid(room.polygon);
}

/** Arrotonda a due decimali per la visualizzazione («20,00 m²»). */
export function formatArea(m2: number): string {
  return `${m2.toFixed(2).replace('.', ',')} m²`;
}
