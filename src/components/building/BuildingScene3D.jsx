import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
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
}) {
  const [w, h, d] = size;
  const glassColor = isSelected ? '#60a5fa' : '#38bdf8';
  const mainColor = isSelected ? '#2563eb' : baseColor;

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
      <mesh position={[0, 0.1, 0]}>
        <boxGeometry args={[w + 0.3, 0.2, d + 0.3]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.8} />
      </mesh>
      {Array.from({ length: Math.max(1, floorsCount) }).map((_, index) => {
        const floorY = (h / Math.max(1, floorsCount)) * (index + 0.5);
        return (
          <group key={index} position={[0, floorY, 0]}>
            <mesh position={[0, 0, d / 2 + 0.02]}>
              <planeGeometry args={[w * 0.85, (h / floorsCount) * 0.5]} />
              <meshStandardMaterial
                color={glassColor}
                roughness={0.1}
                metalness={0.8}
                transparent
                opacity={0.85}
              />
            </mesh>
            <mesh position={[0, 0, -d / 2 - 0.02]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[w * 0.85, (h / floorsCount) * 0.5]} />
              <meshStandardMaterial
                color={glassColor}
                roughness={0.1}
                metalness={0.8}
                transparent
                opacity={0.85}
              />
            </mesh>
          </group>
        );
      })}
      <mesh position={[0, 0.4, d / 2 + 0.4]} castShadow>
        <boxGeometry args={[w * 0.3, 0.1, 0.8]} />
        <meshStandardMaterial color="#1e293b" />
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
            <Html position={[5.4, 0.5, 0]} center distanceFactor={18}>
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
            <Html position={[0, 1.65, 0]} center distanceFactor={16}>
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
      zIndexRange={[1000, 0]}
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

export function CampusGround() {
  return (
    <group position={[0, -0.05, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[70, 70]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <planeGeometry args={[14, 45]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <planeGeometry args={[45, 14]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
      </mesh>
    </group>
  );
}
