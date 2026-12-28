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
import { AnalyticsChart, AnalyticsDetails } from './analytics/AnalyticsPanels';
import { buildSmoothPath, PERIOD_OPTIONS } from './analytics/analyticsHelpers';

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

      <AnalyticsChart
        metricConfig={metricConfig}
        showOccupancyOverlay={showOccupancyOverlay}
        showMainChartControls={showMainChartControls}
        setChartMetricMode={setChartMetricMode}
        chartMetricMode={chartMetricMode}
        setShowOccupancyOverlay={setShowOccupancyOverlay}
        setShowMainChartControls={setShowMainChartControls}
        pointsFormatted={pointsFormatted}
        isLoading={isLoading}
        rooms={rooms}
        plotBottom={plotBottom}
        plotHeight={plotHeight}
        plotLeft={plotLeft}
        plotRight={plotRight}
        plotTop={plotTop}
        maxPrimaryVal={maxPrimaryVal}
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
    </div>
  );
}