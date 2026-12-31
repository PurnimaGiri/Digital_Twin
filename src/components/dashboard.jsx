import { useState, useEffect } from 'react';
import {
  Zap,
  Gauge,
  UserCheck,
  AlertTriangle,
  Thermometer,
  Activity,
  ArrowUpRight,
  Lightbulb,
} from 'lucide-react';

import { useAuth } from '../contexts/AuthContext';
import DashboardMetricCard from './dashboard/DashboardMetricCard';
import DashboardOperationsPanels from './dashboard/DashboardOperationsPanels';
import DashboardHeader, { DashboardOverviewHeader } from './dashboard/DashboardHeader';
import useDashboardData from '../hooks/useDashboardData';
import { generateDashboardReport } from '../lib/dashboardReport';

function formatKpiValue(value, maximumFractionDigits = 0) {
  const parsed = Number(value);
  return (Number.isFinite(parsed) ? parsed : 0).toLocaleString(undefined, {
    maximumFractionDigits,
  });
}

export default function EnergyMindDashboard({
  userName = 'User',
  userRole = 'staff',
  userEmail = '',
  activeAlertCount = 0,
  onAssistantDataChange,
  activeNav = 'Dashboard',
  setActiveNav,
  selectedBuilding = 'All',
  setSelectedBuilding,
  assignedBuilding = 'All',
}) {
  const { organizationLabel, organizationId, campusRevision } = useAuth();
  const [timeRange, setTimeRange] = useState('Last 24 hours');
  const [currentTime, setCurrentTime] = useState('');
  const {
    alerts,
    isLoading,
    loadMetrics,
    metrics,
    recommendations,
  } = useDashboardData(
    organizationId,
    campusRevision,
    timeRange,
    onAssistantDataChange
  );

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentTime(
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
  const handleGenerateReport = () =>
    generateDashboardReport({
      organizationLabel,
      currentTime,
      selectedBuilding,
      timeRange,
      userName,
      userRole,
      metrics: { ...metrics, activeAlertsCount: activeAlertCount },
      alerts,
    });

  const visibleBuildings =
    selectedBuilding === 'All'
      ? metrics.buildingSnapshots
      : metrics.buildingSnapshots.filter(
          (building) => building.code === selectedBuilding
        );
  useEffect(() => {
    if (
      selectedBuilding !== 'All' &&
      !metrics.buildingSnapshots.some((building) => building.code === selectedBuilding) &&
      typeof setSelectedBuilding === 'function'
    ) {
      setSelectedBuilding('All');
    }
  }, [metrics.buildingSnapshots, selectedBuilding, setSelectedBuilding]);
  const buildings = metrics.buildingSnapshots || [];

  return (
    <div className="flex flex-col h-full w-full overflow-hidden bg-slate-50 text-slate-900 font-sans">
      <DashboardHeader
        activeNav={activeNav}
        activeAlertCount={activeAlertCount}
        assignedBuilding={assignedBuilding}
        buildings={buildings}
        currentTime={currentTime}
        selectedBuilding={selectedBuilding}
        setActiveNav={setActiveNav}
        setSelectedBuilding={setSelectedBuilding}
        userEmail={userEmail}
        userName={userName}
      />

      <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6">
        <DashboardOverviewHeader
          organizationLabel={organizationLabel?.trim() || 'CampusTwin'}
          buildings={buildings}
          timeRange={timeRange}
          setTimeRange={setTimeRange}
          loadMetrics={loadMetrics}
          handleGenerateReport={handleGenerateReport}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
          <DashboardMetricCard
            Icon={Zap}
            iconClassName="bg-blue-50 text-blue-600"
            label="Estimated energy"
          >
            <div className="text-2xl font-bold text-slate-900">
              {formatKpiValue(metrics.estimatedDailyEnergyKwh, 1)}{' '}
              <span className="text-xs font-normal text-slate-500">kWh</span>
            </div>
            <div className="flex items-center gap-1 text-xs text-slate-500 mt-1">
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-500" />
              <span>Estimated energy for {timeRange.toLowerCase()}</span>
            </div>
          </DashboardMetricCard>

          <DashboardMetricCard
            Icon={Gauge}
            iconClassName="bg-blue-50 text-blue-600"
            label="Average power load"
          >
            <div className="text-2xl font-bold text-slate-900">
              {formatKpiValue(metrics.totalPowerKw, 1)}{' '}
              <span className="text-xs font-normal text-slate-500">kW</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">Average combined power load</p>
          </DashboardMetricCard>

          <DashboardMetricCard
            Icon={UserCheck}
            iconClassName="bg-emerald-50 text-emerald-600"
            label="Average occupancy"
          >
            <div className="text-2xl font-bold text-slate-900">
              {formatKpiValue(metrics.totalOccupants)}{' '}
              <span className="text-xs font-normal text-slate-500">occupants</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">{metrics.activeRooms} rooms active</p>
          </DashboardMetricCard>

          <DashboardMetricCard
            Icon={AlertTriangle}
            iconClassName="bg-red-50 text-red-600"
            label="Active alerts"
          >
            <div className="text-2xl font-bold text-slate-900">
              {formatKpiValue(activeAlertCount)}
            </div>
            <p className="text-xs text-slate-500 mt-1">Open campus alerts</p>
          </DashboardMetricCard>

          <DashboardMetricCard
            Icon={Thermometer}
            iconClassName="bg-amber-50 text-amber-600"
            label="Avg. temperature"
          >
            <div className="text-2xl font-bold text-slate-900">
              {formatKpiValue(metrics.avgTemp, 1)}{' '}
              <span className="text-xs font-normal text-slate-500">°C</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">Campus average</p>
          </DashboardMetricCard>

          <DashboardMetricCard
            Icon={Activity}
            iconClassName="bg-emerald-50 text-emerald-600"
            label="Period coverage"
          >
            <div className="text-2xl font-bold text-slate-900">
              {formatKpiValue(metrics.telemetryCoverage)}{' '}
              <span className="text-xs font-normal text-slate-500">%</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {formatKpiValue(metrics.roomsReporting)} of {formatKpiValue(metrics.totalRooms)} rooms reporting
            </p>
          </DashboardMetricCard>
        </div>

        <DashboardOperationsPanels
          visibleBuildings={visibleBuildings}
          isLoading={isLoading}
          alerts={alerts}
          setActiveNav={setActiveNav}
        />

        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            Latest recommendations
          </h2>
          <p className="text-xs text-slate-500 mb-6">
            Human decision support · Supabase records
          </p>

          <div className="space-y-4">
            {recommendations.length ? (
              recommendations.slice(0, 5).map((recommendation) => {
                const buildingName = recommendation.rooms?.floors?.buildings?.name || 'Campus';
                const roomName = recommendation.rooms?.room_number || 'Campus-wide';
                const floorName = recommendation.rooms?.floors?.name;

                return (
                  <div
                    key={recommendation.id}
                    className="flex items-start gap-3 p-4 rounded-xl border border-slate-100 bg-slate-50/50"
                  >
                    <div className="p-2 bg-blue-100 text-blue-600 rounded-lg shrink-0">
                      <Lightbulb className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 text-sm">
                        {recommendation.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {recommendation.description || 'No additional details provided.'}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {buildingName}
                        {floorName ? ` · ${floorName}` : ''}
                        {roomName !== 'Campus-wide' ? ` · Room ${roomName}` : ''}
                        {' · '}
                        {recommendation.priority || 'Normal'} priority
                      </p>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-sm text-slate-500 py-4">
                No recommendations have been generated yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}