import { supabase } from './supabase';

const PAGE_SIZE = 1000;
const CAMPUS_CACHE_TTL_MS = 15000;
const campusCache = new Map();
const campusRequests = new Map();
const latestReadingRequests = new Map();

async function loadOrganizationCampus(organizationId) {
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

export function invalidateOrganizationCampusCache(organizationId) {
  if (organizationId) {
    campusCache.delete(organizationId);
    campusRequests.delete(organizationId);
    return;
  }

  campusCache.clear();
  campusRequests.clear();
}

export async function fetchOrganizationCampus(organizationId) {
  if (!organizationId) {
    return { buildings: [], floors: [], rooms: [] };
  }

  const cached = campusCache.get(organizationId);
  if (cached && cached.expiresAt > Date.now()) return cached.data;

  const inFlight = campusRequests.get(organizationId);
  if (inFlight) return inFlight;

  let request;
  request = loadOrganizationCampus(organizationId)
    .then((data) => {
      if (campusRequests.get(organizationId) === request) {
        campusCache.set(organizationId, {
          data,
          expiresAt: Date.now() + CAMPUS_CACHE_TTL_MS,
        });
      }
      return data;
    })
    .finally(() => {
      if (campusRequests.get(organizationId) === request) {
        campusRequests.delete(organizationId);
      }
    });

  campusRequests.set(organizationId, request);
  return request;
}

export async function fetchTelemetryReadings(roomIds, { from, to } = {}) {
  if (!roomIds?.length) return [];

  const readings = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    let query = supabase
      .from('telemetry_readings')
      .select('room_id, occupancy, temperature, co2, energy_kw, recorded_at')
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

async function loadLatestTelemetryReadings(roomIds) {
  if (!roomIds?.length) return [];

  const { data: latestData, error: latestError } = await supabase
    .from('latest_room_telemetry')
    .select('room_id, occupancy, temperature, humidity, co2, energy_kw, recorded_at')
    .in('room_id', roomIds);

  if (!latestError && latestData) return latestData;

  const latestByRoom = new Map();
  for (let offset = 0; latestByRoom.size < roomIds.length; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('telemetry_readings')
      .select('room_id, occupancy, temperature, humidity, co2, energy_kw, recorded_at')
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

export async function fetchLatestTelemetryReadings(roomIds) {
  if (!roomIds?.length) return [];

  const key = JSON.stringify([...roomIds].sort((a, b) => String(a).localeCompare(String(b))));
  const inFlight = latestReadingRequests.get(key);
  if (inFlight) return inFlight;

  let request;
  request = loadLatestTelemetryReadings(roomIds).finally(() => {
    if (latestReadingRequests.get(key) === request) {
      latestReadingRequests.delete(key);
    }
  });
  latestReadingRequests.set(key, request);
  return request;
}
