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

export default function useDashboardData(organizationId, campusRevision, timeRange) {
  const [isLoading, setIsLoading] = useState(true);
  const [metrics, setMetrics] = useState(INITIAL_METRICS);
  const [alerts, setAlerts] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [activeAlertCount, setActiveAlertCount] = useState(0);
  const timeRangeRef = useRef(timeRange);
  const isFetchingRef = useRef(false);
  const debounceTimerRef = useRef(null);
  const fallbackPollTimerRef = useRef(null);

  useEffect(() => {
    timeRangeRef.current = timeRange;
  }, [timeRange]);

  useEffect(() => {
    let mounted = true;

    const fetchAlertCount = async () => {
      if (!organizationId) {
        if (mounted) {
          setActiveAlertCount(0);
          setMetrics((previous) => ({ ...previous, activeAlertsCount: 0 }));
        }
        return;
      }

      const { count, error } = await supabase
        .from('alerts')
        .select('id', { count: 'exact', head: true })
        .eq('organization_id', organizationId)
        .eq('status', 'active');

      if (error) {
        console.error('Dashboard alert count error:', error);
        return;
      }

      if (mounted) {
        const activeCount = count || 0;
        setActiveAlertCount(activeCount);
        setMetrics((previous) => ({ ...previous, activeAlertsCount: activeCount }));
      }
    };

    fetchAlertCount();

    const channel = supabase
      .channel(`dashboard-alert-count-${organizationId || 'none'}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'alerts',
        },
        fetchAlertCount
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [organizationId]);

  const loadMetrics = useCallback(async (period = timeRangeRef.current) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      setIsLoading(true);
      const data = await fetchPeriodMetrics(PERIOD_HOURS[period] || 24, organizationId);

      if (data) {
        setMetrics({
          ...data,
          totalPowerKw: Number(data.totalPowerKw || 0).toFixed(1),
          estimatedDailyEnergyKwh: Number(data.estimatedEnergyKwh || 0).toFixed(1),
          totalOccupants: Number(data.totalOccupants || 0),
          activeRooms: Number(data.activeRooms || 0),
          avgTemp: Number(data.avgTemp || 0).toFixed(1),
          activeAlertsCount: Number(data.activeAlertsCount || 0),
          totalRooms: Number(data.totalRooms || 0),
          roomsReporting: Number(data.roomsReporting || 0),
          telemetryCoverage: Number(data.telemetryCoverage || 0),
          buildingSnapshots: (data.buildingSnapshots || []).map((building) => ({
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
  }, [organizationId]);

  const loadOperationalLists = useCallback(async () => {
    try {
      const [latestAlerts, latestRecommendations] = await Promise.all([
        fetchActiveAlerts(organizationId),
        fetchRecommendations(organizationId),
      ]);

      setAlerts(latestAlerts);
      setRecommendations(latestRecommendations);
    } catch (error) {
      console.error('Operational data error:', error);
    }
  }, [organizationId]);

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
    activeAlertCount,
    alerts,
    isLoading,
    loadMetrics,
    metrics,
    recommendations,
  };
}
