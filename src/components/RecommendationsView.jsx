import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Lightbulb,
  Zap,
  Thermometer,
  Wind,
  Users,
  Droplets,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Filter,
  Building2,
  RefreshCw,
  ShieldAlert,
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

export default function RecommendationsView({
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
  const [recommendations, setRecommendations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [hasTelemetry, setHasTelemetry] = useState(false);
  const [hasRooms, setHasRooms] = useState(false);
  const [organizationRoomIds, setOrganizationRoomIds] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const debounceRef = useRef(null);

  const fetchRecommendations = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage('');
      if (!organizationId) {
        setRecommendations([]);
        setOrganizationRoomIds([]);
        setHasRooms(false);
        setHasTelemetry(false);
        return;
      }

      const { buildings, floors, rooms, readings } =
        await fetchOrganizationTelemetryContext(organizationId);
      const roomIds = rooms.map((room) => room.id);
      setOrganizationRoomIds(roomIds);
      setHasRooms(roomIds.length > 0);
      setHasTelemetry(readings.length > 0);
      if (!roomIds.length) {
        setRecommendations([]);
        return;
      }

      const { data: recRows, error: recError } = await supabase
        .from('recommendations')
        .select('*')
        .in('room_id', roomIds)
        .order('created_at', { ascending: false })
        .limit(150);

      if (recError) throw recError;

      const alertIds = [...new Set((recRows || []).map((r) => r.alert_id).filter(Boolean))];

      const alertsRes = alertIds.length
        ? await supabase
            .from('alerts')
            .select('id, alert_type, severity, status')
            .eq('organization_id', organizationId)
            .in('id', alertIds)
            .in('room_id', roomIds)
        : { data: [], error: null };
      if (alertsRes.error) throw alertsRes.error;

      const roomMap = new Map(rooms.map((room) => [room.id, room]));
      const floorMap = new Map(floors.map((floor) => [floor.id, floor]));
      const buildingMap = new Map(buildings.map((building) => [building.id, building]));
      const alertMap = new Map((alertsRes.data || []).map((alert) => [alert.id, alert]));
      const readingMap = new Map(readings.map((reading) => [reading.room_id, reading]));

      const enriched = (recRows || []).map((item) => {
        const room = roomMap.get(item.room_id);
        const floor = room ? floorMap.get(room.floor_id) : null;
        const building = floor ? buildingMap.get(floor.building_id) : null;

        return {
          ...item,
          buildingName: building?.name || building?.code || 'Building',
          buildingCode: building?.code || null,
          floorName: floor?.name || `Floor ${floor?.floor_number ?? ''}`.trim(),
          roomNo: room?.room_no || '',
          sourceAlert: item.alert_id ? alertMap.get(item.alert_id) : null,
          currentReading: getCurrentReadingSummary(
            item.alert_id ? alertMap.get(item.alert_id)?.alert_type : '',
            readingMap.get(item.room_id)
          ),
        };
      });

      setRecommendations(enriched);
    } catch (err) {
      console.error('Error fetching organization recommendations:', err.message);
      setErrorMessage(err.message || 'Unable to load recommendations.');
    } finally {
      setIsLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    fetchRecommendations();

    const scheduleRefresh = () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(fetchRecommendations, 1200);
    };
    const channel = supabase
      .channel(`organization-recommendations-${organizationId || 'none'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'recommendations' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'alerts' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'telemetry_readings' }, scheduleRefresh)
      .subscribe();

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      supabase.removeChannel(channel);
    };
  }, [fetchRecommendations, organizationId, campusRevision]);

  const handleRunAiScan = async () => {
    try {
      setIsScanning(true);
      setErrorMessage('');
      const result = await analyzeOrganizationTelemetry(organizationId);
      setNotice(
        `AI Scan complete: ${result.alertsCreated} new alert${result.alertsCreated === 1 ? '' : 's'} ` +
        `and ${result.recommendationsCreated} recommendation${result.recommendationsCreated === 1 ? '' : 's'}.`
      );
      await fetchRecommendations();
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
      await fetchRecommendations();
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

  const handleStatusChange = async (id, newStatus) => {
    try {
      const recommendation = recommendations.find((item) => item.id === id);
      if (!recommendation || !organizationRoomIds.includes(recommendation.room_id)) {
        throw new Error('This recommendation is not part of the current organization.');
      }
      setActionLoadingId(id);
      const { error } = await supabase.rpc('set_recommendation_status', {
        p_recommendation_id: id,
        p_new_status: newStatus,
      });

      if (error) throw error;
      await fetchRecommendations();
    } catch (err) {
      console.error('Failed to update recommendation status:', err.message);
    } finally {
      setActionLoadingId(null);
    }
  };

  const getCategoryIcon = (type) => {
    switch (type) {
      case 'occupancy':
        return <Users className="w-5 h-5 text-indigo-600" />;
      case 'energy':
        return <Zap className="w-5 h-5 text-amber-500" />;
      case 'temperature':
        return <Thermometer className="w-5 h-5 text-orange-500" />;
      case 'ventilation':
        return <Wind className="w-5 h-5 text-sky-500" />;
      case 'humidity':
        return <Droplets className="w-5 h-5 text-blue-500" />;
      case 'hvac':
        return <Zap className="w-5 h-5 text-red-500" />;
      case 'sensor':
        return <AlertTriangle className="w-5 h-5 text-purple-500" />;
      default:
        return <Lightbulb className="w-5 h-5 text-blue-600" />;
    }
  };

  const getPriorityBadge = (priority) => {
    const p = String(priority).toLowerCase();
    switch (p) {
      case 'high':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'medium':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const filtered = recommendations.filter((item) => {
    const matchesType = filterType === 'All' || item.recommendation_type === filterType;
    const matchesStatus = filterStatus === 'All' || item.status === filterStatus;
    return matchesType && matchesStatus;
  });

  const pendingCount = recommendations.filter((r) => r.status === 'pending').length;
  const acceptedCount = recommendations.filter((r) => r.status === 'accepted').length;
  const completedCount = recommendations.filter((r) => r.status === 'completed').length;

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 text-slate-900 font-sans overflow-hidden">
      <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 font-medium">
          <span>CampusTwin</span>
          <span>/</span>
          <span className="text-slate-900 font-semibold">Recommendations</span>
        </div>
        <button
          onClick={fetchRecommendations}
          className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
          title="Refresh"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-600' : ''}`} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-[10px] sm:text-xs font-bold tracking-wider text-blue-600 uppercase mb-1">
              {organizationLabel}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Prescriptive Decision Support
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm mt-1">
              Actionable facility interventions generated directly from active campus anomalies.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={handleRunAiScan}
              disabled={isScanning || !organizationId}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className={`h-4 w-4 ${isScanning ? 'animate-pulse' : ''}`} />
              {isScanning ? 'Scanning…' : 'Run AI Scan'}
            </button>
            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 text-xs shadow-sm">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="bg-transparent font-semibold text-slate-700 outline-none cursor-pointer"
              >
                <option value="All">All Categories</option>
                <option value="hvac">HVAC & Lighting</option>
                <option value="ventilation">Ventilation & CO₂</option>
                <option value="temperature">Thermal Comfort</option>
                <option value="occupancy">Room Allocation</option>
                <option value="energy">Energy Load</option>
              </select>
            </div>

            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 text-xs shadow-sm">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="bg-transparent font-semibold text-slate-700 outline-none cursor-pointer"
              >
                <option value="All">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="accepted">Accepted</option>
                <option value="completed">Completed</option>
                <option value="dismissed">Dismissed</option>
              </select>
            </div>
          </div>
        </div>

        {errorMessage && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {errorMessage}
          </div>
        )}
        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-medium">Awaiting Review</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{pendingCount}</p>
            </div>
            <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
              <Lightbulb className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-medium">Approved / In Progress</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">{acceptedCount}</p>
            </div>
            <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-medium">Actions Completed</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{completedCount}</p>
            </div>
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {isLoading ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-500 text-sm">
              Loading recommendations...
            </div>
          ) : !hasTelemetry && !errorMessage ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-500 text-sm">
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
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-500 text-sm">
              No recommendations found matching current filters.
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 transition hover:border-slate-300"
              >
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 shrink-0">
                    {getCategoryIcon(item.recommendation_type)}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-slate-900 text-base">
                        {item.title}
                      </h3>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider ${getPriorityBadge(
                          item.priority
                        )}`}
                      >
                        {item.priority}
                      </span>
                      <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full uppercase">
                        {item.recommendation_type}
                      </span>
                      {item.sourceAlert && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 rounded-full">
                          <ShieldAlert className="w-3 h-3" />
                          ALT-{String(item.sourceAlert.id).padStart(4, '0')} · {String(item.sourceAlert.alert_type || '').replace(/_/g, ' ')}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                      {item.description}
                    </p>
                    <p className="text-[11px] font-medium text-slate-700">
                      Current reading: {item.currentReading}
                    </p>

                    <div className="flex items-center gap-4 text-[11px] text-slate-400 pt-0.5 flex-wrap">
                      <span className="flex items-center gap-1 font-medium text-slate-600">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        {item.buildingName}
                        {item.floorName ? ` · ${item.floorName}` : ''}
                        {item.roomNo ? ` · Room ${item.roomNo}` : ''}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {new Date(item.created_at).toLocaleDateString()}{' '}
                        {new Date(item.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end md:self-center shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100 w-full md:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => handleViewInTwin(item.buildingCode)}
                    disabled={!item.buildingCode}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50 cursor-pointer"
                  >
                    <Box className="h-3.5 w-3.5" />
                    View in 3D Twin
                  </button>
                  {item.status === 'pending' && (
                    <>
                      <button
                        disabled={actionLoadingId === item.id}
                        onClick={() => handleStatusChange(item.id, 'accepted')}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Accept
                      </button>
                      <button
                        disabled={actionLoadingId === item.id}
                        onClick={() => handleStatusChange(item.id, 'dismissed')}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Dismiss
                      </button>
                    </>
                  )}

                  {item.status === 'accepted' && (
                    <button
                      disabled={actionLoadingId === item.id}
                      onClick={() => handleStatusChange(item.id, 'completed')}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Complete
                    </button>
                  )}

                  {(item.status === 'completed' || item.status === 'dismissed') && (
                    <span className="text-xs font-bold text-slate-400 capitalize bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
                      {item.status}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}