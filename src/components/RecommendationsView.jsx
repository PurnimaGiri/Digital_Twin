import React, { useState, useEffect, useCallback, useRef } from 'react';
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
} from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function RecommendationsView({ userName = 'User' }) {
  const [recommendations, setRecommendations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterType, setFilterType] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const debounceRef = useRef(null);

  const fetchRecommendations = useCallback(async () => {
    try {
      setIsLoading(true);

      const { data: recRows, error: recError } = await supabase
        .from('recommendations')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(150);

      if (recError) throw recError;

      const roomIds = [...new Set((recRows || []).map((r) => r.room_id).filter(Boolean))];
      const alertIds = [...new Set((recRows || []).map((r) => r.alert_id).filter(Boolean))];

      const [roomsRes, alertsRes] = await Promise.all([
        roomIds.length
          ? supabase.from('Rooms').select('id, room_no, floor_id').in('id', roomIds)
          : Promise.resolve({ data: [] }),
        alertIds.length
          ? supabase
              .from('alerts')
              .select('id, alert_type, severity, status')
              .in('id', alertIds)
          : Promise.resolve({ data: [] }),
      ]);

      const roomRows = roomsRes.data || [];
      const floorIds = [...new Set(roomRows.map((r) => r.floor_id).filter(Boolean))];
      const { data: floorRows } = floorIds.length
        ? await supabase.from('Floors').select('id, name, building_id').in('id', floorIds)
        : { data: [] };

      const buildingIds = [...new Set((floorRows || []).map((f) => f.building_id).filter(Boolean))];
      const { data: buildingRows } = buildingIds.length
        ? await supabase.from('buildings').select('id, name, code').in('id', buildingIds)
        : { data: [] };

      const roomMap = new Map(roomRows.map((r) => [r.id, r]));
      const floorMap = new Map((floorRows || []).map((f) => [f.id, f]));
      const buildingMap = new Map((buildingRows || []).map((b) => [b.id, b]));
      const alertMap = new Map((alertsRes.data || []).map((a) => [a.id, a]));

      const enriched = (recRows || []).map((item) => {
        const room = roomMap.get(item.room_id);
        const floor = room ? floorMap.get(room.floor_id) : null;
        const building = floor ? buildingMap.get(floor.building_id) : null;

        return {
          ...item,
          buildingName: building?.name || 'IILM Campus',
          floorName: floor?.name || '',
          roomNo: room?.room_no || '',
          sourceAlert: item.alert_id ? alertMap.get(item.alert_id) : null,
        };
      });

      setRecommendations(enriched);
    } catch (err) {
      console.error('Error fetching recommendations:', err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecommendations();

    const channel = supabase
      .channel('public:recommendations_view')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'recommendations' },
        () => {
          if (debounceRef.current) clearTimeout(debounceRef.current);
          debounceRef.current = setTimeout(fetchRecommendations, 1200);
        }
      )
      .subscribe();

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      supabase.removeChannel(channel);
    };
  }, [fetchRecommendations]);

  const handleStatusChange = async (id, newStatus) => {
    try {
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
              IILM UNIVERSITY • GREATER NOIDA
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Prescriptive Decision Support
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm mt-1">
              Actionable facility interventions generated directly from active campus anomalies.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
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
                          ALT-{String(item.sourceAlert.id).padStart(4, '0')} · {item.sourceAlert.alert_type}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {item.description}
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