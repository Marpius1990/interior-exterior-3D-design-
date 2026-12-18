import {
  checkPlacement,
  doorSwingZone,
  itemToPlaced,
  type PlacementContext,
  type PlacementResult,
} from '@interior3d/geometry-kernel';
import { create } from 'zustand';
import { demoCatalog, demoOpenings, demoRoom, demoWalls, initialPlacements, type Placement } from './demo';

const catalogById = new Map(demoCatalog.map((c) => [c.id, c]));

export const doorSwings = demoOpenings
  .filter((o) => o.kind === 'door')
  .map((o) => doorSwingZone(demoWalls.find((w) => w.id === o.wallId)!, o));

function toPlaced(p: Placement) {
  return itemToPlaced(catalogById.get(p.itemId)!, p.pose, p.id);
}

/** Valida ogni arredo contro tutti gli altri, le ante delle porte e i bordi della stanza. */
function validateAll(placements: Placement[]): Record<string, PlacementResult> {
  const placed = placements.map(toPlaced);
  const ctx: PlacementContext = { room: demoRoom.polygon, others: placed, doorSwings };
  return Object.fromEntries(placed.map((p) => [p.id, checkPlacement(p, ctx)]));
}

interface State {
  placements: Placement[];
  results: Record<string, PlacementResult>;
  dragging: string | null;
  selected: string | null;
  startDrag: (id: string) => void;
  endDrag: () => void;
  moveTo: (id: string, x: number, y: number) => void;
  rotateSelected: () => void;
}

const snap = (v: number) => Math.round(v / 0.05) * 0.05;

export const useStore = create<State>((set, get) => ({
  placements: initialPlacements,
  results: validateAll(initialPlacements),
  dragging: null,
  selected: null,
  startDrag: (id) => set({ dragging: id, selected: id }),
  endDrag: () => set({ dragging: null }),
  moveTo: (id, x, y) => {
    const placements = get().placements.map((p) =>
      p.id === id ? { ...p, pose: { ...p.pose, x: snap(x), y: snap(y) } } : p,
    );
    set({ placements, results: validateAll(placements) });
  },
  rotateSelected: () => {
    const { selected } = get();
    if (!selected) return;
    const placements = get().placements.map((p) =>
      p.id === selected ? { ...p, pose: { ...p.pose, rotation: p.pose.rotation + Math.PI / 2 } } : p,
    );
    set({ placements, results: validateAll(placements) });
  },
}));

export { catalogById };
