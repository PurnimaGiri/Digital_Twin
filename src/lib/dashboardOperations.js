import { supabase } from './supabase';
import { fetchBuildingStructure } from './dashboardStructure';

function attachLocation(record, locationData) {
  const room = locationData.rooms.find((item) => item.id === record.room_id);
  const floor = locationData.floors.find((item) => item.id === room?.floor_id);
  const building = locationData.buildings.find((item) => item.id === floor?.building_id);

  return {
    ...record,
    code: record.alert_type || record.id,
    rooms: room
      ? {
          name: room.room_no,
          room_number: room.room_no,
          floors: floor
            ? {
                name: floor.name,
                buildings: building || null,
              }
            : null,
        }
      : null,
  };
}

export async function fetchActiveAlerts(organizationId) {
  try {
    if (!organizationId) return [];
    const [campus, alertsResult] = await Promise.all([
      fetchBuildingStructure('All', organizationId),
      supabase
        .from('alerts')
        .select('id, room_id, alert_type, severity, message, status, created_at')
        .eq('organization_id', organizationId)
        .in('status', ['active', 'acknowledged'])
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

    if (alertsResult.error) throw alertsResult.error;
    const roomIds = new Set(campus.rooms.map((room) => room.id));
    const alerts = (alertsResult.data || []).filter((alert) =>
      roomIds.has(alert.room_id)
    );
    return alerts.map((alert) => attachLocation(alert, campus));
  } catch (error) {
    console.error('Error fetching alerts:', error);
    return [];
  }
}

export async function fetchRecommendations(organizationId) {
  try {
    if (!organizationId) return [];
    const campus = await fetchBuildingStructure('All', organizationId);
    const { rooms } = campus;
    const roomIds = rooms.map((room) => room.id);
    if (!roomIds.length) return [];

    const { data: recommendations, error } = await supabase
      .from('recommendations')
      .select(
        'id, room_id, title, description, recommendation_type, priority, status, created_at'
      )
      .in('room_id', roomIds)
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) throw error;

    return (recommendations || []).map((item) => attachLocation(item, campus));
  } catch (error) {
    console.error('Error fetching recommendations:', error);
    return [];
  }
}
