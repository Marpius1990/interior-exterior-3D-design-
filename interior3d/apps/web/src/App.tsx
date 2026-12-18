import { formatArea, roomAreaM2 } from '@interior3d/geometry-kernel';
import { demoRoom } from './demo';
import { Scene } from './Scene';
import { catalogById, useStore } from './store';

const REASONS: Record<string, string> = {
  COLLISION: 'collisione con un altro arredo',
  OUT_OF_BOUNDS: 'fuori dalla stanza',
  CLEARANCE: 'ingombro: zona di rispetto o anta porta',
};

export function App() {
  const placements = useStore((s) => s.placements);
  const results = useStore((s) => s.results);
  const selected = useStore((s) => s.selected);
  const rotateSelected = useStore((s) => s.rotateSelected);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <Scene />
      <aside
        style={{
          position: 'absolute',
          top: 16,
          left: 16,
          width: 280,
          padding: 16,
          background: 'rgba(255,255,255,0.92)',
          borderRadius: 12,
          boxShadow: '0 2px 12px rgba(0,0,0,0.12)',
          fontSize: 14,
        }}
      >
        <h1 style={{ margin: '0 0 4px', fontSize: 18 }}>Interior3D</h1>
        <p style={{ margin: '0 0 12px', color: '#555' }}>
          {demoRoom.label}: <strong>{formatArea(roomAreaM2(demoRoom))}</strong>
        </p>

        <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
          {placements.map((p) => {
            const r = results[p.id];
            return (
              <li key={p.id} style={{ fontWeight: selected === p.id ? 600 : 400 }}>
                {catalogById.get(p.itemId)?.name}{' '}
                <span style={{ color: r?.ok ? '#15803d' : '#b91c1c' }}>
                  {r?.ok ? 'ci sta' : r ? REASONS[r.reason] : ''}
                </span>
              </li>
            );
          })}
        </ul>

        <button
          onClick={rotateSelected}
          disabled={!selected}
          style={{ marginTop: 12, padding: '6px 12px', cursor: selected ? 'pointer' : 'default' }}
        >
          Ruota di 90°
        </button>
        <p style={{ margin: '12px 0 0', color: '#777', fontSize: 12 }}>
          Trascina gli arredi sul pavimento. L'area arancione è lo spazio per l'anta della porta.
        </p>
      </aside>
    </div>
  );
}
