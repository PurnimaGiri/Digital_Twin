import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  fetchOrganizationTelemetryContext,
  getCurrentReadingSummary,
} from '../lib/telemetryAiEngine';

export default function useRecommendationsData(organizationId, campusRevision) {
  const [recommendations, setRecommendations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasTelemetry, setHasTelemetry] = useState(false);
  const [hasRooms, setHasRooms] = useState(false);
  const [organizationRoomIds, setOrganizationRoomIds] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');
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
        .select(
          'id, room_id, alert_id, title, description, recommendation_type, priority, status, created_at'
        )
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

  return {
    errorMessage,
    fetchRecommendations,
    hasRooms,
    hasTelemetry,
    isLoading,
    organizationRoomIds,
    recommendations,
    setErrorMessage,
  };
}
