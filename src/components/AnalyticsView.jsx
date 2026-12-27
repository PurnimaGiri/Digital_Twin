import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Zap,
  Users,
  Building2,
  AlertTriangle,
  Bell,
  ChevronDown,
  SlidersHorizontal,
  RefreshCw,
  Wind,
  Thermometer,
  Clock,
  TrendingUp,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { fetchOrganizationCampus, fetchTelemetryReadings } from '../lib/organizationData';

const PERIOD_OPTIONS = [
  { label: 'Last 24 Hours', hours: 24 },
  { label: 'Last 7 Days', hours: 168 },
  { label: 'Last 30 Days', hours: 720 },
];

function buildSmoothPath(points, yKey = 'y') {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0][yKey]}`;

  let path = `M ${points[0].x} ${points[0][yKey]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cpx1 = p0.x + (p1.x - p0.x) * 0.4;
    const cpy1 = p0[yKey];
    const cpx2 = p0.x + (p1.x - p0.x) * 0.6;
    const cpy2 = p1[yKey];
    path += ` C ${cpx1} ${cpy1}, ${cpx2} ${cpy2}, ${p1.x} ${p1[yKey]}`;
  }
  return path;
}

export default function AnalyticsView({
  userName = 'User',
  assignedBuilding = 'All',
  setActiveNav,
  organizationId,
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

  const [showMainChartControls, setShowMainChartControls] = useState(true);
  const [showOccupancyOverlay, setShowOccupancyOverlay] = useState(true);
  const [chartMetricMode, setChartMetricMode] = useState('energy');
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [hoveredBuilding, setHoveredBuilding] = useState(null);

  const [analytics, setAnalytics] = useState({
    series: [],
    peakKw: 0,
    peakTime: '—',
    avgOccupancyPct: 0,
    mostUtilizedRoom: '—',
    mostUtilizedPct: 0,
    potentialWasteKwh: 0,
    wasteRoomsCount: 0,
    topRooms: [],
    buildingComparison: [],
  });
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
        setAnalytics({
          series: [],
          peakKw: 0,
          peakTime: '—',
          avgOccupancyPct: 0,
          mostUtilizedRoom: '—',
          mostUtilizedPct: 0,
          potentialWasteKwh: 0,
          wasteRoomsCount: 0,
          topRooms: [],
          buildingComparison: [],
        });
        return;
      }

      const start = new Date(Date.now() - period.hours * 60 * 60 * 1000);
      const readings = await fetchTelemetryReadings(
        scopedRooms.map((room) => room.id),
        { from: start.toISOString() }
      );
      const roomById = new Map(scopedRooms.map((room) => [room.id, room]));
      const floorById = new Map(floors.map((floor) => [floor.id, floor]));
      const buildingById = new Map(buildings.map((item) => [item.id, item]));
      const bucketMs = period.hours <= 24 ? 60 : period.hours <= 168 ? 360 : 1440;
      const seriesBuckets = new Map();
      const buildingTotals = new Map();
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
          energy: 0,
          co2: 0,
          temp: 0,
          occupancy_pct: 0,
          count: 0,
        };
        bucketData.energy += energy;
        bucketData.co2 += Number(reading.co2 || 0);
        bucketData.temp += Number(reading.temperature || 0);
        bucketData.occupancy_pct += occupancyPct;
        bucketData.count += 1;
        seriesBuckets.set(bucket, bucketData);

        const buildingData = buildingTotals.get(campusBuilding.id) || {
          building_code: campusBuilding.code,
          avg_kw: 0,
          avg_util_pct: 0,
          count: 0,
        };
        buildingData.avg_kw += energy;
        buildingData.avg_util_pct += occupancyPct;
        buildingData.count += 1;
        buildingTotals.set(campusBuilding.id, buildingData);

        const roomData = roomTotals.get(room.id) || {
          room_id: room.id,
          room_label: room.room_no,
          avg_occupancy: 0,
          peak_occupancy: 0,
          avg_kw: 0,
          waste_kwh: 0,
          capacity,
          count: 0,
        };
        roomData.avg_occupancy += occupancy;
        roomData.peak_occupancy = Math.max(roomData.peak_occupancy, occupancy);
        roomData.avg_kw += energy;
        if (occupancy === 0) roomData.waste_kwh += energy * (bucketMs / 60);
        roomData.count += 1;
        roomTotals.set(room.id, roomData);
      });

      const series = Array.from(seriesBuckets.entries())
        .sort(([a], [b]) => a - b)
        .map(([, item]) => ({
          time_label: item.time_label,
          energy: item.energy / item.count,
          co2: item.co2 / item.count,
          temp: item.temp / item.count,
          occupancy_pct: item.occupancy_pct / item.count,
        }));
      const buildingComparison = Array.from(buildingTotals.values()).map((item) => ({
        building_code: item.building_code,
        avg_kw: (item.avg_kw / item.count).toFixed(1),
        avg_util_pct: Math.round(item.avg_util_pct / item.count),
      }));
      const topRooms = Array.from(roomTotals.values())
        .map((item) => ({
          ...item,
          util_pct: item.capacity
            ? Math.round((item.avg_occupancy / item.count / item.capacity) * 100)
            : 0,
          waste_kwh: Number(item.waste_kwh.toFixed(1)),
        }))
        .sort((a, b) => b.util_pct - a.util_pct)
        .slice(0, 10);
      const peak = series.reduce(
        (highest, item) => (item.energy > highest.energy ? item : highest),
        { energy: 0, time_label: '—' }
      );
      const totalOccupancyPct = series.length
        ? series.reduce((sum, item) => sum + item.occupancy_pct, 0) / series.length
        : 0;
      const wasteRooms = topRooms.filter((item) => item.waste_kwh > 0.5).length;

      setAnalytics({
        series,
        peakKw: peak.energy,
        peakTime: peak.time_label,
        avgOccupancyPct: Math.round(totalOccupancyPct),
        mostUtilizedRoom: topRooms[0]?.room_label || '—',
        mostUtilizedPct: topRooms[0]?.util_pct || 0,
        potentialWasteKwh: topRooms.reduce((sum, item) => sum + item.waste_kwh, 0),
        wasteRoomsCount: wasteRooms,
        topRooms,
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
    const channel = supabase
      .channel('analytics-telemetry-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'telemetry_readings' },
        () => {
          if (debounceRef.current) clearTimeout(debounceRef.current);
          debounceRef.current = setTimeout(loadAnalytics, 2000);
        }
      )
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
    energy: {
      title: 'Energy Load & Campus Occupancy Dynamics',
      unit: 'kW',
      color: '#2563eb',
      gradStart: '#2563eb',
    },
    co2: {
      title: 'Classroom CO₂ Concentration vs. Occupancy',
      unit: 'ppm',
      color: '#0284c7',
      gradStart: '#0284c7',
    },
    temp: {
      title: 'Thermal Comfort Profile vs. Occupancy',
      unit: '°C',
      color: '#ea580c',
      gradStart: '#ea580c',
    },
  }[chartMetricMode];

  const maxPrimaryVal = useMemo(() => {
    if (!series.length) return 100;
    const rawMax = Math.max(...series.map((d) => Number(d[chartMetricMode] || 0)));
    return rawMax > 0 ? rawMax * 1.18 : 100;
  }, [series, chartMetricMode]);

  const pointsFormatted = useMemo(() => {
    return series.map((pt, idx) => {
      const x =
        series.length === 1
          ? (plotLeft + plotRight) / 2
          : plotLeft + (idx * (plotRight - plotLeft)) / (series.length - 1);
      const val = Number(pt[chartMetricMode] || 0);
      const occPct = Number(pt.occupancy_pct || 0);

      const y = plotBottom - (val / maxPrimaryVal) * plotHeight;
      const occY = plotBottom - (Math.min(100, occPct) / 100) * plotHeight;

      return {
        ...pt,
        x,
        y,
        occY,
        val,
        occPct,
      };
    });
  }, [series, chartMetricMode, maxPrimaryVal]);

  const primaryPath = useMemo(() => buildSmoothPath(pointsFormatted, 'y'), [pointsFormatted]);
  const occupancyPath = useMemo(() => buildSmoothPath(pointsFormatted, 'occY'), [pointsFormatted]);

  const areaPath =
    pointsFormatted.length > 1
      ? `${primaryPath} L ${pointsFormatted[pointsFormatted.length - 1].x} ${plotBottom} L ${pointsFormatted[0].x} ${plotBottom} Z`
      : '';

  const labelStep = Math.max(1, Math.ceil(pointsFormatted.length / 8));
  const hoveredPoint = hoveredIdx !== null ? pointsFormatted[hoveredIdx] : null;

  const scheduleBreakdown = useMemo(() => {
    let dayKwSum = 0;
    let dayCount = 0;
    let nightKwSum = 0;
    let nightCount = 0;
    let dayOccSum = 0;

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
        nightCount += 1;
      }
    });

    const avgDayKw = dayCount ? dayKwSum / dayCount : 0;
    const avgNightKw = nightCount ? nightKwSum / nightCount : 0;
    const avgDayOcc = dayCount ? Math.round(dayOccSum / dayCount) : 0;
    const maxBarKw = Math.max(avgDayKw, avgNightKw, 1);

    return {
      avgDayKw: avgDayKw.toFixed(1),
      avgNightKw: avgNightKw.toFixed(1),
      avgDayOcc,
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

  return (
    <div className="flex-1 p-4 sm:p-8 bg-slate-50 text-slate-900 overflow-y-auto h-full space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <span>CampusTwin</span>
          <span>/</span>
          <span className="text-slate-900 font-bold">Analytics</span>
        </div>

        <div className="flex items-center gap-3">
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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex items-start gap-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Peak consumption</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {analytics.peakKw.toFixed(1)}{' '}
              <span className="text-xs font-normal text-slate-500">kW</span>
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Peak window: {analytics.peakTime}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex items-start gap-4">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Average occupancy</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {analytics.avgOccupancyPct}{' '}
              <span className="text-xs font-normal text-slate-500">%</span>
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              9–5 lecture avg: {scheduleBreakdown.avgDayOcc}%
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex items-start gap-4">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Most utilized</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {analytics.mostUtilizedRoom}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {analytics.mostUtilizedPct}% average utilization
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex items-start gap-4">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Unoccupied waste</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {analytics.potentialWasteKwh.toFixed(1)}{' '}
              <span className="text-xs font-normal text-slate-500">kWh</span>
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {analytics.wasteRoomsCount} rooms with idle load
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              <h2 className="text-base font-bold text-slate-900">{metricConfig.title}</h2>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500 mt-1">
              <span className="flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: metricConfig.color }}
                />
                Primary ({metricConfig.unit})
              </span>
              {showOccupancyOverlay && (
                <span className="flex items-center gap-1.5">
                  <span className="w-4 border-t-2 border-dashed border-emerald-500" />
                  Seat Occupancy (%)
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {showMainChartControls && (
              <>
                <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setChartMetricMode('energy')}
                    className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition ${
                      chartMetricMode === 'energy'
                        ? 'bg-white text-blue-600 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Energy
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMetricMode('co2')}
                    className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition ${
                      chartMetricMode === 'co2'
                        ? 'bg-white text-sky-600 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    <Wind className="w-3.5 h-3.5" />
                    CO₂
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMetricMode('temp')}
                    className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition ${
                      chartMetricMode === 'temp'
                        ? 'bg-white text-orange-600 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    <Thermometer className="w-3.5 h-3.5" />
                    Temp
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowOccupancyOverlay(!showOccupancyOverlay)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                    showOccupancyOverlay
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  Occupancy %
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowMainChartControls(!showMainChartControls)}
              className={`p-2 border rounded-xl transition cursor-pointer ${
                showMainChartControls
                  ? 'bg-blue-50 border-blue-200 text-blue-600'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
              title="Toggle chart controls"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative w-full h-72 pt-2 select-none">
          {isLoading && !pointsFormatted.length ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400 gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
              Aggregating telemetry history...
            </div>
          ) : !pointsFormatted.length ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              {rooms.length === 0 ? 'No rooms yet' : 'No telemetry yet'}
            </div>
          ) : (
            <svg className="w-full h-full overflow-visible" viewBox="0 0 900 245">
              <defs>
                <linearGradient id="analyticsAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={metricConfig.gradStart} stopOpacity="0.22" />
                  <stop offset="100%" stopColor={metricConfig.gradStart} stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                const yPos = plotBottom - ratio * plotHeight;
                const leftLabel = Math.round(maxPrimaryVal * ratio);
                const rightLabel = Math.round(100 * ratio);
                return (
                  <g key={i}>
                    <line
                      x1={plotLeft}
                      y1={yPos}
                      x2={plotRight}
                      y2={yPos}
                      stroke={i === 0 ? '#cbd5e1' : '#f1f5f9'}
                      strokeDasharray={i === 0 ? undefined : '4 4'}
                      strokeWidth={i === 0 ? '1.5' : '1'}
                    />
                    <text
                      x={plotLeft - 10}
                      y={yPos + 3.5}
                      fontSize="10"
                      fill="#64748b"
                      textAnchor="end"
                    >
                      {leftLabel}
                    </text>
                    {showOccupancyOverlay && (
                      <text
                        x={plotRight + 10}
                        y={yPos + 3.5}
                        fontSize="10"
                        fill="#10b981"
                        textAnchor="start"
                      >
                        {rightLabel}%
                      </text>
                    )}
                  </g>
                );
              })}

              {areaPath && <path d={areaPath} fill="url(#analyticsAreaGrad)" />}

              {showOccupancyOverlay && occupancyPath && (
                <path
                  d={occupancyPath}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.2"
                  strokeDasharray="6 4"
                />
              )}

              {primaryPath && (
                <path
                  d={primaryPath}
                  fill="none"
                  stroke={metricConfig.color}
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              )}

              {hoveredPoint && (
                <line
                  x1={hoveredPoint.x}
                  y1={plotTop}
                  x2={hoveredPoint.x}
                  y2={plotBottom}
                  stroke="#94a3b8"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              )}

              {pointsFormatted.map((pt, idx) => {
                const isHovered = hoveredIdx === idx;
                const colWidth =
                  pointsFormatted.length > 1
                    ? (plotRight - plotLeft) / pointsFormatted.length
                    : 60;

                return (
                  <g
                    key={idx}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={pt.x - colWidth / 2}
                      y={plotTop}
                      width={colWidth}
                      height={plotHeight + 25}
                      fill="transparent"
                    />

                    {showOccupancyOverlay && (
                      <circle
                        cx={pt.x}
                        cy={pt.occY}
                        r={isHovered ? '5' : '2.5'}
                        fill="#10b981"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                    )}

                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? '6.5' : '3.5'}
                      fill="#ffffff"
                      stroke={metricConfig.color}
                      strokeWidth={isHovered ? '3' : '2.2'}
                    />

                    {idx % labelStep === 0 && (
                      <text
                        x={pt.x}
                        y={plotBottom + 20}
                        fontSize="10"
                        fontWeight={isHovered ? '700' : '500'}
                        fill={isHovered ? '#0f172a' : '#64748b'}
                        textAnchor="middle"
                      >
                        {pt.time_label}
                      </text>
                    )}
                  </g>
                );
              })}

              {hoveredPoint && (() => {
                const boxW = 185;
                const boxH = 74;
                const tooltipX =
                  hoveredPoint.x + boxW + 20 > plotRight
                    ? hoveredPoint.x - boxW - 14
                    : hoveredPoint.x + 14;
                const tooltipY = Math.max(plotTop, Math.min(hoveredPoint.y - 20, plotBottom - boxH));

                return (
                  <g transform={`translate(${tooltipX}, ${tooltipY})`} style={{ pointerEvents: 'none' }}>
                    <rect
                      width={boxW}
                      height={boxH}
                      rx="10"
                      fill="#0f172a"
                      fillOpacity="0.95"
                    />
                    <text x="12" y="19" fontSize="10" fontWeight="700" fill="#94a3b8">
                      {hoveredPoint.time_label} IST
                    </text>
                    <text x="12" y="37" fontSize="12" fontWeight="700" fill="#ffffff">
                      {metricConfig.unit === 'kW'
                        ? `Power: ${hoveredPoint.energy} kW`
                        : metricConfig.unit === 'ppm'
                        ? `CO₂: ${hoveredPoint.co2} ppm`
                        : `Temp: ${hoveredPoint.temp} °C`}
                    </text>
                    <text x="12" y="53" fontSize="11" fontWeight="600" fill="#34d399">
                      Occupancy: {hoveredPoint.occPct}% ({hoveredPoint.occupancy} pax)
                    </text>
                    <text x="12" y="67" fontSize="10" fill="#cbd5e1">
                      CO₂ {hoveredPoint.co2} ppm · {hoveredPoint.temp}°C
                    </text>
                  </g>
                );
              })()}
            </svg>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Building Energy Load Share
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Proportional average kW draw across campus buildings
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-around gap-6 my-4">
            <div className="relative w-40 h-40 shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 140 140">
                <circle
                  cx="70"
                  cy="70"
                  r={donutSegments.radius}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="18"
                />
                {donutSegments.segments.map((seg) => (
                  <circle
                    key={seg.building_code}
                    cx="70"
                    cy="70"
                    r={donutSegments.radius}
                    fill="none"
                    stroke={seg.hex}
                    strokeWidth={hoveredBuilding === seg.building_code ? '22' : '18'}
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                    className="transition-all duration-200 cursor-pointer"
                    onMouseEnter={() => setHoveredBuilding(seg.building_code)}
                    onMouseLeave={() => setHoveredBuilding(null)}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-[10px] font-bold uppercase text-slate-400">
                  {donutSegments.segments.find(
                    (segment) => segment.building_code === hoveredBuilding
                  )?.label || 'Combined'}
                </span>
                <span className="text-lg font-extrabold text-slate-900">
                  {hoveredBuilding
                    ? `${
                        donutSegments.segments.find((s) => s.building_code === hoveredBuilding)
                          ?.avg_kw || 0
                      } kW`
                    : `${donutSegments.totalKw} kW`}
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3">
              {donutSegments.segments.length === 0 ? (
                <p className="text-xs text-slate-400">No building load data available.</p>
              ) : (
                donutSegments.segments.map((seg) => (
                  <div
                    key={seg.building_code}
                    onMouseEnter={() => setHoveredBuilding(seg.building_code)}
                    onMouseLeave={() => setHoveredBuilding(null)}
                    className={`p-2.5 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                      hoveredBuilding === seg.building_code
                        ? 'bg-slate-50 border-slate-300'
                        : 'border-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: seg.hex }}
                      />
                      <div>
                        <p className="text-xs font-bold text-slate-800">{seg.label}</p>
                        <p className="text-[11px] text-slate-400">
                          {seg.avg_util_pct}% avg seat occupancy
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-slate-900">{seg.avg_kw} kW</p>
                      <p className="text-[11px] font-semibold text-slate-500">
                        {seg.pctDisplay}% share
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                9-to-5 Academic vs. After-Hours Load Profile
              </h3>
              <Clock className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Comparing daytime lecture operations (09:00–17:00 IST) against standby hours
            </p>
          </div>

          <div className="space-y-5 my-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">
                  Daytime Academic Hours (9:00 AM – 5:00 PM)
                </span>
                <span className="font-bold text-blue-600">
                  {scheduleBreakdown.avgDayKw} kW avg · {scheduleBreakdown.avgDayOcc}% occupied
                </span>
              </div>
              <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden p-0.5">
                <div
                  className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-full transition-all duration-500"
                  style={{ width: `${scheduleBreakdown.dayPctWidth}%` }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">
                  After-Hours Standby (5:00 PM – 9:00 AM)
                </span>
                <span className="font-bold text-amber-600">
                  {scheduleBreakdown.avgNightKw} kW avg · 0% occupied
                </span>
              </div>
              <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden p-0.5">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full transition-all duration-500"
                  style={{ width: `${scheduleBreakdown.nightPctWidth}%` }}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">
                After-hours base load ratio vs. daytime peak:
              </span>
              <span className="font-extrabold text-slate-900">
                {scheduleBreakdown.nightRatio}% of daytime load
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Classroom Utilization &amp; Idle Load Leaderboard
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Top active classrooms ranked by occupancy efficiency across {timeRange.toLowerCase()}
            </p>
          </div>
          <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-3 py-1 rounded-full self-start sm:self-auto">
            Showing top {analytics.topRooms.length} rooms
          </span>
        </div>

        {analytics.topRooms.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">No room ranking data available yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {analytics.topRooms.map((r, idx) => {
              const util = Math.min(100, Number(r.util_pct || 0));
              const hasWaste = Number(r.waste_kwh || 0) > 0.5;
              return (
                <div
                  key={r.room_id}
                  className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/40 hover:bg-white transition space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center">
                        #{idx + 1}
                      </span>
                      <span className="font-bold text-sm text-slate-900">{r.room_label}</span>
                    </div>
                    <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                      {util}% util
                    </span>
                  </div>

                  <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                      style={{ width: `${util}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                    <span>Avg load: {r.avg_kw} kW</span>
                    {hasWaste ? (
                      <span className="text-amber-600 font-semibold">
                        Idle waste: {r.waste_kwh} kWh
                      </span>
                    ) : (
                      <span className="text-slate-400">Optimal standby</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}