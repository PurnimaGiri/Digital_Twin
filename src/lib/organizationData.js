import { supabase } from './supabase';

const PAGE_SIZE = 1000;

export async function fetchOrganizationCampus(organizationId) {
  if (!organizationId) {
    return { buildings: [], floors: [], rooms: [] };
  }

  const { data: buildings, error: buildingsError } = await supabase
    .from('buildings')
    .select('id, name, code, description')
    .eq('organization_id', organizationId)
    .order('name');

  if (buildingsError) throw buildingsError;

  const buildingIds = (buildings || []).map((building) => building.id);
  if (!buildingIds.length) {
    return { buildings: [], floors: [], rooms: [] };
  }

  const { data: floors, error: floorsError } = await supabase
    .from('Floors')
    .select('id, building_id, floor_number, name')
    .in('building_id', buildingIds)
    .order('floor_number');

  if (floorsError) throw floorsError;

  const floorIds = (floors || []).map((floor) => floor.id);
  if (!floorIds.length) {
    return { buildings: buildings || [], floors: [], rooms: [] };
  }

  const { data: rooms, error: roomsError } = await supabase
    .from('Rooms')
    .select('id, floor_id, room_no, capacity')
    .in('floor_id', floorIds)
    .order('room_no');

  if (roomsError) throw roomsError;
  return { buildings: buildings || [], floors: floors || [], rooms: rooms || [] };
}

export async function fetchTelemetryReadings(roomIds, { from, to } = {}) {
  if (!roomIds?.length) return [];

  const readings = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    let query = supabase
      .from('telemetry_readings')
      .select('id, room_id, occupancy, temperature, humidity, co2, energy_kw, recorded_at')
      .in('room_id', roomIds)
      .order('recorded_at', { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (from) query = query.gte('recorded_at', from);
    if (to) query = query.lt('recorded_at', to);

    const { data, error } = await query;
    if (error) throw error;
    readings.push(...(data || []));
    if (!data || data.length < PAGE_SIZE) break;
  }

  return readings;
}

export async function fetchLatestTelemetryReadings(roomIds) {
  if (!roomIds?.length) return [];

  const { data: latestData, error: latestError } = await supabase
    .from('latest_room_telemetry')
    .select('id, room_id, occupancy, temperature, humidity, co2, energy_kw, recorded_at')
    .in('room_id', roomIds);

  if (!latestError && latestData) return latestData;

  const latestByRoom = new Map();
  for (let offset = 0; latestByRoom.size < roomIds.length; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('telemetry_readings')
      .select('id, room_id, occupancy, temperature, humidity, co2, energy_kw, recorded_at')
      .in('room_id', roomIds)
      .order('recorded_at', { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) throw error;
    if (!data?.length) break;
    data.forEach((reading) => {
      if (!latestByRoom.has(reading.room_id)) {
        latestByRoom.set(reading.room_id, reading);
      }
    });
    if (data.length < PAGE_SIZE) break;
  }

  return Array.from(latestByRoom.values());
}
