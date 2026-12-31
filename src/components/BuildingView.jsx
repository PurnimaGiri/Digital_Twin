import React, { useState, useEffect, Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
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
import { useAuth } from '../contexts/AuthContext';
import { useBuildingCampusData } from '../hooks/useBuildingCampusData';
import useAlertsData from '../hooks/useAlertsData';
import {
  formatTimeAgo,
  getRoomStatus,
  getBuildingStats,
} from './building/buildingUtils';
import {
  CameraReset,
  DetailedBuilding,
  ExplodedBuildingFloors,
  Classroom3DScene,
  FloatingTag,
  CampusEnvironment,
  CampusWalkers,
  AlertBeacon,
} from './building/BuildingScene3D';
import {
  MetricCell,
  SummaryCard,
  LayerButton,
} from './building/BuildingPanels';

export default function BuildingView({
  onNavigateToDashboard,
  selectedBuilding = 'All',
  setSelectedBuilding,
  assignedBuilding = 'All',
  organizationId,
  requestedRoomId,
  onRoomRequestHandled,
  onAssistantDataChange,
}) {
  const { organizationLabel, campusRevision } = useAuth();
  const {
    campusData,
    allSnapshots,
    isLoading,
    dataError,
    lastUpdated,
    loadAllCampusData,
  } = useBuildingCampusData(organizationId, campusRevision);
  const { alerts } = useAlertsData(organizationId, campusRevision);
  const isBuildingLocked = Boolean(assignedBuilding && assignedBuilding !== 'All');
  const [selectedFloorId, setSelectedFloorId] = useState(null);
  const [selectedRoomId, setSelectedRoomId] = useState(null);
  const [activeTab, setActiveTab] = useState('3D Campus');
  const [sceneLevel, setSceneLevel] = useState('campus');
  const [isLayersOpen, setIsLayersOpen] = useState(true);
  const [layers, setLayers] = useState({
    buildings: true,
    occupancy: true,
    energyNetwork: false,
    environmental: false,
    alerts: true,
  });
  const campusBuildings = campusData.buildings;
  const assistantCampusData = useMemo(() => {
    const latestRooms = new Map(
      Object.values(allSnapshots).flatMap((snapshot) =>
        snapshot.rooms.map((room) => [room.id, room])
      )
    );
    return {
      ...campusData,
      rooms: campusData.rooms.map((room) => ({
        ...room,
        latestReading: latestRooms.get(room.id)?.latestReading || null,
      })),
    };
  }, [allSnapshots, campusData]);

  useEffect(() => {
    if (assistantCampusData.buildings.length) {
      onAssistantDataChange?.(organizationId, {
        campusData: assistantCampusData,
        alerts,
      });
    }
  }, [alerts, assistantCampusData, onAssistantDataChange, organizationId]);

  const activeAlertBuildings = useMemo(
    () =>
      new Set(
        alerts
          .filter((alert) => alert.status === 'active' && alert.buildingCode)
          .map((alert) => alert.buildingCode)
      ),
    [alerts]
  );
  const requestedBuilding = isBuildingLocked ? assignedBuilding : selectedBuilding;
  const activeBuilding = isBuildingLocked
    ? requestedBuilding
    : requestedBuilding === 'All' ||
      !campusBuildings.some((campusBuilding) => campusBuilding.code === requestedBuilding)
    ? campusBuildings[0]?.code
    : requestedBuilding;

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

  useEffect(() => {
    if (!requestedRoomId) return;
    const requestedRoom = rooms.find(
      (room) => String(room.id) === String(requestedRoomId)
    );
    if (!requestedRoom) return;

    setSelectedFloorId(requestedRoom.floor_id);
    setSelectedRoomId(requestedRoom.id);
    setSceneLevel('room3d');
    onRoomRequestHandled?.();
  }, [onRoomRequestHandled, requestedRoomId, rooms]);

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

  const campusLayout = useMemo(() => {
    const columns = Math.ceil(Math.sqrt(campusBuildings.length));
    const rows = columns ? Math.ceil(campusBuildings.length / columns) : 0;
    const centerX = columns % 2 ? 5 : 0;
    const centerZ = rows % 2 ? 5 : 0;

    return {
      centerX,
      centerZ,
      buildings: campusBuildings.map((campusBuilding, index) => {
        const column = index % columns;
        const row = Math.floor(index / columns);
        const snapshot = allSnapshots[campusBuilding.code];
        const floorCount = snapshot?.floors.length || 1;
        return {
          code: campusBuilding.code,
          x: (column - (columns - 1) / 2) * 10,
          z: (row - (rows - 1) / 2) * 10,
          width: 4 + Math.min(snapshot?.rooms.length || 0, 20) * 0.08,
          depth: 3.5,
          height: Math.max(2.2, Math.min(5, floorCount * 0.8)),
          floorsCount: floorCount,
          occupancy: campusStats[campusBuilding.code]?.occupancy || 0,
        };
      }),
    };
  }, [allSnapshots, campusBuildings, campusStats]);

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
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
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

        <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 min-h-[550px]">
          <div className="xl:col-span-3 relative bg-white rounded-2xl border border-slate-200/80 overflow-hidden h-[550px] flex flex-col">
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
                  dpr={[1, 1.5]}
                  frameloop="always"
                  style={{ width: '100%', height: '100%' }}
                >
                  <CameraReset viewMode={sceneLevel} />
                  <ambientLight intensity={0.75} />
                  <directionalLight
                    position={[25, 35, 25]}
                    intensity={1.3}
                    castShadow
                    shadow-mapSize-width={1024}
                    shadow-mapSize-height={1024}
                  />
                  <pointLight position={[-15, 15, -15]} intensity={0.4} />

                  <Suspense fallback={null}>
                    {sceneLevel === 'campus' && (
                      <>
                        {layers.buildings &&
                          campusBuildings.map((campusBuilding, index) => {
                            const layout = campusLayout.buildings[index];
                            const buildingColor = ['#64748b', '#475569', '#6b7280', '#52525b'][
                              index % 4
                            ];

                            return (
                              <group key={campusBuilding.id}>
                                <DetailedBuilding
                                  position={[layout.x, 0, layout.z]}
                                  size={[layout.width, layout.height, layout.depth]}
                                  floorsCount={layout.floorsCount}
                                  occupancy={layout.occupancy}
                                  entranceSign={campusLayout.centerZ > layout.z ? 1 : -1}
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
                                {layers.alerts &&
                                  activeAlertBuildings.has(campusBuilding.code) && (
                                    <AlertBeacon
                                      position={[
                                        layout.x,
                                        layout.height + 0.42,
                                        layout.z,
                                      ]}
                                    />
                                  )}
                                <FloatingTag
                                  position={[
                                    layout.x,
                                    layout.height + 0.8,
                                    layout.z,
                                  ]}
                                  name={campusBuilding.name || campusBuilding.code}
                                  stats={formatBuildingTagStats(campusBuilding.code)}
                                  isAlert={
                                    layers.alerts &&
                                    (activeAlertBuildings.has(campusBuilding.code) ||
                                      campusStats[campusBuilding.code]?.hasCriticalAlert)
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
                        <CampusEnvironment layout={campusLayout} />
                        <CampusWalkers buildings={campusLayout.buildings} />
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
