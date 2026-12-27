import React, { useState, useEffect, Suspense, useMemo, useCallback, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import {
  Building2,
  Layers,
  Eye,
  EyeOff,
  Activity,
  Zap,
  Wind,
  AlertTriangle,
  RefreshCw,
  ArrowLeft,
  Box,
} from 'lucide-react';
import { subscribeToTelemetry } from '../lib/dashboardData';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchOrganizationCampus,
  fetchLatestTelemetryReadings,
} from '../lib/organizationData';

function formatTimeAgo(timestamp) {
  if (!timestamp) return 'No readings';
  const seconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000)
  );
  if (seconds < 60) return `${seconds} sec ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  return `${Math.floor(seconds / 3600)} hr ago`;
}

function getRoomStatus(room) {
  const reading = room.latestReading || {};
  const occupancy = Number(reading.occupancy || 0);
  const co2 = Number(reading.co2_level || reading.co2 || 0);
  const power = Number(reading.power_kw || reading.energy_kw || 0);

  if (co2 > 1200) {
    return { label: 'Critical CO₂', color: 'red', hex: '#ef4444' };
  }
  if (co2 > 1000) {
    return { label: 'CO₂ Warning', color: 'amber', hex: '#f59e0b' };
  }
  if (occupancy === 0 && power > 1.5) {
    return { label: 'Idle Waste', color: 'amber', hex: '#f59e0b' };
  }
  if (occupancy > 0) {
    return { label: 'Occupied', color: 'green', hex: '#10b981' };
  }
  return { label: 'Available', color: 'slate', hex: '#94a3b8' };
}

function getBuildingStats(rooms = []) {
  const validRooms = rooms.filter((room) => room.latestReading);
  const occupancy = validRooms.reduce(
    (sum, room) => sum + Number(room.latestReading.occupancy || 0),
    0
  );
  const power = validRooms.reduce(
    (sum, room) =>
      sum + Number(room.latestReading.power_kw || room.latestReading.energy_kw || 0),
    0
  );
  const capacity = rooms.reduce(
    (sum, room) => sum + Number(room.capacity || 0),
    0
  );
  const hasCriticalAlert = validRooms.some(
    (room) => Number(room.latestReading.co2_level || room.latestReading.co2 || 0) > 1200
  );

  return {
    occupancy,
    power,
    capacity,
    occupancyPct: capacity ? Math.round((occupancy / capacity) * 100) : 0,
    hasCriticalAlert,
  };
}

function CameraReset({ viewMode }) {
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

function DetailedBuilding({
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

function ExplodedBuildingFloors({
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

function Classroom3DScene({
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

function FloatingTag({ position, name, stats, isSelected, onClick, isAlert = false, disabled = false }) {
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

function CampusGround() {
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

export default function BuildingView({
  onNavigateToDashboard,
  selectedBuilding = 'All',
  setSelectedBuilding,
  assignedBuilding = 'All',
  organizationId,
}) {
  const { organizationLabel, campusRevision } = useAuth();
  const [campusData, setCampusData] = useState({
    buildings: [],
    floors: [],
    rooms: [],
  });
  const isBuildingLocked = Boolean(assignedBuilding && assignedBuilding !== 'All');
  const [selectedFloorId, setSelectedFloorId] = useState(null);
  const [selectedRoomId, setSelectedRoomId] = useState(null);
  const [activeTab, setActiveTab] = useState('3D Campus');
  const [sceneLevel, setSceneLevel] = useState('campus');
  const [isLayersOpen, setIsLayersOpen] = useState(true);
  const [allSnapshots, setAllSnapshots] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [dataError, setDataError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [layers, setLayers] = useState({
    buildings: true,
    occupancy: true,
    energyNetwork: false,
    environmental: false,
    alerts: true,
  });
  const campusBuildings = campusData.buildings;
  const requestedBuilding = isBuildingLocked ? assignedBuilding : selectedBuilding;
  const activeBuilding = isBuildingLocked
    ? requestedBuilding
    : requestedBuilding === 'All' ||
      !campusBuildings.some((campusBuilding) => campusBuilding.code === requestedBuilding)
    ? campusBuildings[0]?.code
    : requestedBuilding;

  const debounceTimerRef = useRef(null);

  const loadAllCampusData = useCallback(async (showLoader = false) => {
    if (showLoader) setIsLoading(true);
    try {
      setDataError(null);
      const campus = await fetchOrganizationCampus(organizationId);
      const readings = await fetchLatestTelemetryReadings(
        campus.rooms.map((room) => room.id)
      );
      const latestByRoom = new Map();
      readings.forEach((reading) => {
        const previous = latestByRoom.get(reading.room_id);
        if (
          !previous ||
          new Date(reading.recorded_at) > new Date(previous.recorded_at)
        ) {
          latestByRoom.set(reading.room_id, reading);
        }
      });

      const snapshotMap = {};
      campus.buildings.forEach((building) => {
        const floors = campus.floors.filter((floor) => floor.building_id === building.id);
        const floorIds = new Set(floors.map((floor) => floor.id));
        const rooms = campus.rooms
          .filter((room) => floorIds.has(room.floor_id))
          .map((room) => {
            const floor = floors.find((item) => item.id === room.floor_id);
            return {
              ...room,
              name: room.room_no,
              room_number: room.room_no,
              latestReading: latestByRoom.get(room.id) || null,
              floor,
            };
          });
        snapshotMap[building.code] = { building, floors, rooms };
      });

      setCampusData(campus);
      setAllSnapshots(snapshotMap);
      setLastUpdated(new Date());
    } catch (error) {
      console.error('Building Explorer error:', error);
      setDataError(error.message || 'Failed to load building data.');
    } finally {
      setIsLoading(false);
    }
  }, [campusRevision, organizationId]);

  useEffect(() => {
    loadAllCampusData(true);
  }, [loadAllCampusData]);

  useEffect(() => {
    const subscription = subscribeToTelemetry(() => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        loadAllCampusData(false);
      }, 1500);
    });

    const fallbackInterval = setInterval(() => {
      loadAllCampusData(false);
    }, 30000);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      clearInterval(fallbackInterval);
      if (subscription && typeof subscription.unsubscribe === 'function') {
        subscription.unsubscribe();
      }
    };
  }, [loadAllCampusData]);

  const buildingData = allSnapshots[activeBuilding] || null;
  const building = buildingData?.building || null;
  const floors = buildingData?.floors || [];
  const rooms = buildingData?.rooms || [];

  useEffect(() => {
    setSelectedFloorId((previous) => {
      const exists = floors.some((floor) => floor.id === previous);
      return exists ? previous : floors[0]?.id ?? null;
    });

    setSelectedRoomId((previous) => {
      const exists = rooms.some((room) => room.id === previous);
      return exists ? previous : rooms[0]?.id ?? null;
    });
  }, [activeBuilding, floors, rooms]);

  const campusStats = useMemo(() => {
    const mapped = {};
    campusBuildings.forEach((building) => {
      const code = building.code;
      const snap = allSnapshots[code];
      if (snap) {
        mapped[code] = {
          code,
          name: snap.building?.name,
          floorsCount: snap.floors?.length || 0,
          roomsCount: snap.rooms?.length || 0,
          ...getBuildingStats(snap.rooms || []),
        };
      }
    });
    return mapped;
  }, [allSnapshots, campusBuildings]);

  const currentFloor =
    floors.find((floor) => floor.id === selectedFloorId) || floors[0] || null;

  const currentFloorRooms = useMemo(() => {
    if (!currentFloor) return [];
    return rooms.filter((room) => room.floor_id === currentFloor.id);
  }, [rooms, currentFloor]);

  const selectedRoom =
    rooms.find((room) => room.id === selectedRoomId) || currentFloorRooms[0] || null;
  const roomReading = selectedRoom?.latestReading || {};
  const selectedRoomStatus = selectedRoom
    ? getRoomStatus(selectedRoom)
    : { label: 'No data', color: 'green' };

  const buildingStats = campusStats[activeBuilding] || getBuildingStats(rooms);

  const get3DBuildingColor = (code, defaultColor) => {
    const stats = campusStats[code];
    if (!stats) return defaultColor;
    if (layers.alerts && stats.hasCriticalAlert) return '#ef4444';
    if (layers.energyNetwork) {
      return stats.power > 45 ? '#f59e0b' : '#10b981';
    }
    if (layers.occupancy) {
      return stats.occupancyPct > 0 ? '#10b981' : defaultColor;
    }
    if (layers.environmental) return '#0ea5e9';
    return defaultColor;
  };

  const formatBuildingTagStats = (code) => {
    const stats = campusStats[code];
    if (!stats) return 'Syncing...';
    const parts = [];
    if (layers.occupancy) parts.push(`${stats.occupancyPct}% occupied (${stats.occupancy})`);
    if (layers.energyNetwork || !layers.occupancy) {
      parts.push(`${stats.power.toFixed(1)} kW`);
    }
    return parts.join(' · ');
  };

  const handleBuildingChange = (code, enterInterior = false) => {
    if (isBuildingLocked && code !== assignedBuilding) return;
    if (typeof setSelectedBuilding === 'function') {
      setSelectedBuilding(code);
    }
    setSelectedFloorId(null);
    setSelectedRoomId(null);
    if (enterInterior) {
      setSceneLevel('building3d');
    }
  };

  const handleFloorChange = (floor) => {
    setSelectedFloorId(floor.id);
    const firstRoom = rooms.find((room) => room.floor_id === floor.id);
    setSelectedRoomId(firstRoom?.id ?? null);
  };

  const handleInspectFloor3D = (floor) => {
    handleFloorChange(floor);
    setSceneLevel('room3d');
  };

  const toggleLayer = (key, event) => {
    if (event) event.stopPropagation();
    setLayers((previous) => ({
      ...previous,
      [key]: !previous[key],
    }));
  };

  const activeLayerCount = Object.values(layers).filter(Boolean).length;

  const getRoomBorderColor = (room) => {
    const status = getRoomStatus(room);
    switch (status.color) {
      case 'amber':
        return 'border-amber-400 bg-amber-50/50 text-amber-900';
      case 'red':
        return 'border-red-500 bg-red-50/50 text-red-900';
      default:
        return room.latestReading?.occupancy > 0
          ? 'border-emerald-500 bg-emerald-50/40 text-emerald-900'
          : 'border-slate-300 bg-white text-slate-700';
    }
  };

  const renderRoomCard = (room) => {
    const reading = room.latestReading || {};
    const status = getRoomStatus(room);
    const roomNo = room.room_number || room.room_no || room.name;

    return (
      <button
        key={room.id}
        onClick={() => setSelectedRoomId(room.id)}
        className={`p-4 rounded-xl border-2 transition-all text-center flex flex-col items-center justify-center cursor-pointer ${getRoomBorderColor(
          room
        )} ${
          selectedRoomId === room.id
            ? 'ring-2 ring-blue-500 scale-[1.02] shadow-md'
            : 'hover:shadow'
        }`}
      >
        <span className="text-[10px] font-bold tracking-wider uppercase opacity-75">
          ROOM
        </span>
        <span className="text-lg font-black">{roomNo}</span>
        <span className="text-xs font-semibold mt-1">
          {Number(reading.occupancy || 0) > 0
            ? `${reading.occupancy} people`
            : 'Available'}
        </span>
        <span className="text-[10px] mt-1 opacity-70">{status.label}</span>
      </button>
    );
  };

  if (isLoading && !buildingData) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 bg-slate-50">
        <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
        <p className="text-sm font-semibold text-slate-600">
          Loading campus data
        </p>
      </div>
    );
  }

  if (dataError && !buildingData) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4 bg-slate-50 p-6">
        <AlertTriangle className="w-10 h-10 text-red-500" />
        <p className="text-sm text-red-600 text-center">{dataError}</p>
        <button
          onClick={() => loadAllCampusData(true)}
          className="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 text-slate-900 overflow-hidden">
      <div className="flex-1 p-4 sm:p-8 overflow-y-auto space-y-4">
        <div>
          <p className="text-[10px] sm:text-xs font-bold tracking-wider text-blue-600 uppercase mb-1">
            {organizationLabel}
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Campus Spatial Overview
              </h1>
              <p className="text-slate-500 text-xs sm:text-sm mt-1">
                Explore buildings, floors and room-level operating conditions.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[10px] text-slate-500">
                {lastUpdated
                  ? `Updated ${formatTimeAgo(lastUpdated.toISOString())}`
                  : 'Waiting for readings'}
              </span>
              <button
                onClick={() => loadAllCampusData(true)}
                className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
                title="Refresh building data"
              >
                <RefreshCw
                  className={`w-4 h-4 text-blue-600 ${isLoading ? 'animate-spin' : ''}`}
                />
              </button>
              <div className="flex items-center bg-slate-200/80 p-1 rounded-xl shrink-0">
                <button
                  onClick={() => setActiveTab('3D Campus')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    activeTab === '3D Campus'
                      ? 'bg-white text-blue-600 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  3D Twin
                </button>
                <button
                  onClick={() => setActiveTab('Floor plan')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    activeTab === 'Floor plan'
                      ? 'bg-white text-blue-600 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  2D Floor plan
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 min-h-[550px]">
          <div className="lg:col-span-3 relative bg-white rounded-2xl border border-slate-200/80 overflow-hidden h-[550px] flex flex-col">
            <div className="p-3.5 border-b border-slate-100 flex items-center justify-between gap-3 z-20 bg-white/95 backdrop-blur flex-wrap">
              <div className="flex items-center gap-2.5 flex-wrap">
                {activeTab === '3D Campus' && sceneLevel !== 'campus' && (
                  <button
                    type="button"
                    onClick={() =>
                      setSceneLevel(sceneLevel === 'room3d' ? 'building3d' : 'campus')
                    }
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    {sceneLevel === 'room3d' ? 'All Floors' : 'All Buildings'}
                  </button>
                )}

                <select
                  value={activeBuilding || ''}
                  disabled={isBuildingLocked}
                  onChange={(event) => handleBuildingChange(event.target.value, false)}
                  className="appearance-none bg-slate-100 border border-slate-300 rounded-xl pl-3 pr-8 py-1.5 text-xs font-bold text-slate-800 outline-none cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
                >
                  {campusBuildings.map((campusBuilding) => (
                    <option key={campusBuilding.id} value={campusBuilding.code}>
                      {campusBuilding.name || campusBuilding.code}
                    </option>
                  ))}
                </select>

                {activeTab === '3D Campus' && (
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setSceneLevel('campus')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition cursor-pointer ${
                        sceneLevel === 'campus'
                          ? 'bg-white text-blue-600 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      Campus
                    </button>
                    <button
                      type="button"
                      onClick={() => setSceneLevel('building3d')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition cursor-pointer ${
                        sceneLevel === 'building3d'
                          ? 'bg-white text-blue-600 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      3D Floors
                    </button>
                    <button
                      type="button"
                      onClick={() => setSceneLevel('room3d')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition cursor-pointer flex items-center gap-1 ${
                        sceneLevel === 'room3d'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      <Box className="w-3 h-3" />
                      3D Classrooms
                    </button>
                  </div>
                )}

                {(activeTab === 'Floor plan' || sceneLevel === 'room3d') && (
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl flex-wrap">
                    {floors.map((floor) => (
                      <button
                        key={floor.id}
                        onClick={() => handleFloorChange(floor)}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition cursor-pointer ${
                          currentFloor?.id === floor.id
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {floor.name || `Floor ${floor.floor_number}`}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-500 hidden xl:block">
                  {activeTab === '3D Campus'
                    ? sceneLevel === 'campus'
                      ? 'Click building to select · Double-click to open 3D floors'
                      : sceneLevel === 'building3d'
                      ? 'Click any floor tag to inspect 3D classrooms'
                      : 'Click any 3D classroom to inspect sensors'
                    : 'Click a room to inspect telemetry'}
                </span>
                <span className="text-red-600 font-bold text-xs ml-1">N ↑</span>
              </div>
            </div>

            {activeTab === '3D Campus' ? (
              <div className="relative flex-1 bg-gradient-to-b from-[#f1f5f9] to-[#e2e8f0]">
                <Canvas
                  shadows
                  camera={{ position: [20, 20, 20], fov: 40 }}
                  style={{ width: '100%', height: '100%' }}
                >
                  <CameraReset viewMode={sceneLevel} />
                  <ambientLight intensity={0.75} />
                  <directionalLight
                    position={[25, 35, 25]}
                    intensity={1.3}
                    castShadow
                    shadow-mapSize-width={2048}
                    shadow-mapSize-height={2048}
                  />
                  <pointLight position={[-15, 15, -15]} intensity={0.4} />

                  <Suspense fallback={null}>
                    {sceneLevel === 'campus' && (
                      <>
                        <CampusGround />
                        {layers.buildings &&
                          campusBuildings.map((campusBuilding, index) => {
                            const columns = Math.ceil(Math.sqrt(campusBuildings.length));
                            const rows = Math.ceil(campusBuildings.length / columns);
                            const column = index % columns;
                            const row = Math.floor(index / columns);
                            const x = (column - (columns - 1) / 2) * 10;
                            const z = (row - (rows - 1) / 2) * 10;
                            const snapshot = allSnapshots[campusBuilding.code];
                            const floorCount = snapshot?.floors.length || 1;
                            const width = 4 + Math.min(snapshot?.rooms.length || 0, 20) * 0.08;
                            const height = Math.max(2.2, Math.min(5, floorCount * 0.8));
                            const buildingColor = ['#64748b', '#475569', '#6b7280', '#52525b'][
                              index % 4
                            ];

                            return (
                              <group key={campusBuilding.id}>
                                <DetailedBuilding
                                  position={[x, 0, z]}
                                  size={[width, height, 3.5]}
                                  floorsCount={floorCount}
                                  baseColor={get3DBuildingColor(
                                    campusBuilding.code,
                                    buildingColor
                                  )}
                                  isSelected={activeBuilding === campusBuilding.code}
                                  onClick={() =>
                                    handleBuildingChange(campusBuilding.code, false)
                                  }
                                  onDoubleClick={() =>
                                    handleBuildingChange(campusBuilding.code, true)
                                  }
                                />
                                <FloatingTag
                                  position={[x, height + 0.8, z]}
                                  name={campusBuilding.name || campusBuilding.code}
                                  stats={formatBuildingTagStats(campusBuilding.code)}
                                  isAlert={
                                    layers.alerts &&
                                    campusStats[campusBuilding.code]?.hasCriticalAlert
                                  }
                                  isSelected={activeBuilding === campusBuilding.code}
                                  disabled={
                                    isBuildingLocked &&
                                    activeBuilding !== campusBuilding.code
                                  }
                                  onClick={() =>
                                    handleBuildingChange(campusBuilding.code, true)
                                  }
                                />
                              </group>
                            );
                          })}
                      </>
                    )}

                    {sceneLevel === 'building3d' && (
                      <ExplodedBuildingFloors
                        floors={floors}
                        rooms={rooms}
                        selectedFloorId={currentFloor?.id}
                        onSelectFloor={handleFloorChange}
                        onInspectFloor3D={handleInspectFloor3D}
                      />
                    )}

                    {sceneLevel === 'room3d' && (
                      <Classroom3DScene
                        rooms={currentFloorRooms}
                        selectedRoomId={selectedRoom?.id}
                        onSelectRoom={setSelectedRoomId}
                        layers={layers}
                      />
                    )}
                  </Suspense>

                  <OrbitControls
                    makeDefault
                    enableZoom
                    enableRotate
                    enablePan={sceneLevel !== 'campus'}
                    maxPolarAngle={Math.PI / 2.15}
                    minDistance={6}
                    maxDistance={50}
                  />
                </Canvas>

                {!isLoading && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    {campusData.rooms.length === 0 ? (
                      <p className="rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-sm font-medium text-slate-500 shadow-sm">
                        No rooms yet
                      </p>
                    ) : !campusBuildings.some((campusBuilding) =>
                        (allSnapshots[campusBuilding.code]?.rooms || []).some(
                          (room) => room.latestReading
                        )
                      ) ? (
                      <p className="rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-sm font-medium text-slate-500 shadow-sm">
                        No telemetry yet
                      </p>
                    ) : null}
                  </div>
                )}

                <div className="absolute bottom-4 left-4 z-30 bg-white/95 backdrop-blur rounded-2xl border border-slate-200/80 shadow-xl w-60 overflow-hidden select-none">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setIsLayersOpen(!isLayersOpen);
                    }}
                    className="w-full flex items-center justify-between p-3.5 bg-slate-50/80 border-b border-slate-100 cursor-pointer hover:bg-slate-100/80 transition"
                  >
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-blue-600" />
                      <span className="text-xs font-bold text-slate-800">
                        Visible layers
                      </span>
                      <span className="text-[10px] font-bold bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full">
                        {activeLayerCount}
                      </span>
                    </div>
                    {isLayersOpen ? (
                      <Eye className="w-4 h-4 text-slate-400" />
                    ) : (
                      <EyeOff className="w-4 h-4 text-slate-400" />
                    )}
                  </button>
                  {isLayersOpen && (
                    <div className="p-3 space-y-2">
                      <LayerButton
                        icon={<Building2 className="w-4 h-4 text-slate-600" />}
                        label="3D Buildings"
                        active={layers.buildings}
                        color="blue"
                        onClick={(event) => toggleLayer('buildings', event)}
                      />
                      <LayerButton
                        icon={<Activity className="w-4 h-4 text-emerald-600" />}
                        label="Occupancy"
                        active={layers.occupancy}
                        color="emerald"
                        onClick={(event) => toggleLayer('occupancy', event)}
                      />
                      <LayerButton
                        icon={<Zap className="w-4 h-4 text-amber-500" />}
                        label="Energy Load"
                        active={layers.energyNetwork}
                        color="amber"
                        onClick={(event) => toggleLayer('energyNetwork', event)}
                      />
                      <LayerButton
                        icon={<Wind className="w-4 h-4 text-sky-500" />}
                        label="Indoor Climate"
                        active={layers.environmental}
                        color="sky"
                        onClick={(event) => toggleLayer('environmental', event)}
                      />
                      <LayerButton
                        icon={<AlertTriangle className="w-4 h-4 text-red-500" />}
                        label="Active Alerts"
                        active={layers.alerts}
                        color="red"
                        onClick={(event) => toggleLayer('alerts', event)}
                      />
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex-1 p-6 bg-slate-100/60 overflow-y-auto">
                {currentFloorRooms.length === 0 ? (
                  <p className="text-center text-slate-500 text-sm">
                    No rooms found on this floor.
                  </p>
                ) : (
                  <div className="max-w-4xl mx-auto space-y-6">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {currentFloorRooms.slice(0, 4).map(renderRoomCard)}
                    </div>
                    <div className="bg-slate-200/80 rounded-xl py-2 text-center text-xs font-black tracking-widest text-slate-500 uppercase">
                      CENTRAL CORRIDOR
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {currentFloorRooms.slice(4, 8).map(renderRoomCard)}
                    </div>
                    {currentFloorRooms.length > 8 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
                        {currentFloorRooms.slice(8).map(renderRoomCard)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm flex flex-col justify-between">
            {!selectedRoom ? (
              <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
                Select a room to view its details.
              </div>
            ) : (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {building?.name || activeBuilding}
                  </h2>
                  <p className="text-xs font-semibold text-slate-500 mt-0.5">
                    {currentFloor?.name} · Room{' '}
                    {selectedRoom.room_number || selectedRoom.room_no || selectedRoom.name}
                  </p>
                </div>
                <div
                  className={`flex items-center justify-between p-3 rounded-xl border ${
                    selectedRoomStatus.color === 'red'
                      ? 'bg-red-50 border-red-200'
                      : selectedRoomStatus.color === 'amber'
                      ? 'bg-amber-50 border-amber-200'
                      : 'bg-emerald-50 border-emerald-200'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full animate-pulse ${
                        selectedRoomStatus.color === 'red'
                          ? 'bg-red-500'
                          : selectedRoomStatus.color === 'amber'
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                    />
                    <span className="text-xs font-bold">
                      {selectedRoomStatus.label}
                    </span>
                  </div>
                  <span className="text-xs font-bold">
                    {Number(roomReading.occupancy || 0)} occupants
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-px bg-slate-200 rounded-xl overflow-hidden border border-slate-200">
                  <MetricCell
                    label="Temperature"
                    value={
                      roomReading.temperature != null
                        ? `${Number(roomReading.temperature).toFixed(1)} °C`
                        : 'No data'
                    }
                  />
                  <MetricCell
                    label="Humidity"
                    value={
                      roomReading.humidity != null
                        ? `${Number(roomReading.humidity).toFixed(1)}%`
                        : 'No data'
                    }
                  />
                  <MetricCell
                    label="CO₂"
                    value={
                      roomReading.co2_level != null || roomReading.co2 != null
                        ? `${roomReading.co2_level ?? roomReading.co2} ppm`
                        : 'No data'
                    }
                  />
                  <MetricCell
                    label="Active power"
                    value={
                      roomReading.power_kw != null || roomReading.energy_kw != null
                        ? `${Number(roomReading.power_kw ?? roomReading.energy_kw).toFixed(2)} kW`
                        : 'No data'
                    }
                  />
                  <MetricCell
                    label="Room capacity"
                    value={selectedRoom.capacity ?? 'Not set'}
                  />
                  <MetricCell
                    label="Occupancy %"
                    value={
                      selectedRoom.capacity
                        ? `${Math.round(
                            (Number(roomReading.occupancy || 0) /
                              Number(selectedRoom.capacity)) *
                              100
                          )}%`
                        : 'N/A'
                    }
                  />
                  <MetricCell
                    label="Updated"
                    value={formatTimeAgo(roomReading.created_at || roomReading.recorded_at)}
                  />
                  <MetricCell label="Room ID" value={selectedRoom.id} />
                </div>
                <p className="text-[10px] text-slate-400">
                  Sensor readings are simulated and stored in Supabase.
                </p>
              </div>
            )}
            <button
              onClick={onNavigateToDashboard}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-sm transition cursor-pointer mt-6"
            >
              View building details
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <SummaryCard label="Total rooms" value={rooms.length} />
          <SummaryCard label="Total floors" value={floors.length} />
          <SummaryCard label="Current occupancy" value={buildingStats.occupancy} />
          <SummaryCard
            label="Current power load"
            value={`${buildingStats.power.toFixed(1)} kW`}
          />
        </div>
      </div>
    </div>
  );
}

function MetricCell({ label, value }) {
  return (
    <div className="bg-white p-3.5 min-w-0">
      <p className="text-[11px] text-slate-500 font-medium">{label}</p>
      <p className="text-base font-bold text-slate-900 mt-0.5 break-words">
        {value}
      </p>
    </div>
  );
}

function SummaryCard({ label, value }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4">
      <p className="text-xs text-slate-500 font-medium">{label}</p>
      <p className="text-xl font-bold text-slate-900 mt-1">{value}</p>
    </div>
  );
}

function LayerButton({ icon, label, active, color, onClick }) {
  const colorClasses = {
    blue: active ? 'bg-blue-600' : 'bg-slate-300',
    emerald: active ? 'bg-emerald-600' : 'bg-slate-300',
    amber: active ? 'bg-amber-500' : 'bg-slate-300',
    sky: active ? 'bg-sky-500' : 'bg-slate-300',
    red: active ? 'bg-red-500' : 'bg-slate-300',
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-100/80 transition cursor-pointer"
    >
      <div className="flex items-center gap-2.5">
        {icon}
        <span className="text-xs font-semibold text-slate-700">{label}</span>
      </div>
      <div
        className={`w-8 h-4 rounded-full transition-colors relative ${colorClasses[color]}`}
      >
        <div
          className={`w-3 h-3 bg-white rounded-full absolute top-0.5 transition-transform ${
            active ? 'translate-x-4' : 'translate-x-0.5'
          }`}
        />
      </div>
    </button>
  );
}