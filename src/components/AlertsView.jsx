import { useState, useEffect } from 'react';
import {
  Bell,
  ChevronDown,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  analyzeOrganizationTelemetry,
  simulateOrganizationTelemetry,
} from '../lib/telemetryAiEngine';
import useAlertsData from '../hooks/useAlertsData';
import AlertsSummaryCards from './alerts/AlertsSummaryCards';
import AlertsTable from './alerts/AlertsTable';

export default function AlertsView({
  userName = 'User',
  organizationId: providedOrganizationId,
  setActiveNav,
  setSelectedBuilding,
  onAssistantDataChange,
}) {
  const {
    organizationLabel,
    organizationId: authOrganizationId,
    campusRevision,
    isReadOnly,
  } = useAuth();
  const organizationId = providedOrganizationId || authOrganizationId;
  const {
    alerts,
    assistantCampusData,
    errorMessage,
    hasRooms,
    hasTelemetry,
    loading,
    loadAlertsData,
    organizationRoomIds,
    setErrorMessage,
  } = useAlertsData(organizationId, campusRevision);

  useEffect(() => {
    if (assistantCampusData) {
      onAssistantDataChange?.(organizationId, {
        campusData: assistantCampusData,
        alerts,
      });
    }
  }, [alerts, assistantCampusData, onAssistantDataChange, organizationId]);

  const [isScanning, setIsScanning] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [buildingFilter, setBuildingFilter] = useState('All');
  const [currentTime24, setCurrentTime24] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [notice, setNotice] = useState('');

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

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

    return () => {
      clearInterval(timer);
    };
  }, []);

  const handleRunAiScan = async () => {
    if (isReadOnly) return;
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
    if (isReadOnly) return;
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
    if (isReadOnly) return;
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
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 sm:gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <span>CampusTwin</span>
          <span>/</span>
          <span className="text-slate-900 font-bold">Alerts</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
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

      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 sm:gap-3">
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

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {!isReadOnly && (
            <button
              type="button"
              onClick={handleRunAiScan}
              disabled={isScanning || !organizationId}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs sm:text-sm transition cursor-pointer shadow-sm disabled:opacity-60"
            >
              <Sparkles className={`w-4 h-4 ${isScanning ? 'animate-pulse' : ''}`} />
              {isScanning ? 'Scanning…' : 'Run AI Scan'}
            </button>
          )}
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

      <AlertsSummaryCards
        activeCount={activeCount}
        highCount={highCount}
        acknowledgedCount={acknowledgedCount}
        resolvedCount={resolvedCount}
      />

      <AlertsTable
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        severityFilter={severityFilter}
        setSeverityFilter={setSeverityFilter}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        loading={loading}
        hasTelemetry={hasTelemetry}
        errorMessage={errorMessage}
        hasRooms={hasRooms}
        isReadOnly={isReadOnly}
        handleSimulateReadings={handleSimulateReadings}
        isSimulating={isSimulating}
        filteredAlerts={filteredAlerts}
        setActiveNav={setActiveNav}
        handleViewInTwin={handleViewInTwin}
        updatingId={updatingId}
        handleUpdateAlertStatus={handleUpdateAlertStatus}
      />
    </div>
  );
}