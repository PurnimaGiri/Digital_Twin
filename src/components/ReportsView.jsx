import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FileText,
  Bell,
  ChevronDown,
  Eye,
  Download,
  Printer,
  RefreshCw,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  Search,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchOrganizationCampus, fetchTelemetryReadings } from '../lib/organizationData';

const REPORT_TYPE_DAYS = {
  'Daily Energy Report': 1,
  'Weekly Summary Report': 7,
  'Monthly Environmental Audit': 30,
  'Occupancy vs Power Correlation': 7,
};

function getTodayIST() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

export default function ReportsView({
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
  const [reportType, setReportType] = useState('Daily Energy Report');
  const [building, setBuilding] = useState(
    isBuildingLocked ? assignedBuilding : 'All'
  );
  const [dateRange, setDateRange] = useState(getTodayIST);
  const [grouping, setGrouping] = useState('Hourly');
  const [isPreviewed, setIsPreviewed] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentTime24, setCurrentTime24] = useState('');

  const [reportData, setReportData] = useState({
    totalEnergyKwh: 0,
    avgPowerKw: 0,
    avgOccupants: 0,
    totalCapacity: 0,
    avgOccupancyPct: 0,
    anomalyCount: 0,
    efficiencyScore: 100,
    totalWasteKwh: 0,
    rooms: [],
  });

  useEffect(() => {
    if (isBuildingLocked) {
      setBuilding(assignedBuilding);
    }
  }, [assignedBuilding, isBuildingLocked]);

  useEffect(() => {
    if (
      !isBuildingLocked &&
      building !== 'All' &&
      !buildings.some((campusBuilding) => campusBuilding.code === building)
    ) {
      setBuilding('All');
    }
  }, [building, buildings, isBuildingLocked]);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentTime24(
        now.toLocaleTimeString([], {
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

  useEffect(() => {
    async function loadBuildings() {
      try {
        const campus = await fetchOrganizationCampus(organizationId);
        setBuildings(campus.buildings);
        setFloors(campus.floors);
        setRooms(campus.rooms);
      } catch (error) {
        console.error('Failed to load report organization buildings:', error);
        setErrorMessage(error.message || 'Unable to load organization buildings.');
      }
    }
    loadBuildings();
  }, [campusRevision, organizationId]);

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  const fetchAuditReport = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage('');

      const days = REPORT_TYPE_DAYS[reportType] || 1;
      const selectedBuildingIds = new Set(
        buildings
          .filter((campusBuilding) =>
            building === 'All' ? true : campusBuilding.code === building
          )
          .map((campusBuilding) => campusBuilding.id)
      );
      const selectedFloorIds = new Set(
        floors
          .filter((floor) => selectedBuildingIds.has(floor.building_id))
          .map((floor) => floor.id)
      );
      const scopedRooms = rooms.filter((room) => selectedFloorIds.has(room.floor_id));

      if (!organizationId || scopedRooms.length === 0) {
        setReportData({
          totalEnergyKwh: 0,
          avgPowerKw: 0,
          avgOccupants: 0,
          totalCapacity: 0,
          avgOccupancyPct: 0,
          anomalyCount: 0,
          efficiencyScore: 100,
          totalWasteKwh: 0,
          rooms: [],
        });
        return;
      }

      const toDate = new Date(`${dateRange}T00:00:00+05:30`);
      toDate.setUTCDate(toDate.getUTCDate() + 1);
      const fromDate = new Date(toDate);
      fromDate.setUTCDate(fromDate.getUTCDate() - days);
      const readings = await fetchTelemetryReadings(
        scopedRooms.map((room) => room.id),
        { from: fromDate.toISOString(), to: toDate.toISOString() }
      );
      const floorById = new Map(floors.map((floor) => [floor.id, floor]));
      const buildingById = new Map(buildings.map((item) => [item.id, item]));
      const readingsByRoom = new Map();
      readings.forEach((reading) => {
        const list = readingsByRoom.get(reading.room_id) || [];
        list.push(reading);
        readingsByRoom.set(reading.room_id, list);
      });

      const roomReports = scopedRooms.map((room) => {
        const roomReadings = readingsByRoom.get(room.id) || [];
        const average = (field) =>
          roomReadings.length
            ? roomReadings.reduce((sum, item) => sum + Number(item[field] || 0), 0) /
              roomReadings.length
            : 0;
        const occupancy = average('occupancy');
        const powerKw = average('energy_kw');
        const tempC = average('temperature');
        const co2Ppm = roomReadings.reduce(
          (peak, item) => Math.max(peak, Number(item.co2 || 0)),
          0
        );
        const idleWaste = occupancy === 0 && powerKw > 1.5;
        const status =
          roomReadings.length === 0
            ? 'No Telemetry'
            : co2Ppm > 1200
            ? 'Critical CO₂'
            : idleWaste
            ? 'Idle Waste'
            : 'Optimal Performance';
        const floor = floorById.get(room.floor_id);
        const campusBuilding = floor ? buildingById.get(floor.building_id) : null;
        const efficiencyNum = status === 'Critical CO₂' ? 65 : idleWaste ? 75 : 95;

        return {
          roomId: room.id,
          room: room.room_no,
          floor: floor?.name || '',
          building: campusBuilding?.name || '',
          occupants: Number(occupancy.toFixed(1)),
          peakOccupants: roomReadings.reduce(
            (peak, item) => Math.max(peak, Number(item.occupancy || 0)),
            0
          ),
          capacity: Number(room.capacity || 0),
          powerKw: Number(powerKw.toFixed(2)),
          energyKwh: Number((powerKw * days * 24).toFixed(2)),
          tempC: Number(tempC.toFixed(1)),
          co2Ppm,
          status,
          efficiencyNum,
          efficiency: `${efficiencyNum}%`,
          action:
            status === 'Critical CO₂'
              ? 'Review ventilation and air quality.'
              : idleWaste
              ? 'Check HVAC and lighting while unoccupied.'
              : roomReadings.length
              ? 'Continue monitoring.'
              : 'No telemetry readings recorded in this period.',
          wasteKwh: idleWaste ? Number((powerKw * days * 24).toFixed(2)) : 0,
        };
      });
      const reportingRooms = roomReports.filter((item) => item.status !== 'No Telemetry');
      const totalCapacity = roomReports.reduce((sum, item) => sum + item.capacity, 0);
      const avgOccupants = reportingRooms.reduce((sum, item) => sum + item.occupants, 0);
      const totalEnergyKwh = reportingRooms.reduce((sum, item) => sum + item.energyKwh, 0);
      const anomalyCount = roomReports.filter(
        (item) => !['Optimal Performance', 'No Telemetry'].includes(item.status)
      ).length;

      setReportData({
        totalEnergyKwh: Number(totalEnergyKwh.toFixed(2)),
        avgPowerKw: Number((totalEnergyKwh / (days * 24)).toFixed(2)),
        avgOccupants: Number(avgOccupants.toFixed(1)),
        totalCapacity,
        avgOccupancyPct: totalCapacity
          ? Number(((avgOccupants / totalCapacity) * 100).toFixed(1))
          : 0,
        anomalyCount,
        efficiencyScore: reportingRooms.length
          ? Math.round(
              reportingRooms.reduce((sum, item) => sum + item.efficiencyNum, 0) /
                reportingRooms.length
            )
          : 100,
        totalWasteKwh: Number(
          roomReports.reduce((sum, item) => sum + item.wasteKwh, 0).toFixed(2)
        ),
        rooms: roomReports,
      });
    } catch (err) {
      console.error('Report generation error:', err);
      setErrorMessage(err.message || 'Unable to fetch report data from Supabase.');
    } finally {
      setIsLoading(false);
    }
  }, [building, buildings, dateRange, floors, organizationId, reportType, rooms]);

  useEffect(() => {
    fetchAuditReport();
  }, [fetchAuditReport]);

  const handleReportTypeChange = (nextType) => {
    setReportType(nextType);
    if (nextType === 'Daily Energy Report') setGrouping('Hourly');
    else if (nextType === 'Weekly Summary Report') setGrouping('Daily');
    else if (nextType === 'Monthly Environmental Audit') setGrouping('Weekly');
  };

  const handleBuildingChange = (nextVal) => {
    if (isBuildingLocked) return;
    setBuilding(nextVal);
  };

  const handlePreview = (e) => {
    e.preventDefault();
    setIsPreviewed(true);
    fetchAuditReport();
  };

  const selectedBuildingLabel = useMemo(() => {
    if (building === 'All') return 'All Campus Buildings';
    const found = buildings.find((b) => b.code === building);
    return found ? found.name : building;
  }, [building, buildings]);

  const filteredRooms = useMemo(() => {
    return reportData.rooms.filter((item) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        item.room.toLowerCase().includes(q) ||
        item.building.toLowerCase().includes(q) ||
        item.floor.toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q);

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'anomalies' &&
          item.status !== 'Optimal Performance' &&
          item.status !== 'No Telemetry') ||
        (statusFilter === 'optimal' && item.status === 'Optimal Performance');

      return matchesSearch && matchesStatus;
    });
  }, [reportData.rooms, searchQuery, statusFilter]);

  const exportCSV = () => {
    const headers = [
      'Building',
      'Floor',
      'Room',
      'Avg Occupants',
      'Peak Occupants',
      'Capacity',
      'Avg Power (kW)',
      'Total Energy (kWh)',
      'Avg Temp (C)',
      'Peak CO2 (ppm)',
      'Status',
      'Efficiency',
      'Recommended Action',
    ];

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const csvLines = [
      headers.join(','),
      ...filteredRooms.map((r) =>
        [
          r.building,
          r.floor,
          r.room,
          r.occupants,
          r.peakOccupants,
          r.capacity,
          r.powerKw,
          r.energyKwh,
          r.tempC,
          r.co2Ppm,
          r.status,
          r.efficiency,
          r.action,
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `${reportType.replace(/\s+/g, '_')}_${building}_${dateRange}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportPDF = async () => {
    try {
      const jsPDFModule = await import('jspdf');
      const autoTableModule = await import('jspdf-autotable');

      const jsPDF = jsPDFModule.default || jsPDFModule.jsPDF;
      const autoTable = autoTableModule.default || autoTableModule;

      const doc = new jsPDF('l', 'mm', 'a4');
      const todayStr = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });

      doc.setFillColor(11, 23, 39);
      doc.rect(0, 0, 297, 26, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('CampusTwin EnergyMind — Telemetry & Performance Audit Report', 14, 12);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(148, 163, 184);
      doc.text(`${organizationLabel} • SUSTAINABILITY & FACILITY AUDIT`, 14, 20);

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.text(`Generated: ${todayStr} ${currentTime24 || ''}`, 283, 20, { align: 'right' });

      doc.setTextColor(15, 23, 42);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text(`${reportType} (${selectedBuildingLabel})`, 14, 35);

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Ending Date: ${dateRange}   |   Window: ${
          REPORT_TYPE_DAYS[reportType] || 1
        } Day(s) (${grouping})   |   Facility Admin: ${userName}`,
        14,
        41
      );

      doc.setDrawColor(226, 232, 240);
      doc.line(14, 45, 283, 45);

      doc.setFillColor(248, 250, 252);
      doc.rect(14, 49, 62, 16, 'F');
      doc.rect(82, 49, 62, 16, 'F');
      doc.rect(150, 49, 62, 16, 'F');
      doc.rect(218, 49, 65, 16, 'F');

      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text('Avg Power / Total Energy', 18, 54);
      doc.text('Average Occupancy', 86, 54);
      doc.text('Identified Anomalies', 154, 54);
      doc.text('Campus Efficiency Score', 222, 54);

      doc.setFontSize(9.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(
        `${reportData.avgPowerKw.toFixed(1)} kW / ${reportData.totalEnergyKwh.toLocaleString()} kWh`,
        18,
        61
      );
      doc.text(
        `${reportData.avgOccupants} / ${reportData.totalCapacity} pax (${reportData.avgOccupancyPct}%)`,
        86,
        61
      );
      doc.setTextColor(
        reportData.anomalyCount > 0 ? 220 : 16,
        reportData.anomalyCount > 0 ? 38 : 185,
        reportData.anomalyCount > 0 ? 38 : 129
      );
      doc.text(
        `${reportData.anomalyCount} Issue(s) · ${reportData.totalWasteKwh} kWh idle`,
        154,
        61
      );
      doc.setTextColor(16, 185, 129);
      doc.text(`${reportData.efficiencyScore} / 100`, 222, 61);

      const headers = [
        [
          'Building Block',
          'Floor',
          'Room',
          'Avg / Peak Occ',
          'Avg kW (kWh)',
          'Avg Temp',
          'Peak CO₂',
          'Operating Status',
          'Score',
          'Recommended Action Plan',
        ],
      ];

      const rows = filteredRooms.map((row) => [
        row.building,
        row.floor,
        row.room,
        `${row.occupants} (pk ${row.peakOccupants}) / ${row.capacity}`,
        `${row.powerKw} kW (${row.energyKwh})`,
        `${row.tempC} °C`,
        `${row.co2Ppm} ppm`,
        row.status,
        row.efficiency,
        row.action,
      ]);

      autoTable(doc, {
        startY: 70,
        head: headers,
        body: rows,
        theme: 'grid',
        headStyles: {
          fillColor: [11, 23, 39],
          textColor: [255, 255, 255],
          fontSize: 7.5,
          fontStyle: 'bold',
        },
        bodyStyles: {
          fontSize: 7,
          textColor: [51, 65, 85],
        },
        columnStyles: {
          0: { cellWidth: 28 },
          1: { cellWidth: 20 },
          2: { cellWidth: 24 },
          3: { cellWidth: 28 },
          4: { cellWidth: 26 },
          5: { cellWidth: 16 },
          6: { cellWidth: 18 },
          7: { cellWidth: 34 },
          8: { cellWidth: 14 },
          9: { cellWidth: 61 },
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        margin: { left: 14, right: 14 },
      });

      doc.save(`${reportType.replace(/\s+/g, '_')}_${building}_${dateRange}.pdf`);
    } catch (err) {
      console.error('PDF generation error:', err);
      window.print();
    }
  };

  return (
    <div className="flex-1 p-4 sm:p-8 bg-slate-50 text-slate-900 overflow-y-auto h-full space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <span>CampusTwin</span>
          <span>/</span>
          <span className="text-slate-900 font-bold">Reports</span>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <select
              value={building}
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
            {reportData.anomalyCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-red-500 absolute top-1.5 right-1.5" />
            )}
          </button>

          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-xs border border-blue-200 uppercase">
            {getInitials(userName)}
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[10px] sm:text-xs font-bold tracking-wider text-blue-600 uppercase mb-1">
            {organizationLabel}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Building Performance Reports
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-1">
            Generate live Supabase-backed energy summaries, environmental audits, and compliance exports.
          </p>
        </div>

        <button
          onClick={fetchAuditReport}
          className="flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold py-2.5 px-4 rounded-xl text-xs transition cursor-pointer shadow-sm self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-blue-600' : ''}`} />
          Sync latest telemetry
        </button>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">Configure audit report</h2>
            <p className="text-xs text-slate-400 mt-1">
              Select scope, reporting date, and aggregation interval.
            </p>
          </div>

          <form onSubmit={handlePreview} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Report type
              </label>
              <div className="relative">
                <select
                  value={reportType}
                  onChange={(e) => handleReportTypeChange(e.target.value)}
                  className="w-full appearance-none bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 transition shadow-sm cursor-pointer"
                >
                  <option value="Daily Energy Report">Daily Energy Report (24h)</option>
                  <option value="Weekly Summary Report">Weekly Summary Report (7d)</option>
                  <option value="Monthly Environmental Audit">
                    Monthly Environmental Audit (30d)
                  </option>
                  <option value="Occupancy vs Power Correlation">
                    Occupancy vs Power Correlation (7d)
                  </option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-3 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Building</label>
              <div className="relative">
                <select
                  value={building}
                  disabled={isBuildingLocked}
                  onChange={(e) => handleBuildingChange(e.target.value)}
                  className="w-full appearance-none bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 transition shadow-sm cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
                >
                  <option value="All">All buildings</option>
                  {buildings.map((b) => (
                    <option key={b.id} value={b.code}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-3 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Report ending date (IST)
              </label>
              <input
                type="date"
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 transition shadow-sm cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Grouping</label>
              <div className="relative">
                <select
                  value={grouping}
                  onChange={(e) => setGrouping(e.target.value)}
                  className="w-full appearance-none bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 transition shadow-sm cursor-pointer"
                >
                  <option value="Hourly">Hourly</option>
                  <option value="Daily">Daily</option>
                  <option value="Weekly">Weekly</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-3 pointer-events-none" />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-xl text-xs transition cursor-pointer shadow-sm shadow-blue-500/20 disabled:opacity-60"
            >
              <Eye className="w-4 h-4" />
              {isLoading ? 'Generating audit...' : 'Generate live preview'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 min-h-[480px]">
          {!isPreviewed ? (
            <div className="h-full min-h-[380px] flex flex-col justify-center items-center text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                <FileText className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-700">
                Your report preview will appear here
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                Configure scope options on the left and click Generate live preview.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">
                    {selectedBuildingLabel} • {grouping} BREAKDOWN
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 mt-0.5">{reportType}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Period Ending: {dateRange} ({REPORT_TYPE_DAYS[reportType] || 1} day window ·{' '}
                    {reportData.rooms.length} rooms audited)
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => window.print()}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print
                  </button>
                  <button
                    onClick={exportCSV}
                    disabled={!filteredRooms.length}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> CSV
                  </button>
                  <button
                    onClick={exportPDF}
                    disabled={!filteredRooms.length}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-semibold hover:bg-blue-700 transition cursor-pointer shadow-sm shadow-blue-500/20 disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" /> Export PDF
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[11px] font-semibold text-slate-500">Total Energy Consumed</p>
                  <p className="text-lg font-bold text-slate-900 mt-1">
                    {reportData.totalEnergyKwh.toLocaleString()} kWh
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Avg load: {reportData.avgPowerKw.toFixed(1)} kW
                  </p>
                </div>

                {reportData.rooms.length === 0 && (
                  <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center text-sm text-slate-500">
                    No rooms yet
                  </p>
                )}
                {reportData.rooms.length > 0 &&
                  reportData.rooms.every((item) => item.status === 'No Telemetry') && (
                    <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center text-sm text-slate-500">
                      No telemetry yet
                    </p>
                  )}

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[11px] font-semibold text-slate-500">Average Occupancy</p>
                  <p className="text-lg font-bold text-slate-900 mt-1">
                    {reportData.avgOccupancyPct}%
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {reportData.avgOccupants} / {reportData.totalCapacity} seats
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[11px] font-semibold text-slate-500">Flagged Anomalies</p>
                  <p
                    className={`text-lg font-bold mt-1 ${
                      reportData.anomalyCount > 0 ? 'text-amber-600' : 'text-emerald-600'
                    }`}
                  >
                    {reportData.anomalyCount} Rooms
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {reportData.totalWasteKwh} kWh idle waste
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[11px] font-semibold text-slate-500">Efficiency Score</p>
                  <p className="text-lg font-bold text-emerald-600 mt-1">
                    {reportData.efficiencyScore} / 100
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {reportData.efficiencyScore >= 85 ? 'Optimal benchmark' : 'Needs tuning'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="relative w-full sm:w-72">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Filter rooms, floors, or status..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>

                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setStatusFilter('all')}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                      statusFilter === 'all'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    All ({reportData.rooms.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('anomalies')}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer transition flex items-center gap-1 ${
                      statusFilter === 'anomalies'
                        ? 'bg-white text-amber-700 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    <AlertTriangle className="w-3 h-3" />
                    Anomalies ({reportData.anomalyCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('optimal')}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer transition flex items-center gap-1 ${
                      statusFilter === 'optimal'
                        ? 'bg-white text-emerald-700 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    Optimal
                  </button>
                </div>
              </div>

              <div className="border border-slate-200/80 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-[460px]">
                  <table className="w-full text-left text-xs min-w-[740px]">
                    <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-500 uppercase tracking-wider sticky top-0 z-10">
                      <tr>
                        <th className="py-3 px-3">BUILDING &amp; ROOM</th>
                        <th className="py-3 px-3 text-center">OCCUPANTS (AVG/PK)</th>
                        <th className="py-3 px-3 text-center">POWER / ENERGY</th>
                        <th className="py-3 px-3 text-center">TEMP / PEAK CO₂</th>
                        <th className="py-3 px-3 text-center">SCORE</th>
                        <th className="py-3 px-3">STATUS &amp; ACTION PLAN</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                      {isLoading ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-slate-400">
                            <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
                            Compiling room-level audit from Supabase...
                          </td>
                        </tr>
                      ) : filteredRooms.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-slate-400">
                            {reportData.rooms.length === 0
                              ? 'No rooms yet'
                              : 'No telemetry or room audit records match the selected filters.'}
                          </td>
                        </tr>
                      ) : (
                        filteredRooms.map((item) => {
                          const isWaste =
                            item.status.includes('Waste') || item.status.includes('Capacity');
                          const isHigh =
                            item.status.includes('CO₂') || item.status.includes('Thermal');
                          const isNoData = item.status === 'No Telemetry';

                          return (
                            <tr key={item.roomId} className="hover:bg-slate-50/80 transition">
                              <td className="py-3 px-3">
                                <p className="font-bold text-slate-900">{item.room}</p>
                                <p className="text-[11px] text-slate-400">
                                  {item.building} · {item.floor}
                                </p>
                              </td>
                              <td className="py-3 px-3 text-center">
                                <span className="font-bold text-slate-900">{item.occupants}</span>{' '}
                                <span className="text-slate-400 text-[11px]">
                                  (pk {item.peakOccupants}) / {item.capacity}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-center">
                                <p className="font-bold text-slate-900">{item.powerKw} kW</p>
                                <p className="text-[11px] text-slate-400">{item.energyKwh} kWh</p>
                              </td>
                              <td className="py-3 px-3 text-center">
                                <p className="font-semibold">{item.tempC} °C</p>
                                <p
                                  className={`text-[11px] ${
                                    item.co2Ppm > 1150
                                      ? 'text-red-600 font-bold'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {item.co2Ppm} ppm
                                </p>
                              </td>
                              <td className="py-3 px-3 text-center">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                    isNoData
                                      ? 'bg-slate-100 text-slate-500'
                                      : item.efficiencyNum >= 90
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-amber-50 text-amber-700'
                                  }`}
                                >
                                  {item.efficiency}
                                </span>
                              </td>
                              <td className="py-3 px-3 max-w-xs">
                                <span
                                  className={`font-bold block text-[11px] ${
                                    isNoData
                                      ? 'text-slate-400'
                                      : isHigh
                                      ? 'text-red-600'
                                      : isWaste
                                      ? 'text-amber-600'
                                      : 'text-emerald-600'
                                  }`}
                                >
                                  {item.status}
                                </span>
                                <span className="text-[10px] text-slate-500 block mt-0.5 whitespace-normal">
                                  {item.action}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}