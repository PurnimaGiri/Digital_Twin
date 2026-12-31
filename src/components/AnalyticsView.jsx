import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Zap,
  Users,
  Building2,
  AlertTriangle,
  Bell,
  ChevronDown,
  RefreshCw,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { fetchOrganizationCampus, fetchTelemetryReadings } from '../lib/organizationData';
import {
  AnalyticsChart,
  AnalyticsDetails,
  AnalyticsKpi,
  AnalyticsInsights,
  BuildingEfficiencyTable,
  IdleWasteHotspots,
} from './analytics/AnalyticsPanels';
import { buildSmoothPath, PERIOD_OPTIONS } from './analytics/analyticsHelpers';

const EMPTY_ANALYTICS = {
  series: [],
  peakKw: 0,
  peakTime: '—',
  avgPowerKw: 0,
  averageOccupants: 0,
  avgOccupancyPct: 0,
  powerPerOccupant: 0,
  idlePowerKw: 0,
  idleWastePct: 0,
  wasteRoomsCount: 0,
  topRooms: [],
  idleWasteRooms: [],
  buildingComparison: [],
};

export default function AnalyticsView({
  userName = 'User',
  assignedBuilding = 'All',
  setActiveNav,
  organizationId,
  onOpenRoom,
}) {
  const { organizationLabel, campusRevision } = useAuth();
  const isBuildingLocked = Boolean(assignedBuilding && assignedBuilding !== 'All');

  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [rooms, setRooms] = useState([]);

  const [selectedBuilding, setSelectedBuilding] = useState(
    isBuildingLocked ? assignedBuilding : 'All'
  );
  const [selectedFloor, setSelectedFloor] = useState('All');
  const [selectedRoom, setSelectedRoom] = useState('All');
  const [timeRange, setTimeRange] = useState('Last 24 Hours');

  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [hoveredBuilding, setHoveredBuilding] = useState(null);

  const [analytics, setAnalytics] = useState(EMPTY_ANALYTICS);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [currentTime24, setCurrentTime24] = useState('');
  const debounceRef = useRef(null);

  useEffect(() => {
    if (isBuildingLocked) {
      setSelectedBuilding(assignedBuilding);
      setSelectedFloor('All');
      setSelectedRoom('All');
    }
  }, [assignedBuilding, isBuildingLocked]);

  useEffect(() => {
    if (
      !isBuildingLocked &&
      selectedBuilding !== 'All' &&
      !buildings.some((building) => building.code === selectedBuilding)
    ) {
      setSelectedBuilding('All');
      setSelectedFloor('All');
      setSelectedRoom('All');
    }
  }, [buildings, isBuildingLocked, selectedBuilding]);

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  useEffect(() => {
    async function loadHierarchy() {
      try {
        const campus = await fetchOrganizationCampus(organizationId);
        setBuildings(campus.buildings);
        setFloors(campus.floors);
        setRooms(campus.rooms);
      } catch (error) {
        console.error('Failed to load analytics organization buildings:', error);
        setErrorMessage(error.message || 'Unable to load organization buildings.');
      }
    }
    loadHierarchy();
  }, [campusRevision, organizationId]);

  useEffect(() => {
    const updateClock = () => {
      setCurrentTime24(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const availableFloors = useMemo(() => {
    if (selectedBuilding === 'All') return floors;
    const bldg = buildings.find((b) => b.code === selectedBuilding);
    return bldg ? floors.filter((f) => f.building_id === bldg.id) : [];
  }, [selectedBuilding, buildings, floors]);

  const availableRooms = useMemo(() => {
    if (selectedFloor !== 'All') {
      return rooms.filter((r) => String(r.floor_id) === String(selectedFloor));
    }
    const floorIds = new Set(availableFloors.map((f) => f.id));
    return rooms.filter((r) => floorIds.has(r.floor_id));
  }, [selectedFloor, availableFloors, rooms]);

  const loadAnalytics = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage('');

      const period = PERIOD_OPTIONS.find((item) => item.label === timeRange) || PERIOD_OPTIONS[0];
      const buildingIds = new Set(
        buildings
          .filter((item) => selectedBuilding === 'All' || item.code === selectedBuilding)
          .map((item) => item.id)
      );
      const floorIds = new Set(
        floors
          .filter(
            (floor) =>
              buildingIds.has(floor.building_id) &&
              (selectedFloor === 'All' || String(floor.id) === String(selectedFloor))
          )
          .map((floor) => floor.id)
      );
      const scopedRooms = rooms.filter(
        (room) =>
          floorIds.has(room.floor_id) &&
          (selectedRoom === 'All' || String(room.id) === String(selectedRoom))
      );

      if (!organizationId || scopedRooms.length === 0) {
        setAnalytics(EMPTY_ANALYTICS);
        return;
      }

      const start = new Date(Date.now() - period.hours * 60 * 60 * 1000);
      const scopedRoomIds = scopedRooms.map((room) => room.id);
      const [readings, activeAlertResult] = await Promise.all([
        fetchTelemetryReadings(scopedRoomIds, { from: start.toISOString() }),
        supabase
          .from('alerts')
          .select('room_id')
          .eq('organization_id', organizationId)
          .eq('status', 'active')
          .in('room_id', scopedRoomIds),
      ]);
      if (activeAlertResult.error) throw activeAlertResult.error;
      const activeAlertRows = activeAlertResult.data || [];
      const roomById = new Map(scopedRooms.map((room) => [room.id, room]));
      const floorById = new Map(floors.map((floor) => [floor.id, floor]));
      const buildingById = new Map(buildings.map((item) => [item.id, item]));
      const scopedBuildingIds = new Set(
        scopedRooms
          .map((room) => floorById.get(room.floor_id)?.building_id)
          .filter(Boolean)
      );
      const bucketMs = period.hours <= 24 ? 60 : period.hours <= 168 ? 360 : 1440;
      const seriesBuckets = new Map();
      const roomTotals = new Map();

      readings.forEach((reading) => {
        const room = roomById.get(reading.room_id);
        const floor = room ? floorById.get(room.floor_id) : null;
        const campusBuilding = floor ? buildingById.get(floor.building_id) : null;
        if (!room || !campusBuilding) return;

        const timestamp = new Date(reading.recorded_at).getTime();
        const bucket = Math.floor(timestamp / (bucketMs * 60000)) * bucketMs * 60000;
        const labelDate = new Date(bucket);
        const timeLabel =
          bucketMs === 1440
            ? labelDate.toLocaleDateString([], { month: 'short', day: 'numeric' })
            : labelDate.toLocaleTimeString([], {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
              });
        const energy = Number(reading.energy_kw || 0);
        const occupancy = Number(reading.occupancy || 0);
        const capacity = Number(room.capacity || 0);
        const occupancyPct = capacity ? (occupancy / capacity) * 100 : 0;
        const bucketData = seriesBuckets.get(bucket) || {
          time_label: timeLabel,
          rooms: new Map(),
          co2: 0,
          temp: 0,
          occupancy_pct: 0,
          count: 0,
        };
        const roomBucket = bucketData.rooms.get(room.id) || {
          energy: 0,
          occupancy: 0,
          count: 0,
        };
        roomBucket.energy += energy;
        roomBucket.occupancy += occupancy;
        roomBucket.count += 1;
        bucketData.rooms.set(room.id, roomBucket);
        bucketData.co2 += Number(reading.co2 || 0);
        bucketData.temp += Number(reading.temperature || 0);
        bucketData.occupancy_pct += occupancyPct;
        bucketData.count += 1;
        seriesBuckets.set(bucket, bucketData);

        const roomData = roomTotals.get(room.id) || {
          room_id: room.id,
          room_label: room.room_no,
          building_code: campusBuilding.code,
          floor_id: room.floor_id,
          avg_occupancy: 0,
          peak_occupancy: 0,
          avg_kw: 0,
          idle_kw_sum: 0,
          idle_reading_count: 0,
          capacity,
          count: 0,
        };
        roomData.avg_occupancy += occupancy;
        roomData.peak_occupancy = Math.max(roomData.peak_occupancy, occupancy);
        roomData.avg_kw += energy;
        if (occupancy === 0) {
          roomData.idle_kw_sum += energy;
          roomData.idle_reading_count += 1;
        }
        roomData.count += 1;
        roomTotals.set(room.id, roomData);
      });

      const series = Array.from(seriesBuckets.entries())
        .sort(([a], [b]) => a - b)
        .map(([, item]) => {
          const roomAverages = Array.from(item.rooms.values());
          return {
            time_label: item.time_label,
            energy: roomAverages.reduce(
              (sum, room) => sum + room.energy / room.count,
              0
            ),
            occupancy: roomAverages.reduce(
              (sum, room) => sum + room.occupancy / room.count,
              0
            ),
            co2: item.co2 / item.count,
            temp: item.temp / item.count,
            occupancy_pct: item.occupancy_pct / item.count,
          };
        });
      const roomAverages = Array.from(roomTotals.values());
      const topRooms = roomAverages
        .map((item) => ({
          ...item,
          avg_kw: Number((item.avg_kw / item.count).toFixed(1)),
          average_occupancy: Number((item.avg_occupancy / item.count).toFixed(1)),
          util_pct: item.capacity
            ? Math.round((item.avg_occupancy / item.count / item.capacity) * 100)
            : 0,
          idle_kw: item.idle_reading_count
            ? Number((item.idle_kw_sum / item.idle_reading_count).toFixed(1))
            : 0,
          idle_pct: Math.round((item.idle_reading_count / item.count) * 100),
          idle_power_contribution_kw: Number((item.idle_kw_sum / item.count).toFixed(2)),
        }))
        .sort((a, b) => b.util_pct - a.util_pct)
        .slice(0, 10);
      const idleWasteRooms = Array.from(roomTotals.values())
        .filter((item) => item.idle_reading_count > 0)
        .map((item) => ({
          ...item,
          avg_kw: Number((item.avg_kw / item.count).toFixed(1)),
          idle_kw: Number((item.idle_kw_sum / item.idle_reading_count).toFixed(1)),
          idle_pct: Math.round((item.idle_reading_count / item.count) * 100),
        }))
        .filter((item) => item.idle_kw >= 0.5)
        .sort((a, b) => b.idle_kw - a.idle_kw)
        .slice(0, 5);
      const idleHotspotCount = roomAverages.filter(
        (item) =>
          item.idle_reading_count > 0 &&
          item.idle_kw_sum / item.idle_reading_count >= 0.5
      ).length;
      const comparisonByCode = new Map(
        buildings
          .filter((item) => scopedBuildingIds.has(item.id))
          .map((item) => [
            item.code,
            {
              building_code: item.code,
              building_name: item.name || item.code,
              total_power_kw: 0,
              avg_occupancy: 0,
              utilization_sum: 0,
              rooms_with_data: 0,
              idle_power_kw: 0,
              active_alerts: 0,
            },
          ])
      );
      roomAverages.forEach((room) => {
        const building = comparisonByCode.get(room.building_code);
        if (!building) return;
        building.total_power_kw += room.avg_kw / room.count;
        building.avg_occupancy += room.avg_occupancy / room.count;
        building.utilization_sum += room.capacity
          ? ((room.avg_occupancy / room.count) / room.capacity) * 100
          : 0;
        building.rooms_with_data += 1;
        building.idle_power_kw += room.idle_kw_sum / room.count;
      });
      activeAlertRows.forEach((alert) => {
        const room = roomById.get(alert.room_id);
        const floor = room ? floorById.get(room.floor_id) : null;
        const campusBuilding = floor ? buildingById.get(floor.building_id) : null;
        const building = campusBuilding
          ? comparisonByCode.get(campusBuilding.code)
          : null;
        if (building) building.active_alerts += 1;
      });
      const buildingComparison = Array.from(comparisonByCode.values())
        .map((item) => ({
          ...item,
          avg_kw: item.total_power_kw.toFixed(1),
          total_power_kw: Number(item.total_power_kw.toFixed(1)),
          avg_occupancy: Number(item.avg_occupancy.toFixed(1)),
          avg_util_pct: item.rooms_with_data
            ? Math.round(item.utilization_sum / item.rooms_with_data)
            : 0,
          power_per_occupant: item.avg_occupancy
            ? Number((item.total_power_kw / item.avg_occupancy).toFixed(2))
            : null,
          idle_power_kw: Number(item.idle_power_kw.toFixed(1)),
        }))
        .sort((a, b) => b.total_power_kw - a.total_power_kw);
      const peak = series.reduce(
        (highest, item) => (item.energy > highest.energy ? item : highest),
        { energy: 0, time_label: '—' }
      );
      const totalOccupancyPct = series.length
        ? series.reduce((sum, item) => sum + item.occupancy_pct, 0) / series.length
        : 0;
      const averageOccupants = series.length
        ? series.reduce((sum, item) => sum + item.occupancy, 0) / series.length
        : 0;
      const avgPowerKw = series.length
        ? series.reduce((sum, item) => sum + item.energy, 0) / series.length
        : 0;
      const idlePowerKw = roomAverages.reduce(
        (sum, room) => sum + room.idle_kw_sum / room.count,
        0
      );
      const idleWastePct = avgPowerKw
        ? Math.min(100, (idlePowerKw / avgPowerKw) * 100)
        : 0;

      setAnalytics({
        series,
        peakKw: peak.energy,
        peakTime: peak.time_label,
        avgPowerKw,
        averageOccupants,
        avgOccupancyPct: Math.round(totalOccupancyPct),
        powerPerOccupant: averageOccupants ? avgPowerKw / averageOccupants : 0,
        idlePowerKw,
        idleWastePct,
        wasteRoomsCount: idleHotspotCount,
        topRooms,
        idleWasteRooms,
        buildingComparison,
      });
    } catch (err) {
      console.error('Analytics load error:', err);
      setErrorMessage(err.message || 'Failed to load analytics data from Supabase.');
    } finally {
      setIsLoading(false);
    }
  }, [
    buildings,
    floors,
    organizationId,
    rooms,
    selectedBuilding,
    selectedFloor,
    selectedRoom,
    timeRange,
  ]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    const scheduleLoad = () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(loadAnalytics, 2000);
    };
    const channel = supabase
      .channel('analytics-telemetry-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'telemetry_readings' },
        scheduleLoad
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'alerts' }, scheduleLoad)
      .subscribe();

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      supabase.removeChannel(channel);
    };
  }, [loadAnalytics]);

  const handleBuildingChange = (val) => {
    if (isBuildingLocked) return;
    setSelectedBuilding(val);
    setSelectedFloor('All');
    setSelectedRoom('All');
  };

  const handleFloorChange = (val) => {
    setSelectedFloor(val);
    setSelectedRoom('All');
  };

  const series = analytics.series;
  const plotLeft = 58;
  const plotRight = 845;
  const plotTop = 28;
  const plotBottom = 212;
  const plotHeight = plotBottom - plotTop;
  const metricConfig = {
    title: 'Campus Power Load vs. Occupancy',
    unit: 'kW',
    color: '#2563eb',
    gradStart: '#2563eb',
  };
  const maxPowerVal = useMemo(() => {
    if (!series.length) return 100;
    const rawMax = Math.max(...series.map((point) => Number(point.energy || 0)));
    return rawMax > 0 ? rawMax * 1.18 : 100;
  }, [series]);
  const maxOccupancyVal = useMemo(() => {
    const rawMax = series.length
      ? Math.max(...series.map((point) => Number(point.occupancy || 0)))
      : 0;
    return Math.max(1, Math.ceil(rawMax * 1.15));
  }, [series]);

  const pointsFormatted = useMemo(() => {
    return series.map((pt, idx) => {
      const x =
        series.length === 1
          ? (plotLeft + plotRight) / 2
          : plotLeft + (idx * (plotRight - plotLeft)) / (series.length - 1);
      const power = Number(pt.energy || 0);
      const occupancy = Number(pt.occupancy || 0);

      return {
        ...pt,
        x,
        y: plotBottom - (power / maxPowerVal) * plotHeight,
        occY: plotBottom - (occupancy / maxOccupancyVal) * plotHeight,
        power,
        occupancy,
      };
    });
  }, [series, maxPowerVal, maxOccupancyVal]);

  const primaryPath = useMemo(() => buildSmoothPath(pointsFormatted, 'y'), [pointsFormatted]);
  const occupancyPath = useMemo(() => buildSmoothPath(pointsFormatted, 'occY'), [pointsFormatted]);

  const areaPath =
    pointsFormatted.length > 1
      ? `${primaryPath} L ${pointsFormatted[pointsFormatted.length - 1].x} ${plotBottom} L ${pointsFormatted[0].x} ${plotBottom} Z`
      : '';

  const labelStep = Math.max(1, Math.ceil(pointsFormatted.length / 8));
  const hoveredPoint = hoveredIdx !== null ? pointsFormatted[hoveredIdx] : null;

  const insights = useMemo(() => {
    if (!analytics.series.length) return [];
    const topBuilding = analytics.buildingComparison[0];
    const buildingName =
      buildings.find((building) => building.code === topBuilding?.building_code)?.name ||
      topBuilding?.building_code;

    return [
      {
        label: 'Highest average load',
        value: topBuilding
          ? `${buildingName} · ${topBuilding.total_power_kw.toFixed(1)} kW`
          : 'Building loads are not available yet',
        detail: 'Ranked by combined room power across the selected period.',
        tone: 'blue',
      },
      {
        label: 'Peak campus demand',
        value: `${analytics.peakKw.toFixed(1)} kW · ${analytics.peakTime}`,
        detail: `Average load is ${analytics.avgPowerKw.toFixed(1)} kW over this period.`,
        tone: 'violet',
      },
      {
        label: 'Power in empty rooms',
        value: `${analytics.idlePowerKw.toFixed(1)} kW observed at zero occupancy`,
        detail: `${analytics.idleWastePct.toFixed(0)}% of average campus load · ${analytics.wasteRoomsCount} idle hotspots.`,
        tone: analytics.idlePowerKw > 0 ? 'amber' : 'emerald',
      },
    ];
  }, [analytics, buildings]);

  const scheduleBreakdown = useMemo(() => {
    let dayKwSum = 0;
    let dayCount = 0;
    let nightKwSum = 0;
    let nightCount = 0;
    let dayOccSum = 0;
    let nightOccSum = 0;

    series.forEach((pt) => {
      const timeStr = String(pt.time_label || '');
      const hourMatch = timeStr.match(/(\d{2}):00/);
      const hour = hourMatch ? parseInt(hourMatch[1], 10) : 12;
      const isAcademicHours = hour >= 9 && hour < 17;

      if (isAcademicHours) {
        dayKwSum += Number(pt.energy || 0);
        dayOccSum += Number(pt.occupancy_pct || 0);
        dayCount += 1;
      } else {
        nightKwSum += Number(pt.energy || 0);
        nightOccSum += Number(pt.occupancy_pct || 0);
        nightCount += 1;
      }
    });

    const avgDayKw = dayCount ? dayKwSum / dayCount : 0;
    const avgNightKw = nightCount ? nightKwSum / nightCount : 0;
    const avgDayOcc = dayCount ? Math.round(dayOccSum / dayCount) : 0;
    const avgNightOcc = nightCount ? Math.round(nightOccSum / nightCount) : 0;
    const maxBarKw = Math.max(avgDayKw, avgNightKw, 1);

    return {
      avgDayKw: avgDayKw.toFixed(1),
      avgNightKw: avgNightKw.toFixed(1),
      avgDayOcc,
      avgNightOcc,
      dayPctWidth: Math.round((avgDayKw / maxBarKw) * 100),
      nightPctWidth: Math.round((avgNightKw / maxBarKw) * 100),
      nightRatio:
        avgDayKw > 0 ? Math.min(100, Math.round((avgNightKw / avgDayKw) * 100)) : 0,
    };
  }, [series]);

  const donutSegments = useMemo(() => {
    const items = analytics.buildingComparison || [];
    const totalKw = items.reduce((sum, b) => sum + Number(b.avg_kw || 0), 0);
    const radius = 54;
    const circumference = 2 * Math.PI * radius;
    let cumulativeOffset = 0;

    const segments = items.map((b, index) => {
      const val = Number(b.avg_kw || 0);
      const pct = totalKw > 0 ? val / totalKw : 0;
      const dashArray = `${pct * circumference} ${circumference}`;
      const dashOffset = -cumulativeOffset;
      cumulativeOffset += pct * circumference;
      const meta = {
        hex: ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6'][index % 4],
        badge: 'bg-slate-100 text-slate-700 border-slate-200',
      };

      return {
        ...b,
        ...meta,
        label: buildings.find((building) => building.code === b.building_code)?.name ||
          b.building_code,
        pctDisplay: Math.round(pct * 100),
        dashArray,
        dashOffset,
      };
    });

    return { segments, totalKw: totalKw.toFixed(1), radius, circumference };
  }, [analytics.buildingComparison, buildings]);
  const peakDeltaPct = analytics.avgPowerKw
    ? Math.max(0, ((analytics.peakKw - analytics.avgPowerKw) / analytics.avgPowerKw) * 100)
    : 0;
  const peakStatus = peakDeltaPct > 50 ? 'rose' : peakDeltaPct > 25 ? 'amber' : 'blue';
  const occupancyStatus =
    analytics.avgOccupancyPct >= 85
      ? 'amber'
      : analytics.avgOccupancyPct > 0
      ? 'emerald'
      : 'slate';
  const efficiencyStatus =
    !analytics.averageOccupants
      ? 'slate'
      : analytics.powerPerOccupant > 3
      ? 'rose'
      : analytics.powerPerOccupant > 1.5
      ? 'amber'
      : 'emerald';
  const idleStatus =
    analytics.idlePowerKw > 10 ? 'rose' : analytics.idlePowerKw > 0 ? 'amber' : 'emerald';

  return (
    <div className="flex-1 p-4 sm:p-8 bg-slate-50 text-slate-900 overflow-y-auto h-full space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <span>CampusTwin</span>
          <span>/</span>
          <span className="text-slate-900 font-bold">Analytics</span>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <div className="relative">
            <select
              value={selectedBuilding}
              disabled={isBuildingLocked}
              onChange={(e) => handleBuildingChange(e.target.value)}
              className="appearance-none bg-white border border-slate-300 rounded-xl pl-3 pr-8 py-1.5 text-xs font-bold text-slate-800 outline-none shadow-sm cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
            >
              <option value="All">All buildings</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.code}>
                  {b.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>

          <span className="text-xs text-slate-600 font-mono font-semibold bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
            Updated {currentTime24 || '00:00:00'}
          </span>

          <button
            onClick={() => setActiveNav && setActiveNav('Alerts')}
            className="p-2 bg-white border border-slate-200 rounded-xl shadow-sm text-slate-600 hover:bg-slate-50 relative cursor-pointer"
            title="View active alerts"
          >
            <Bell className="w-4 h-4" />
          </button>

          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-xs border border-blue-200 uppercase">
            {getInitials(userName)}
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-[10px] sm:text-xs font-bold tracking-wider text-blue-600 uppercase mb-1">
            {organizationLabel}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Energy &amp; Occupancy Analytics
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-1">
            Interactive telemetry trends, 9-to-5 lecture utilization, and building load distribution.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative">
            <select
              value={selectedFloor}
              onChange={(e) => handleFloorChange(e.target.value)}
              className="appearance-none bg-white border border-slate-200 rounded-xl pl-3 pr-8 py-2 text-xs font-semibold text-slate-700 outline-none shadow-sm cursor-pointer"
            >
              <option value="All">All floors</option>
              {availableFloors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name || `Floor ${f.floor_number}`}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>

          <div className="relative">
            <select
              value={selectedRoom}
              onChange={(e) => setSelectedRoom(e.target.value)}
              className="appearance-none bg-white border border-slate-200 rounded-xl pl-3 pr-8 py-2 text-xs font-semibold text-slate-700 outline-none shadow-sm cursor-pointer"
            >
              <option value="All">All rooms</option>
              {availableRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  Room {r.room_no}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>

          <div className="relative">
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="appearance-none bg-white border border-slate-200 rounded-xl pl-3 pr-8 py-2 text-xs font-semibold text-slate-700 outline-none shadow-sm cursor-pointer"
            >
              {PERIOD_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.label}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>

          <button
            onClick={loadAnalytics}
            className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 shadow-sm cursor-pointer"
            title="Refresh analytics"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {errorMessage}
        </div>
      )}

      <AnalyticsInsights insights={insights} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AnalyticsKpi
          icon={Zap}
          label="Peak campus power"
          value={analytics.peakKw.toFixed(1)}
          unit="kW"
          subtitle={`${peakDeltaPct.toFixed(0)}% above the ${analytics.avgPowerKw.toFixed(1)} kW period average · ${analytics.peakTime}`}
          status={peakStatus}
          statusLabel={peakDeltaPct > 50 ? 'Large peak' : peakDeltaPct > 25 ? 'Elevated' : 'Steady'}
        />
        <AnalyticsKpi
          icon={Users}
          label="Average occupancy"
          value={analytics.avgOccupancyPct}
          unit="%"
          subtitle={`${analytics.averageOccupants.toFixed(1)} people average · 9–5 average ${scheduleBreakdown.avgDayOcc}%`}
          status={occupancyStatus}
          statusLabel={
            analytics.avgOccupancyPct >= 85
              ? 'Near capacity'
              : analytics.avgOccupancyPct > 0
              ? 'Utilized'
              : 'Low activity'
          }
        />
        <AnalyticsKpi
          icon={Building2}
          label="Power per occupant"
          value={analytics.averageOccupants ? analytics.powerPerOccupant.toFixed(2) : '—'}
          unit={analytics.averageOccupants ? 'kW/person' : ''}
          subtitle={`Average ${analytics.avgPowerKw.toFixed(1)} kW across ${analytics.averageOccupants.toFixed(1)} people`}
          status={efficiencyStatus}
          statusLabel={
            !analytics.averageOccupants
              ? 'No occupancy'
              : analytics.powerPerOccupant > 3
              ? 'High intensity'
              : analytics.powerPerOccupant > 1.5
              ? 'Review'
              : 'Efficient'
          }
        />
        <AnalyticsKpi
          icon={AlertTriangle}
          label="Idle-room power"
          value={analytics.idlePowerKw.toFixed(1)}
          unit="kW"
          subtitle={`${analytics.idleWastePct.toFixed(0)}% of average load · ${analytics.wasteRoomsCount} rooms with high idle draw`}
          status={idleStatus}
          statusLabel={analytics.idlePowerKw > 0 ? 'Review waste' : 'No idle load'}
        />
      </div>

      <AnalyticsChart
        metricConfig={metricConfig}
        pointsFormatted={pointsFormatted}
        isLoading={isLoading}
        rooms={rooms}
        plotBottom={plotBottom}
        plotHeight={plotHeight}
        plotLeft={plotLeft}
        plotRight={plotRight}
        plotTop={plotTop}
        maxPowerVal={maxPowerVal}
        maxOccupancyVal={maxOccupancyVal}
        areaPath={areaPath}
        occupancyPath={occupancyPath}
        primaryPath={primaryPath}
        hoveredPoint={hoveredPoint}
        hoveredIdx={hoveredIdx}
        setHoveredIdx={setHoveredIdx}
        labelStep={labelStep}
      />

      <AnalyticsDetails
        analytics={analytics}
        donutSegments={donutSegments}
        hoveredBuilding={hoveredBuilding}
        setHoveredBuilding={setHoveredBuilding}
        scheduleBreakdown={scheduleBreakdown}
        timeRange={timeRange}
      />
      <BuildingEfficiencyTable buildings={analytics.buildingComparison} />
      <IdleWasteHotspots
        rooms={analytics.idleWasteRooms}
        buildings={buildings}
        onOpenRoom={onOpenRoom}
      />
    </div>
  );
}