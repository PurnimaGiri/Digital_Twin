import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  fetchOrganizationTelemetryContext,
  getCurrentReadingSummary,
} from '../lib/telemetryAiEngine';

export default function useAlertsData(organizationId, campusRevision) {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasTelemetry, setHasTelemetry] = useState(false);
  const [hasRooms, setHasRooms] = useState(false);
  const [assistantCampusData, setAssistantCampusData] = useState(null);
  const [organizationRoomIds, setOrganizationRoomIds] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');
  const debounceRef = useRef(null);

  const loadAlertsData = useCallback(async () => {
    try {
      setErrorMessage('');
      if (!organizationId) {
        setAlerts([]);
        setOrganizationRoomIds([]);
        setHasRooms(false);
        setHasTelemetry(false);
        setAssistantCampusData(null);
        return;
      }

      const campus = await fetchOrganizationTelemetryContext(organizationId);
      const { buildings, floors, rooms, readings } = campus;
      const roomIds = rooms.map((room) => room.id);
      const readingMap = new Map(readings.map((reading) => [reading.room_id, reading]));
      setAssistantCampusData({
        ...campus,
        rooms: rooms.map((room) => ({
          ...room,
          latestReading: readingMap.get(room.id) || null,
        })),
      });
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
      const mappedAlerts = (alertRows || []).map((item) => {
        const room = roomMap.get(item.room_id);
        const floor = room ? floorMap.get(room.floor_id) : null;
        const building = floor ? buildingMap.get(floor.building_id) : null;
        const code = building?.code || 'MAIN';
        const buildingLabel = building?.name || code;
        const severity = String(item.severity || 'low').toLowerCase();
        const status = String(item.status || 'active').toLowerCase();

        return {
          ...item,
          severity,
          status,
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
          severityLabel: severity.charAt(0).toUpperCase() + severity.slice(1),
          statusLabel: status.charAt(0).toUpperCase() + status.slice(1),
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
      if (debounceRef.current) clearTimeout(debounceRef.current);
      supabase.removeChannel(channel);
    };
  }, [loadAlertsData, organizationId, campusRevision]);

  return {
    alerts,
    assistantCampusData,
    errorMessage,
    hasRooms,
    hasTelemetry,
    loading,
    loadAlertsData,
    organizationRoomIds,
    setErrorMessage,
  };
}
