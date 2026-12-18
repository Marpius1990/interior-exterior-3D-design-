import { OrbitControls } from '@react-three/drei';
import { Canvas, type ThreeEvent } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { demoRoom, demoWalls } from './demo';
import { catalogById, doorSwings, useStore } from './store';

/** Mappatura kernel -> three: (x, y) del piano diventa (x, 0, z = y); y di three è la quota. */

function Floor() {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape(demoRoom.polygon.map((p) => new THREE.Vector2(p.x, p.y)));
    const g = new THREE.ShapeGeometry(shape);
    g.rotateX(Math.PI / 2); // (x, y, 0) -> (x, 0, y)
    return g;
  }, []);
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial color="#e9e4da" side={THREE.DoubleSide} />
    </mesh>
  );
}

function Walls() {
  return (
    <>
      {demoWalls.map((w) => {
        const dx = w.b.x - w.a.x;
        const dy = w.b.y - w.a.y;
        const len = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);
        return (
          <mesh
            key={w.id}
            position={[(w.a.x + w.b.x) / 2, w.height / 2, (w.a.y + w.b.y) / 2]}
            rotation={[0, -angle, 0]}
            castShadow
          >
            <boxGeometry args={[len + w.thickness, w.height, w.thickness]} />
            <meshStandardMaterial color="#fafafa" transparent opacity={0.55} />
          </mesh>
        );
      })}
    </>
  );
}

function DoorSwings() {
  return (
    <>
      {doorSwings.map((z, i) => (
        <mesh key={i} position={[z.cx, 0.01, z.cy]} rotation={[-Math.PI / 2, 0, -z.angle]}>
          <planeGeometry args={[z.hw * 2, z.hh * 2]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.35} />
        </mesh>
      ))}
    </>
  );
}

function Furniture() {
  const placements = useStore((s) => s.placements);
  const results = useStore((s) => s.results);
  const selected = useStore((s) => s.selected);
  const startDrag = useStore((s) => s.startDrag);

  return (
    <>
      {placements.map((p) => {
        const item = catalogById.get(p.itemId)!;
        const w = item.widthCm / 100;
        const d = item.depthCm / 100;
        const h = item.heightCm / 100;
        const ok = results[p.id]?.ok;
        return (
          <mesh
            key={p.id}
            position={[p.pose.x, h / 2, p.pose.y]}
            rotation={[0, -p.pose.rotation, 0]}
            castShadow
            onPointerDown={(e: ThreeEvent<PointerEvent>) => {
              e.stopPropagation();
              startDrag(p.id);
            }}
          >
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial
              color={ok ? p.color : '#dc2626'}
              emissive={selected === p.id ? '#222222' : '#000000'}
            />
          </mesh>
        );
      })}
    </>
  );
}

/** Piano invisibile che raccoglie i movimenti del puntatore durante il trascinamento. */
function DragPlane() {
  const dragging = useStore((s) => s.dragging);
  const moveTo = useStore((s) => s.moveTo);
  const endDrag = useStore((s) => s.endDrag);
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[2.5, 0.001, 2]}
      visible={false}
      onPointerMove={(e) => {
        if (dragging) moveTo(dragging, e.point.x, e.point.z);
      }}
      onPointerUp={endDrag}
    >
      <planeGeometry args={[40, 40]} />
    </mesh>
  );
}

export function Scene() {
  const dragging = useStore((s) => s.dragging);
  const endDrag = useStore((s) => s.endDrag);
  return (
    <Canvas shadows camera={{ position: [2.5, 7, 8], fov: 45 }} onPointerUp={endDrag}>
      <ambientLight intensity={0.7} />
      <directionalLight position={[5, 10, 4]} intensity={1.1} castShadow />
      <Floor />
      <Walls />
      <DoorSwings />
      <Furniture />
      <DragPlane />
      <gridHelper args={[20, 40, '#bbbbbb', '#dddddd']} position={[2.5, -0.001, 2]} />
      <OrbitControls target={[2.5, 0, 2]} enabled={!dragging} maxPolarAngle={Math.PI / 2.05} />
    </Canvas>
  );
}
