import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { getRoomStatus } from './buildingUtils';

export function CameraReset({ viewMode }) {
  const { camera } = useThree();

  useEffect(() => {
    if (viewMode === 'room3d') {
      camera.position.set(0, 14, 15);
    } else if (viewMode === 'building3d') {
      camera.position.set(11, 10, 12);
    } else {
      camera.position.set(20, 20, 20);
    }
    camera.lookAt(0, 0, 0);
  }, [viewMode, camera]);

  return null;
}

export function DetailedBuilding({
  position,
  size,
  isSelected,
  onClick,
  onDoubleClick,
  baseColor = '#94a3b8',
  floorsCount = 2,
  occupancy = 0,
  entranceSign = 1,
}) {
  const [w, h, d] = size;
  const glassColor = isSelected ? '#60a5fa' : '#7ca5a5';
  const mainColor = isSelected ? '#2563eb' : baseColor;
  const floorHeight = h / Math.max(1, floorsCount);
  const entranceZ = entranceSign * (d / 2 + 0.4);
  const windowGlow = Math.min(0.18, Math.max(0.015, occupancy / 180));

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (onDoubleClick) onDoubleClick();
      }}
    >
      <mesh castShadow receiveShadow position={[0, h / 2, 0]}>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={mainColor} roughness={0.4} metalness={0.2} />
      </mesh>
      <mesh position={[0, h + 0.1, 0]} castShadow>
        <boxGeometry args={[w + 0.2, 0.2, d + 0.2]} />
        <meshStandardMaterial color="#334155" roughness={0.3} />
      </mesh>
      <mesh position={[0, h + 0.22, 0]}>
        <boxGeometry args={[w + 0.42, 0.12, d + 0.42]} />
        <meshStandardMaterial color="#64736f" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.1, 0]}>
        <boxGeometry args={[w + 0.3, 0.2, d + 0.3]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.8} />
      </mesh>
      {Array.from({ length: Math.max(1, floorsCount) }).map((_, index) => {
        const floorY = floorHeight * (index + 0.5);
        return (
          <group key={index} position={[0, floorY, 0]}>
            <mesh position={[0, 0, d / 2 + 0.02]}>
              <planeGeometry args={[w * 0.84, floorHeight * 0.52]} />
              <meshStandardMaterial
                color={glassColor}
                roughness={0.1}
                metalness={0.8}
                transparent
                opacity={0.78}
                emissive="#d4b77a"
                emissiveIntensity={windowGlow}
              />
            </mesh>
            <mesh position={[0, 0, -d / 2 - 0.02]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[w * 0.84, floorHeight * 0.52]} />
              <meshStandardMaterial
                color={glassColor}
                roughness={0.1}
                metalness={0.8}
                transparent
                opacity={0.78}
                emissive="#d4b77a"
                emissiveIntensity={windowGlow}
              />
            </mesh>
            <mesh position={[0, -floorHeight / 2, 0]}>
              <boxGeometry args={[w + 0.12, 0.08, d + 0.12]} />
              <meshStandardMaterial color="#d1d5cd" roughness={0.62} />
            </mesh>
            {Array.from({ length: 4 }).map((__, mullionIndex) => {
              const x = ((mullionIndex - 1.5) * w * 0.84) / 4;
              return (
                <group key={mullionIndex}>
                  <mesh position={[x, 0, d / 2 + 0.04]}>
                    <boxGeometry args={[0.035, floorHeight * 0.52, 0.035]} />
                    <meshStandardMaterial color="#64736f" metalness={0.45} />
                  </mesh>
                  <mesh position={[x, 0, -d / 2 - 0.04]}>
                    <boxGeometry args={[0.035, floorHeight * 0.52, 0.035]} />
                    <meshStandardMaterial color="#64736f" metalness={0.45} />
                  </mesh>
                </group>
              );
            })}
          </group>
        );
      })}
      <mesh position={[0, 0.4, entranceZ]} castShadow>
        <boxGeometry args={[w * 0.3, 0.1, 0.8]} />
        <meshStandardMaterial color="#a8a99d" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.24, entranceSign * (d / 2 + 0.06)]}>
        <boxGeometry args={[w * 0.3, 0.42, 0.08]} />
        <meshStandardMaterial color="#52615d" roughness={0.5} />
      </mesh>
      {[[-w * 0.22, 0.09], [w * 0.22, 0.09]].map(([x, z]) => (
        <mesh key={x} position={[x, h + 0.42, z]}>
          <boxGeometry args={[0.38, 0.34, 0.32]} />
          <meshStandardMaterial color="#727a73" roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, h + 0.31, -d * 0.16]} rotation={[-0.12, 0.12, 0]}>
        <boxGeometry args={[w * 0.28, 0.07, d * 0.38]} />
        <meshStandardMaterial color="#58665e" roughness={0.42} metalness={0.3} />
      </mesh>
      <mesh position={[0, 1.35, entranceSign * (d / 2 + 0.42)]} castShadow>
        <boxGeometry args={[w * 0.36, 0.12, 0.92]} />
        <meshStandardMaterial color="#87938a" roughness={0.65} />
      </mesh>
    </group>
  );
}

export function ExplodedBuildingFloors({
  floors,
  rooms,
  selectedFloorId,
  onSelectFloor,
  onInspectFloor3D,
}) {
  return (
    <group position={[0, 0.4, 0]}>
      {floors.map((floor, idx) => {
        const floorRooms = rooms.filter((r) => r.floor_id === floor.id);
        const occupiedCount = floorRooms.reduce(
          (sum, r) => sum + Number(r.latestReading?.occupancy || 0),
          0
        );
        const hasAlert = floorRooms.some(
          (r) => Number(r.latestReading?.co2_level || r.latestReading?.co2 || 0) > 1200
        );
        const isSelected = floor.id === selectedFloorId;
        const yPos = idx * 2.2;

        return (
          <group
            key={floor.id}
            position={[0, yPos, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectFloor(floor);
            }}
          >
            <mesh castShadow receiveShadow>
              <boxGeometry args={[9, 0.25, 6]} />
              <meshStandardMaterial
                color={isSelected ? '#2563eb' : hasAlert ? '#ef4444' : '#cbd5e1'}
                roughness={0.4}
              />
            </mesh>
            <mesh position={[0, 0.65, 0]}>
              <boxGeometry args={[8.8, 1.0, 5.8]} />
              <meshStandardMaterial
                color={isSelected ? '#60a5fa' : '#94a3b8'}
                transparent
                opacity={0.22}
                roughness={0.2}
              />
            </mesh>
            {floorRooms.slice(0, 8).map((room, rIdx) => {
              const row = rIdx < 4 ? -1.6 : 1.6;
              const col = ((rIdx % 4) - 1.5) * 2.0;
              const status = getRoomStatus(room);
              return (
                <mesh key={room.id} position={[col, 0.35, row]}>
                  <boxGeometry args={[1.6, 0.45, 1.8]} />
                  <meshStandardMaterial
                    color={status.hex}
                    transparent
                    opacity={0.75}
                  />
                </mesh>
              );
            })}
            <Html
              position={[5.4, 0.5, 0]}
              center
              distanceFactor={18}
              zIndexRange={[10, 0]}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onInspectFloor3D(floor);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shadow-lg border whitespace-nowrap cursor-pointer transition flex items-center gap-2 ${
                  isSelected
                    ? 'bg-blue-600 text-white border-blue-400 scale-105'
                    : 'bg-white/95 text-slate-800 border-slate-200 hover:bg-blue-50'
                }`}
              >
                {hasAlert && (
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                )}
                <span>{floor.name || `Floor ${floor.floor_number}`}</span>
                <span className="opacity-75 text-[10px]">
                  ({occupiedCount} ppl) → 3D Rooms
                </span>
              </button>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

export function Classroom3DScene({
  rooms,
  selectedRoomId,
  onSelectRoom,
  layers,
}) {
  const cols = 4;
  const spacingX = 4.2;
  const spacingZ = 4.8;

  return (
    <group position={[0, 0.1, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[20, 16]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <planeGeometry args={[18, 2.0]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.5} />
      </mesh>
      {rooms.map((room, index) => {
        const rowIndex = Math.floor(index / cols);
        const colIndex = index % cols;
        const x = (colIndex - (cols - 1) / 2) * spacingX;
        const z = rowIndex === 0 ? -3.6 : rowIndex === 1 ? 3.6 : 3.6 + (rowIndex - 1) * spacingZ;
        const reading = room.latestReading || {};
        const occupancy = Number(reading.occupancy || 0);
        const power = Number(reading.power_kw || reading.energy_kw || 0);
        const co2 = Number(reading.co2_level || reading.co2 || 0);
        const status = getRoomStatus(room);
        const isSelected = room.id === selectedRoomId;
        const roomNo = room.room_number || room.room_no || room.name;

        let tileColor = status.hex;
        if (layers.energyNetwork) {
          tileColor = power > 3.5 ? '#f59e0b' : power > 0.5 ? '#10b981' : '#94a3b8';
        } else if (layers.environmental) {
          tileColor = co2 > 1200 ? '#ef4444' : co2 > 900 ? '#f59e0b' : '#0ea5e9';
        }
        const visibleOccupants = Math.min(12, Math.max(0, Math.ceil(occupancy / 3)));

        return (
          <group
            key={room.id}
            position={[x, 0, z]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectRoom(room.id);
            }}
          >
            <mesh position={[0, 0.05, 0]} receiveShadow>
              <boxGeometry args={[3.6, 0.1, 3.8]} />
              <meshStandardMaterial
                color={tileColor}
                roughness={0.35}
                transparent
                opacity={isSelected ? 0.95 : 0.65}
              />
            </mesh>
            {isSelected && (
              <mesh position={[0, 0.08, 0]}>
                <boxGeometry args={[3.8, 0.14, 4.0]} />
                <meshStandardMaterial color="#2563eb" wireframe />
              </mesh>
            )}
            <mesh position={[0, 0.7, -1.85]} castShadow>
              <boxGeometry args={[3.6, 1.3, 0.1]} />
              <meshStandardMaterial color="#f8fafc" transparent opacity={0.85} />
            </mesh>
            <mesh position={[-1.75, 0.7, 0]} castShadow>
              <boxGeometry args={[0.1, 1.3, 3.8]} />
              <meshStandardMaterial color="#f1f5f9" transparent opacity={0.75} />
            </mesh>
            <mesh position={[1.75, 0.7, 0]} castShadow>
              <boxGeometry args={[0.1, 1.3, 3.8]} />
              <meshStandardMaterial color="#f1f5f9" transparent opacity={0.75} />
            </mesh>
            <mesh position={[0, 0.75, -1.78]}>
              <boxGeometry args={[1.8, 0.65, 0.05]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            {Array.from({ length: 6 }).map((_, dIdx) => {
              const dRow = Math.floor(dIdx / 2);
              const dCol = dIdx % 2 === 0 ? -0.75 : 0.75;
              const dz = -0.6 + dRow * 0.95;
              const hasStudent = dIdx * 2 < visibleOccupants;
              return (
                <group key={dIdx} position={[dCol, 0.25, dz]}>
                  <mesh castShadow>
                    <boxGeometry args={[1.0, 0.25, 0.45]} />
                    <meshStandardMaterial color="#cbd5e1" />
                  </mesh>
                  {layers.occupancy && hasStudent && (
                    <mesh position={[0, 0.32, 0.15]} castShadow>
                      <sphereGeometry args={[0.16, 12, 12]} />
                      <meshStandardMaterial color="#2563eb" />
                    </mesh>
                  )}
                </group>
              );
            })}
            <Html
              position={[0, 1.65, 0]}
              center
              distanceFactor={16}
              zIndexRange={[10, 0]}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectRoom(room.id);
                }}
                className={`px-2.5 py-1 rounded-xl text-[10px] font-bold shadow-md border whitespace-nowrap cursor-pointer transition ${
                  isSelected
                    ? 'bg-blue-600 text-white border-blue-400 scale-110'
                    : 'bg-white/95 text-slate-800 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div>{roomNo}</div>
                <div className={`text-[9px] font-medium ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                  {occupancy} ppl · {power.toFixed(1)} kW
                </div>
              </button>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

export function FloatingTag({ position, name, stats, isSelected, onClick, isAlert = false, disabled = false }) {
  return (
    <Html
      position={position}
      center
      distanceFactor={24}
      occlude={false}
      zIndexRange={[10, 0]}
      style={{ pointerEvents: 'auto' }}
    >
      <button
        onClick={(event) => {
          event.stopPropagation();
          if (!disabled) onClick();
        }}
        type="button"
        disabled={disabled}
        className={`px-3.5 py-2 rounded-2xl text-xs font-semibold shadow-2xl transition-all border whitespace-nowrap select-none flex items-center gap-2.5 ${
          disabled ? 'cursor-default' : 'cursor-pointer'
        } ${
          isSelected
            ? 'bg-blue-600 text-white border-blue-400 ring-4 ring-blue-500/20 scale-105'
            : 'bg-white/95 backdrop-blur-md text-slate-800 border-slate-200 hover:bg-slate-50'
        }`}
      >
        {isAlert && (
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shrink-0" />
        )}
        <div className="text-left">
          <div className="font-bold text-xs leading-tight">{name}</div>
          <div
            className={`text-[10px] font-medium mt-0.5 ${
              isSelected ? 'text-blue-100' : 'text-slate-500'
            }`}
          >
            {stats}
          </div>
        </div>
      </button>
    </Html>
  );
}

const setInstancedTransforms = (mesh, items) => {
  if (!mesh) return;
  const transform = new THREE.Object3D();
  items.forEach(({ position, scale = [1, 1, 1], rotation = 0 }, index) => {
    transform.position.set(...position);
    transform.scale.set(...scale);
    transform.rotation.set(0, rotation, 0);
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
};

function CampusProps({ layout }) {
  const treeTrunks = useRef();
  const treeCanopies = useRef();
  const treeTops = useRef();
  const bushes = useRef();
  const benchSeats = useRef();
  const benchBacks = useRef();
  const benchLegs = useRef();
  const lampPosts = useRef();
  const lampHeads = useRef();
  const parkingLines = useRef();

  const props = useMemo(() => {
    const trees = [];
    for (let offset = -20; offset <= 20; offset += 10) {
      trees.push([-26, offset], [26, offset], [offset, -26], [offset, 26]);
    }

    const gardens = [-1, 1].flatMap((xDirection) =>
      [-1, 1].map((zDirection) => [
        layout.centerX + xDirection * 2.65,
        layout.centerZ + zDirection * 2.65,
      ])
    );
    const bushPositions = gardens.flatMap(([x, z]) => [
      [x - 0.28, z],
      [x + 0.28, z - 0.18],
      [x + 0.08, z + 0.28],
    ]);
    const benches = [-1, 1].flatMap((xDirection) =>
      [-1, 1].map((zDirection) => ({
        x: layout.centerX + xDirection * 2.35,
        z: layout.centerZ + zDirection * 1.45,
        rotation: xDirection === zDirection ? 0 : Math.PI,
      }))
    );
    const lamps = [
      [layout.centerX - 3.8, layout.centerZ - 3.8],
      [layout.centerX + 3.8, layout.centerZ - 3.8],
      [layout.centerX - 3.8, layout.centerZ + 3.8],
      [layout.centerX + 3.8, layout.centerZ + 3.8],
      [-22, -18],
      [22, -18],
      [-22, 18],
      [22, 18],
    ].filter(([x, z]) =>
      layout.buildings.every(
        (building) =>
          Math.abs(x - building.x) > building.width / 2 + 1.5 ||
          Math.abs(z - building.z) > building.depth / 2 + 1.5
      )
    );

    return {
      trunks: trees.map(([x, z]) => ({
        position: [x, 0.7, z],
        scale: [0.28, 1.4, 0.28],
      })),
      canopies: trees.map(([x, z]) => ({
        position: [x, 1.65, z],
        scale: [0.92, 0.9, 0.92],
      })),
      treeTops: trees.map(([x, z]) => ({
        position: [x, 2.35, z],
        scale: [0.68, 0.72, 0.68],
      })),
      bushes: bushPositions.map(([x, z]) => ({
        position: [x, 0.18, z],
        scale: [0.5, 0.42, 0.5],
      })),
      benchSeats: benches.map(({ x, z, rotation }) => ({
        position: [x, 0.32, z],
        scale: [1.35, 0.12, 0.42],
        rotation,
      })),
      benchBacks: benches.map(({ x, z, rotation }) => ({
        position: [x, 0.72, z - 0.18],
        scale: [1.35, 0.62, 0.1],
        rotation,
      })),
      benchLegs: benches.flatMap(({ x, z }) => [
        { position: [x - 0.48, 0.15, z], scale: [0.1, 0.3, 0.1] },
        { position: [x + 0.48, 0.15, z], scale: [0.1, 0.3, 0.1] },
      ]),
      lampPosts: lamps.map(([x, z]) => ({
        position: [x, 1.65, z],
        scale: [0.09, 3.3, 0.09],
      })),
      lampHeads: lamps.map(([x, z]) => ({
        position: [x, 3.35, z],
        scale: [0.28, 0.18, 0.28],
      })),
      parkingLines: Array.from({ length: 7 }, (_, index) => ({
        position: [-21 + index * 1.7, -0.01, 30],
        scale: [0.035, 0.01, 4.4],
      })),
    };
  }, [layout]);

  useEffect(() => {
    setInstancedTransforms(treeTrunks.current, props.trunks);
    setInstancedTransforms(treeCanopies.current, props.canopies);
    setInstancedTransforms(treeTops.current, props.treeTops);
    setInstancedTransforms(bushes.current, props.bushes);
    setInstancedTransforms(benchSeats.current, props.benchSeats);
    setInstancedTransforms(benchBacks.current, props.benchBacks);
    setInstancedTransforms(benchLegs.current, props.benchLegs);
    setInstancedTransforms(lampPosts.current, props.lampPosts);
    setInstancedTransforms(lampHeads.current, props.lampHeads);
    setInstancedTransforms(parkingLines.current, props.parkingLines);
  }, [props]);

  return (
    <>
      <instancedMesh
        ref={treeTrunks}
        args={[undefined, undefined, props.trunks.length]}
        castShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#78634b" roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        ref={treeCanopies}
        args={[undefined, undefined, props.canopies.length]}
        castShadow
      >
        <coneGeometry args={[0.86, 1, 6]} />
        <meshStandardMaterial color="#687e62" roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        ref={treeTops}
        args={[undefined, undefined, props.treeTops.length]}
        castShadow
      >
        <coneGeometry args={[0.78, 1, 6]} />
        <meshStandardMaterial color="#778d6c" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={bushes} args={[undefined, undefined, props.bushes.length]} castShadow>
        <icosahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial color="#718569" roughness={0.95} />
      </instancedMesh>
      <instancedMesh
        ref={benchSeats}
        args={[undefined, undefined, props.benchSeats.length]}
        castShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#806d55" roughness={0.82} />
      </instancedMesh>
      <instancedMesh
        ref={benchBacks}
        args={[undefined, undefined, props.benchBacks.length]}
        castShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#806d55" roughness={0.82} />
      </instancedMesh>
      <instancedMesh
        ref={benchLegs}
        args={[undefined, undefined, props.benchLegs.length]}
        castShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#505d59" metalness={0.25} roughness={0.7} />
      </instancedMesh>
      <instancedMesh
        ref={lampPosts}
        args={[undefined, undefined, props.lampPosts.length]}
        castShadow
      >
        <cylinderGeometry args={[0.06, 0.1, 1, 6]} />
        <meshStandardMaterial color="#59635f" metalness={0.5} roughness={0.55} />
      </instancedMesh>
      <instancedMesh ref={lampHeads} args={[undefined, undefined, props.lampHeads.length]}>
        <sphereGeometry args={[0.5, 6, 4]} />
        <meshStandardMaterial
          color="#d4cda9"
          emissive="#c4b987"
          emissiveIntensity={0.16}
        />
      </instancedMesh>
      <instancedMesh
        ref={parkingLines}
        args={[undefined, undefined, props.parkingLines.length]}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#e4e0cf" roughness={0.9} />
      </instancedMesh>
    </>
  );
}

export function CampusWalkers({ buildings }) {
  const bodies = useRef();
  const heads = useRef();
  const transform = useMemo(() => new THREE.Object3D(), []);
  const routes = useMemo(() => {
    if (buildings.length < 2) return [];

    const zPositions = [...new Set(buildings.map((building) => building.z))];
    const centerZ = zPositions.length % 2 ? 5 : 0;

    return buildings.map((building, index) => {
      const nextBuilding = buildings[(index + 1) % buildings.length];
      const entranceZ = (item) =>
        item.z +
        Math.sign(centerZ - item.z) * (item.depth / 2 + 0.72);
      const points = [
        [building.x, entranceZ(building)],
        [building.x, centerZ],
        [nextBuilding.x, centerZ],
        [nextBuilding.x, entranceZ(nextBuilding)],
      ];
      const segments = [];
      let totalLength = 0;

      for (let pointIndex = 0; pointIndex < points.length - 1; pointIndex += 1) {
        const start = points[pointIndex];
        const end = points[pointIndex + 1];
        const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
        if (length === 0) continue;
        segments.push({ start, end, length, startDistance: totalLength });
        totalLength += length;
      }

      return { segments, totalLength };
    }).filter((route) => route.totalLength > 0);
  }, [buildings]);
  const walkerCount = routes.length
    ? Math.min(36, Math.max(6, buildings.length * 3))
    : 0;
  const shirtColors = useMemo(() => {
    const palette = ['#416b8a', '#8a594e', '#687b4e', '#765d88', '#b0783f', '#3f7b76'];
    return Array.from({ length: walkerCount }, (_, index) => palette[index % palette.length]);
  }, [walkerCount]);

  useEffect(() => {
    if (!bodies.current) return;
    shirtColors.forEach((color, index) => {
      bodies.current.setColorAt(index, new THREE.Color(color));
    });
    if (bodies.current.instanceColor) {
      bodies.current.instanceColor.needsUpdate = true;
    }
  }, [shirtColors]);

  useFrame(({ clock }) => {
    if (!bodies.current || !heads.current) return;
    const walkersPerRoute = Math.ceil(walkerCount / routes.length);

    for (let walkerIndex = 0; walkerIndex < walkerCount; walkerIndex += 1) {
      const routeIndex = walkerIndex % routes.length;
      const route = routes[routeIndex];
      const slot = Math.floor(walkerIndex / routes.length);
      let distance =
        (clock.elapsedTime * 1.1 +
          (slot / walkersPerRoute) * route.totalLength) %
        route.totalLength;
      let segment = route.segments[route.segments.length - 1];
      for (let segmentIndex = 0; segmentIndex < route.segments.length; segmentIndex += 1) {
        const candidate = route.segments[segmentIndex];
        if (distance <= candidate.startDistance + candidate.length) {
          segment = candidate;
          break;
        }
      }

      const progress = (distance - segment.startDistance) / segment.length;
      const x = segment.start[0] + (segment.end[0] - segment.start[0]) * progress;
      const z = segment.start[1] + (segment.end[1] - segment.start[1]) * progress;
      const facing = Math.atan2(
        segment.end[0] - segment.start[0],
        segment.end[1] - segment.start[1]
      );
      const bob = Math.sin(clock.elapsedTime * 8 + walkerIndex) * 0.025;

      transform.position.set(x, 0.29 + bob, z);
      transform.rotation.set(0, facing, 0);
      transform.scale.set(1, 1, 1);
      transform.updateMatrix();
      bodies.current.setMatrixAt(walkerIndex, transform.matrix);
      transform.position.set(x, 0.69 + bob, z);
      transform.scale.set(0.78, 0.78, 0.78);
      transform.updateMatrix();
      heads.current.setMatrixAt(walkerIndex, transform.matrix);
    }
    bodies.current.instanceMatrix.needsUpdate = true;
    heads.current.instanceMatrix.needsUpdate = true;
  });

  if (!walkerCount) return null;

  return (
    <>
      <instancedMesh ref={bodies} args={[undefined, undefined, walkerCount]} castShadow>
        <capsuleGeometry args={[0.16, 0.32, 3, 6]} />
        <meshStandardMaterial color="#ffffff" roughness={0.78} />
      </instancedMesh>
      <instancedMesh ref={heads} args={[undefined, undefined, walkerCount]} castShadow>
        <sphereGeometry args={[0.15, 7, 5]} />
        <meshStandardMaterial color="#c39473" roughness={0.88} />
      </instancedMesh>
    </>
  );
}

export function CampusEnvironment({ layout }) {
  return (
    <>
      <CampusGround layout={layout} />
      <CampusProps layout={layout} />
    </>
  );
}

export function AlertBeacon({ position }) {
  const outerRing = useRef();
  const innerRing = useRef();

  useFrame(({ clock }) => {
    const pulse = (Math.sin(clock.elapsedTime * 2.8) + 1) / 2;
    if (outerRing.current) {
      outerRing.current.scale.setScalar(0.82 + pulse * 0.42);
      outerRing.current.material.opacity = 0.26 + pulse * 0.28;
    }
    if (innerRing.current) {
      innerRing.current.scale.setScalar(0.74 + (1 - pulse) * 0.22);
      innerRing.current.material.opacity = 0.5 - pulse * 0.2;
    }
  });

  return (
    <group position={position}>
      <mesh ref={outerRing} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.72, 0.82, 28]} />
        <meshBasicMaterial color="#ef4444" transparent depthWrite={false} />
      </mesh>
      <mesh
        ref={innerRing}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.015, 0]}
      >
        <ringGeometry args={[0.42, 0.5, 28]} />
        <meshBasicMaterial color="#f87171" transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

export function CampusGround({
  layout = { centerX: 0, centerZ: 0, buildings: [] },
}) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]} receiveShadow>
        <planeGeometry args={[70, 70]} />
        <meshStandardMaterial color="#9eaa8f" roughness={0.98} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.035, -24]}>
        <planeGeometry args={[52, 4]} />
        <meshStandardMaterial color="#46504e" roughness={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.035, 24]}>
        <planeGeometry args={[52, 4]} />
        <meshStandardMaterial color="#46504e" roughness={0.92} />
      </mesh>
      {[-24, 24].map((x) => (
        <mesh
          key={x}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[x, -0.035, 0]}
        >
          <planeGeometry args={[4, 52]} />
          <meshStandardMaterial color="#46504e" roughness={0.92} />
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.022, layout.centerZ]}>
        <planeGeometry args={[51, 1.8]} />
        <meshStandardMaterial color="#c5c6b8" roughness={0.9} />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[layout.centerX, -0.021, 0]}
      >
        <planeGeometry args={[1.8, 51]} />
        <meshStandardMaterial color="#c5c6b8" roughness={0.9} />
      </mesh>
      {layout.buildings.map((building) => {
        const entranceZ =
          building.z +
          Math.sign(layout.centerZ - building.z) * (building.depth / 2 + 0.72);
        const pathLength = Math.abs(layout.centerZ - entranceZ);
        return (
          <mesh
            key={building.code}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[
              building.x,
              -0.018,
              (layout.centerZ + entranceZ) / 2,
            ]}
          >
            <planeGeometry args={[1.35, Math.max(0.1, pathLength)]} />
            <meshStandardMaterial color="#c5c6b8" roughness={0.9} />
          </mesh>
        );
      })}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[layout.centerX, -0.016, layout.centerZ]}
      >
        <planeGeometry args={[6.5, 6.5]} />
        <meshStandardMaterial color="#d0d0c4" roughness={0.84} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-16, -0.034, 30]}>
        <planeGeometry args={[14, 8]} />
        <meshStandardMaterial color="#46504e" roughness={0.92} />
      </mesh>
    </group>
  );
}
