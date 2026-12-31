import { useState } from 'react';
import { Filter, RefreshCw, Sparkles } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  analyzeOrganizationTelemetry,
  simulateOrganizationTelemetry,
} from '../lib/telemetryAiEngine';
import useRecommendationsData from '../hooks/useRecommendationsData';
import RecommendationCard from './recommendations/RecommendationCard';
import RecommendationSummaryCards from './recommendations/RecommendationSummaryCards';

export default function RecommendationsView({
  organizationId: providedOrganizationId,
  setActiveNav,
  setSelectedBuilding,
}) {
  const {
    organizationLabel,
    organizationId: authOrganizationId,
    campusRevision,
    isReadOnly,
  } = useAuth();
  const organizationId = providedOrganizationId || authOrganizationId;
  const {
    errorMessage,
    fetchRecommendations,
    hasRooms,
    hasTelemetry,
    isLoading,
    organizationRoomIds,
    recommendations,
    setErrorMessage,
  } = useRecommendationsData(organizationId, campusRevision);
  const [isScanning, setIsScanning] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [notice, setNotice] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [actionLoadingId, setActionLoadingId] = useState(null);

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
      await fetchRecommendations();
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
    if (isReadOnly) return;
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
      <header className="min-h-16 bg-white border-b border-slate-200 px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3 shrink-0">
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
        <div className="flex flex-col md:flex-row md:flex-wrap md:items-center justify-between gap-2 sm:gap-3">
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

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {!isReadOnly && (
              <button
                type="button"
                onClick={handleRunAiScan}
                disabled={isScanning || !organizationId}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
              >
                <Sparkles className={`h-4 w-4 ${isScanning ? 'animate-pulse' : ''}`} />
                {isScanning ? 'Scanning…' : 'Run AI Scan'}
              </button>
            )}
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

        <RecommendationSummaryCards
          pendingCount={pendingCount}
          acceptedCount={acceptedCount}
          completedCount={completedCount}
        />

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
                  {!hasRooms && !isReadOnly && ' Add rooms before simulating readings.'}
                </p>
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={handleSimulateReadings}
                    disabled={isSimulating || !hasRooms}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" />
                    {isSimulating ? 'Simulating…' : 'Simulate Live Readings'}
                  </button>
                )}
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-500 text-sm">
              No recommendations found matching current filters.
            </div>
          ) : (
            filtered.map((item) => (
              <RecommendationCard
                key={item.id}
                item={item}
                actionLoadingId={actionLoadingId}
                handleViewInTwin={handleViewInTwin}
                handleStatusChange={handleStatusChange}
                isReadOnly={isReadOnly}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}