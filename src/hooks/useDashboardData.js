import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchActiveAlerts,
  fetchPeriodMetrics,
  fetchRecommendations,
} from '../lib/dashboardData';
import { supabase } from '../lib/supabase';

const INITIAL_METRICS = {
  totalPowerKw: '0.0',
  estimatedDailyEnergyKwh: '0',
  totalOccupants: 0,
  activeRooms: 0,
  avgTemp: '0.0',
  activeAlertsCount: 0,
  totalRooms: 0,
  roomsReporting: 0,
  telemetryCoverage: 0,
  buildingSnapshots: [],
};

const PERIOD_HOURS = {
  'Last 24 hours': 24,
  'Last 7 days': 168,
  'Last 30 days': 720,
};

export default function useDashboardData(
  organizationId,
  campusRevision,
  timeRange,
  onAssistantDataChange
) {
  const [isLoading, setIsLoading] = useState(true);
  const [metrics, setMetrics] = useState(INITIAL_METRICS);
  const [alerts, setAlerts] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const timeRangeRef = useRef(timeRange);
  const isFetchingRef = useRef(false);
  const debounceTimerRef = useRef(null);
  const fallbackPollTimerRef = useRef(null);

  useEffect(() => {
    timeRangeRef.current = timeRange;
  }, [timeRange]);

  const loadMetrics = useCallback(async (period = timeRangeRef.current) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      setIsLoading(true);
      const data = await fetchPeriodMetrics(PERIOD_HOURS[period] || 24, organizationId);

      if (data) {
        const { campusData, ...metricData } = data;
        if (campusData) {
          onAssistantDataChange?.(organizationId, { campusData });
        }
        setMetrics({
          ...metricData,
          totalPowerKw: Number(metricData.totalPowerKw || 0).toFixed(1),
          estimatedDailyEnergyKwh: Number(metricData.estimatedEnergyKwh || 0).toFixed(1),
          totalOccupants: Number(metricData.totalOccupants || 0),
          activeRooms: Number(metricData.activeRooms || 0),
          avgTemp: Number(metricData.avgTemp || 0).toFixed(1),
          activeAlertsCount: Number(metricData.activeAlertsCount || 0),
          totalRooms: Number(metricData.totalRooms || 0),
          roomsReporting: Number(metricData.roomsReporting || 0),
          telemetryCoverage: Number(metricData.telemetryCoverage || 0),
          buildingSnapshots: (metricData.buildingSnapshots || []).map((building) => ({
            ...building,
            totalRooms: Number(building.totalRooms || 0),
            powerKw: Number(building.powerKw || 0).toFixed(1),
          })),
        });
      }
    } catch (error) {
      console.error('Dashboard metrics error:', error);
    } finally {
      setIsLoading(false);
      isFetchingRef.current = false;
    }
  }, [onAssistantDataChange, organizationId]);

  const loadOperationalLists = useCallback(async () => {
    try {
      const [latestAlerts, latestRecommendations] = await Promise.all([
        fetchActiveAlerts(organizationId),
        fetchRecommendations(organizationId),
      ]);

      setAlerts(latestAlerts);
      setRecommendations(latestRecommendations);
      onAssistantDataChange?.(organizationId, { alerts: latestAlerts });
    } catch (error) {
      console.error('Operational data error:', error);
    }
  }, [onAssistantDataChange, organizationId]);

  const triggerRefresh = useCallback(() => {
    loadMetrics(timeRangeRef.current);
    loadOperationalLists();
  }, [loadMetrics, loadOperationalLists]);

  useEffect(() => {
    triggerRefresh();
    const resetFallbackPolling = () => {
      if (fallbackPollTimerRef.current) {
        clearInterval(fallbackPollTimerRef.current);
      }
      fallbackPollTimerRef.current = setInterval(() => {
        triggerRefresh();
      }, 30000);
    };

    resetFallbackPolling();
    const channel = supabase
      .channel('public:telemetry_readings_realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'telemetry_readings',
        },
        () => {
          if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
          }
          debounceTimerRef.current = setTimeout(() => {
            triggerRefresh();
            resetFallbackPolling();
          }, 1000);
        }
      )
      .subscribe((status, err) => {
        if (err) {
          console.warn('Realtime subscription issue:', err.message);
        }
      });

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      if (fallbackPollTimerRef.current) {
        clearInterval(fallbackPollTimerRef.current);
      }
      supabase.removeChannel(channel);
    };
  }, [campusRevision, triggerRefresh]);

  return {
    alerts,
    isLoading,
    loadMetrics,
    metrics,
    recommendations,
  };
}
