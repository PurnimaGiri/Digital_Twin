import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Bell,
  ChevronDown,
  AlertTriangle,
  Search,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  Clock,
  Lightbulb,
  Sparkles,
  Box,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  analyzeOrganizationTelemetry,
  fetchOrganizationTelemetryContext,
  getCurrentReadingSummary,
  simulateOrganizationTelemetry,
} from '../lib/telemetryAiEngine';

export default function AlertsView({
  userName = 'User',
  organizationId: providedOrganizationId,
  setActiveNav,
  setSelectedBuilding,
}) {
  const {
    organizationLabel,
    organizationId: authOrganizationId,
    campusRevision,
  } = useAuth();
  const organizationId = providedOrganizationId || authOrganizationId;
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [hasTelemetry, setHasTelemetry] = useState(false);
  const [hasRooms, setHasRooms] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [buildingFilter, setBuildingFilter] = useState('All');
  const [currentTime24, setCurrentTime24] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');
  const debounceRef = useRef(null);
  const [organizationRoomIds, setOrganizationRoomIds] = useState([]);

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  const loadAlertsData = useCallback(async () => {
    try {
      setErrorMessage('');
      if (!organizationId) {
        setAlerts([]);
        setOrganizationRoomIds([]);
        setHasRooms(false);
        setHasTelemetry(false);
        return;
      }

      const campus = await fetchOrganizationTelemetryContext(organizationId);
      const { buildings, floors, rooms, readings } = campus;
      const roomIds = rooms.map((room) => room.id);
      setOrganizationRoomIds(roomIds);
      setHasRooms(roomIds.length > 0);
      setHasTelemetry(readings.length > 0);
      if (!roomIds.length) {
        setAlerts([]);
        return;
      }

      const { data: alertRows, error: alertError } = await supabase
        .from('alerts')
        .select('id, room_id, alert_type, severity, message, status, created_at')
        .eq('organization_id', organizationId)
        .in('room_id', roomIds)
        .order('created_at', { ascending: false })
        .limit(150);

      if (alertError) throw alertError;

      const alertIds = [...new Set((alertRows || []).map((item) => item.id))];
      if (!alertIds.length) {
        setAlerts([]);
        return;
      }

      const { data: recRows, error: recError } = await supabase
        .from('recommendations')
        .select('id, alert_id, title, description, status')
        .in('alert_id', alertIds)
        .in('room_id', roomIds);
      if (recError) throw recError;
      const recByAlertId = new Map((recRows || []).map((item) => [item.alert_id, item]));

      const roomMap = new Map(rooms.map((item) => [item.id, item]));
      const floorMap = new Map(floors.map((item) => [item.id, item]));
      const buildingMap = new Map(buildings.map((item) => [item.id, item]));
      const readingMap = new Map(readings.map((reading) => [reading.room_id, reading]));

      const mappedAlerts = (alertRows || []).map((item) => {
        const room = roomMap.get(item.room_id);
        const floor = room ? floorMap.get(room.floor_id) : null;
        const building = floor ? buildingMap.get(floor.building_id) : null;
        const code = building?.code || 'MAIN';
        const buildingLabel = building?.name || code;

        const sev = String(item.severity || 'low').toLowerCase();
        const stat = String(item.status || 'active').toLowerCase();

        return {
          ...item,
          severity: sev,
          status: stat,
          buildingCode: building?.code || null,
          floorId: floor?.id,
          code: `ALT-${String(item.id).padStart(4, '0')}`,
          buildingName: buildingLabel,
          floorName: floor?.name || `Floor ${floor?.floor_number ?? ''}`.trim(),
          roomName: room?.room_no ? `Room ${room.room_no}` : `Room #${item.room_id}`,
          currentReading: getCurrentReadingSummary(
            item.alert_type,
            readingMap.get(item.room_id)
          ),
          severityLabel: sev.charAt(0).toUpperCase() + sev.slice(1),
          statusLabel: stat.charAt(0).toUpperCase() + stat.slice(1),
          linkedRecommendation: recByAlertId.get(item.id) || null,
        };
      });

      setAlerts(mappedAlerts);
    } catch (error) {
      console.error('Failed to load alerts:', error);
      setErrorMessage(error.message || 'Unable to load alerts from Supabase.');
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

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
    loadAlertsData();

    const scheduleLoad = () => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(loadAlertsData, 1200);
      };
    const channel = supabase
      .channel(`alerts-live-updates-${organizationId || 'none'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'alerts' }, scheduleLoad)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'recommendations' }, scheduleLoad)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'telemetry_readings' }, scheduleLoad)
      .subscribe();

    return () => {
      clearInterval(timer);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      supabase.removeChannel(channel);
    };
  }, [loadAlertsData, organizationId, campusRevision]);

  const handleRunAiScan = async () => {
    try {
      setIsScanning(true);
      setErrorMessage('');
      const result = await analyzeOrganizationTelemetry(organizationId);
      setNotice(
        `AI Scan complete: ${result.alertsCreated} new alert${result.alertsCreated === 1 ? '' : 's'} ` +
        `and ${result.recommendationsCreated} recommendation${result.recommendationsCreated === 1 ? '' : 's'}.`
      );
      await loadAlertsData();
    } catch (error) {
      console.error('Manual organization AI Scan failed:', error);
      setErrorMessage(error.message || 'AI Scan could not be completed.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleSimulateReadings = async () => {
    try {
      setIsSimulating(true);
      setErrorMessage('');
      const insertedCount = await simulateOrganizationTelemetry(organizationId);
      const result = await analyzeOrganizationTelemetry(organizationId);
      setNotice(
        `Simulated ${insertedCount} room reading${insertedCount === 1 ? '' : 's'}; ` +
        `generated ${result.alertsCreated} alert${result.alertsCreated === 1 ? '' : 's'} and ` +
        `${result.recommendationsCreated} recommendation${result.recommendationsCreated === 1 ? '' : 's'}.`
      );
      await loadAlertsData();
    } catch (error) {
      console.error('Organization telemetry simulation failed:', error);
      setErrorMessage(error.message || 'Live readings could not be simulated.');
    } finally {
      setIsSimulating(false);
    }
  };

  const handleViewInTwin = (buildingCode) => {
    if (buildingCode) setSelectedBuilding?.(buildingCode);
    setActiveNav?.('Building');
  };

  const handleUpdateAlertStatus = async (alertId, newStatus) => {
    try {
      if (!alerts.some((alert) => alert.id === alertId && organizationRoomIds.includes(alert.room_id))) {
        throw new Error('This alert is not part of the current organization.');
      }
      setUpdatingId(alertId);
      setNotice('');
      setErrorMessage('');

      const { error } = await supabase.rpc('set_alert_status', {
        p_alert_id: alertId,
        p_new_status: newStatus,
      });

      if (error) throw error;
      setNotice(
        `Alert ALT-${String(alertId).padStart(4, '0')} marked as ${newStatus}.`
      );
      await loadAlertsData();
    } catch (error) {
      console.error('Failed to update alert:', error);
      setErrorMessage(error.message || 'Could not update alert status. Check Staff permissions.');
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredAlerts = alerts.filter((alert) => {
    const search = searchTerm.toLowerCase();
    const matchesSearch =
      alert.code.toLowerCase().includes(search) ||
      alert.buildingName.toLowerCase().includes(search) ||
      alert.roomName.toLowerCase().includes(search) ||
      (alert.alert_type || '').toLowerCase().includes(search) ||
      (alert.message || '').toLowerCase().includes(search);

    const matchesSeverity =
      severityFilter === 'All' || alert.severity === severityFilter.toLowerCase();
    const matchesStatus =
      statusFilter === 'All' || alert.status === statusFilter.toLowerCase();
    const matchesBuilding =
      buildingFilter === 'All' || alert.buildingCode === buildingFilter;

    return matchesSearch && matchesSeverity && matchesStatus && matchesBuilding;
  });

  const activeCount = alerts.filter((item) => item.status === 'active').length;
  const buildingOptions = Array.from(
    new Map(
      alerts.map((alert) => [
        alert.buildingCode,
        { code: alert.buildingCode, name: alert.buildingName },
      ])
    ).values()
  );
  const acknowledgedCount = alerts.filter((item) => item.status === 'acknowledged').length;
  const highCount = alerts.filter(
    (item) =>
      (item.status === 'active' || item.status === 'acknowledged') &&
      (item.severity === 'high' || item.severity === 'critical')
  ).length;
  const resolvedCount = alerts.filter((item) => item.status === 'resolved').length;

  return (
    <div className="flex-1 p-4 sm:p-8 bg-slate-50 text-slate-900 overflow-y-auto h-full space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <span>CampusTwin</span>
          <span>/</span>
          <span className="text-slate-900 font-bold">Alerts</span>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <select
              value={buildingFilter}
              onChange={(e) => setBuildingFilter(e.target.value)}
              className="appearance-none bg-white border border-slate-300 rounded-xl pl-3 pr-8 py-1.5 text-xs font-bold text-slate-800 outline-none shadow-sm cursor-pointer"
            >
              <option value="All">All buildings</option>
              {buildingOptions.map((building) => (
                <option key={building.code} value={building.code}>
                  {building.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>

          <span className="text-xs text-slate-600 font-mono font-semibold bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
            Updated {currentTime24 || '00:00:00'}
          </span>

          <button className="p-2 bg-white border border-slate-200 rounded-xl shadow-sm text-slate-600 hover:bg-slate-50 relative cursor-pointer">
            <Bell className="w-4 h-4" />
            {activeCount > 0 && (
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
            Campus Anomaly Alerts
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-1">
            Real-time lecture hall HVAC waste, classroom CO₂, thermal drift, and capacity exceptions.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleRunAiScan}
            disabled={isScanning || !organizationId}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs sm:text-sm transition cursor-pointer shadow-sm disabled:opacity-60"
          >
            <Sparkles className={`w-4 h-4 ${isScanning ? 'animate-pulse' : ''}`} />
            {isScanning ? 'Scanning…' : 'Run AI Scan'}
          </button>
          <button
            type="button"
            onClick={loadAlertsData}
            className="flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold py-2.5 px-4 rounded-xl text-xs sm:text-sm transition cursor-pointer shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {errorMessage}
        </div>
      )}
      {/* {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
          {notice}
        </div>
      )} */}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700 flex items-center justify-between">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-emerald-700 hover:text-emerald-900 font-bold ml-4 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">Open Active Alerts</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{activeCount}</p>
          </div>
          <div className="p-3 bg-red-50 text-red-600 rounded-xl">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">High / Critical Priority</p>
            <p className="text-2xl font-bold text-red-600 mt-1">{highCount}</p>
          </div>
          <div className="p-3 bg-red-100 text-red-700 rounded-xl">
            <ShieldAlert className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">Acknowledged by Staff</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{acknowledgedCount}</p>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">Resolved Alerts</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">{resolvedCount}</p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by alert code, building, room, or anomaly type..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition"
            />
          </div>

          <div className="relative w-full sm:w-auto">
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-8 py-2 text-xs font-medium text-slate-700 outline-none cursor-pointer"
            >
              <option value="All">All severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
          </div>

          <div className="relative w-full sm:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-8 py-2 text-xs font-medium text-slate-700 outline-none cursor-pointer"
            >
              <option value="All">All statuses</option>
              <option value="active">Active</option>
              <option value="acknowledged">Acknowledged</option>
              <option value="resolved">Resolved</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[780px]">
            <thead className="bg-slate-50/70 border-b border-slate-200 font-bold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">CODE</th>
                <th className="py-3 px-4">LOCATION</th>
                <th className="py-3 px-4">ANOMALY & PRESCRIPTIVE ACTION</th>
                <th className="py-3 px-4">SEVERITY</th>
                <th className="py-3 px-4">STATUS</th>
                <th className="py-3 px-4">TIMESTAMP</th>
                <th className="py-3 px-4 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
                    Fetching live alerts from Supabase...
                  </td>
                </tr>
              ) : !hasTelemetry && !errorMessage ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    <div className="space-y-3">
                      <p>
                        No telemetry readings yet for this organization.
                        {!hasRooms && ' Add rooms before simulating readings.'}
                      </p>
                      <button
                        type="button"
                        onClick={handleSimulateReadings}
                        disabled={isSimulating || !hasRooms}
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                      >
                        <Sparkles className="h-4 w-4" />
                        {isSimulating ? 'Simulating…' : 'Simulate Live Readings'}
                      </button>
                    </div>
                  </td>
                </tr>
              ) : filteredAlerts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No alerts matching your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredAlerts.map((alert) => (
                  <tr key={alert.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-4 px-4 font-bold text-slate-900">{alert.code}</td>
                    <td className="py-4 px-4">
                      <p className="font-bold text-slate-800">{alert.buildingName}</p>
                      <p className="text-[11px] text-slate-400">
                        {alert.floorName ? `${alert.floorName} · ` : ''}
                        {alert.roomName}
                      </p>
                    </td>
                    <td className="py-4 px-4 max-w-sm">
                      <p className="font-semibold text-slate-800">
                        {String(alert.alert_type || 'Campus alert').replace(/_/g, ' ')}
                      </p>
                      <p className="text-[11px] text-slate-500 whitespace-normal mt-0.5">
                        {alert.message}
                      </p>
                      <p className="mt-1 text-[11px] font-medium text-slate-700">
                        Current reading: {alert.currentReading}
                      </p>
                      {alert.linkedRecommendation && (
                        <button
                          type="button"
                          onClick={() => setActiveNav && setActiveNav('Recommendations')}
                          className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                        >
                          <Lightbulb className="w-3 h-3" />
                          <span>Action: {alert.linkedRecommendation.title}</span>
                        </button>
                      )}
                      {alert.linkedRecommendation?.description && (
                        <p className="mt-1 text-[11px] text-emerald-700">
                          {alert.linkedRecommendation.description}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => handleViewInTwin(alert.buildingCode)}
                        disabled={!alert.buildingCode}
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-900 disabled:opacity-50 cursor-pointer"
                      >
                        <Box className="h-3.5 w-3.5" />
                        View in 3D Twin
                      </button>
                    </td>
                    <td className="py-4 px-4">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-bold ${
                          alert.severity === 'critical'
                            ? 'bg-red-100 text-red-700'
                            : alert.severity === 'high'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {alert.severityLabel}
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-bold ${
                          alert.status === 'active'
                            ? 'bg-red-50 text-red-600'
                            : alert.status === 'acknowledged'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-emerald-50 text-emerald-600'
                        }`}
                      >
                        {alert.statusLabel}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-slate-500 whitespace-nowrap">
                      {new Date(alert.created_at).toLocaleString([], {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false,
                      })}
                    </td>
                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      {alert.status === 'active' && (
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => handleUpdateAlertStatus(alert.id, 'acknowledged')}
                            disabled={updatingId === alert.id}
                            className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 font-semibold text-xs cursor-pointer disabled:opacity-50"
                          >
                            Acknowledge
                          </button>
                          <button
                            onClick={() => handleUpdateAlertStatus(alert.id, 'resolved')}
                            disabled={updatingId === alert.id}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-xs cursor-pointer disabled:opacity-50"
                          >
                            {updatingId === alert.id ? '...' : 'Resolve'}
                          </button>
                        </div>
                      )}
                      {alert.status === 'acknowledged' && (
                        <button
                          onClick={() => handleUpdateAlertStatus(alert.id, 'resolved')}
                          disabled={updatingId === alert.id}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-xs cursor-pointer disabled:opacity-50"
                        >
                          {updatingId === alert.id ? 'Updating...' : 'Resolve'}
                        </button>
                      )}
                      {alert.status === 'resolved' && (
                        <span className="text-slate-400 text-xs">Resolved</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}