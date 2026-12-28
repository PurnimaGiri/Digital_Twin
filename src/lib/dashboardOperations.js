import { supabase } from './supabase';
import { fetchBuildingStructure } from './dashboardStructure';

async function fetchRoomLocations(roomIds) {
  if (!roomIds.length) {
    return {
      rooms: [],
      floors: [],
      buildings: [],
    };
  }

  const { data: rooms, error: roomError } = await supabase
    .from('Rooms')
    .select('id, room_no, floor_id')
    .in('id', roomIds);

  if (roomError) throw roomError;

  const floorIds = [...new Set((rooms || []).map((room) => room.floor_id))];

  if (!floorIds.length) {
    return {
      rooms: rooms || [],
      floors: [],
      buildings: [],
    };
  }

  const { data: floors, error: floorError } = await supabase
    .from('Floors')
    .select('id, name, building_id')
    .in('id', floorIds);

  if (floorError) throw floorError;

  const buildingIds = [...new Set((floors || []).map((floor) => floor.building_id))];
  const { data: buildings, error: buildingError } = await supabase
    .from('buildings')
    .select('id, name, code')
    .in('id', buildingIds);

  if (buildingError) throw buildingError;

  return {
    rooms: rooms || [],
    floors: floors || [],
    buildings: buildings || [],
  };
}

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
    const { rooms } = await fetchBuildingStructure('All', organizationId);
    const roomIds = rooms.map((room) => room.id);
    if (!roomIds.length) return [];

    const { data: alerts, error } = await supabase
      .from('alerts')
      .select('id, room_id, alert_type, severity, message, status, created_at')
      .eq('organization_id', organizationId)
      .in('status', ['active', 'acknowledged'])
      .in('room_id', roomIds)
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) throw error;

    const locations = await fetchRoomLocations([
      ...new Set((alerts || []).map((alert) => alert.room_id).filter(Boolean)),
    ]);

    return (alerts || []).map((alert) => attachLocation(alert, locations));
  } catch (error) {
    console.error('Error fetching alerts:', error);
    return [];
  }
}

export async function fetchRecommendations(organizationId) {
  try {
    if (!organizationId) return [];
    const { rooms } = await fetchBuildingStructure('All', organizationId);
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

    const locations = await fetchRoomLocations([
      ...new Set((recommendations || []).map((item) => item.room_id).filter(Boolean)),
    ]);

    return (recommendations || []).map((item) => attachLocation(item, locations));
  } catch (error) {
    console.error('Error fetching recommendations:', error);
    return [];
  }
}
