import { supabase } from './supabase';
import { fetchOrganizationCampus } from './organizationData';

async function fetchUnscopedCampus() {
  const { data: buildings, error: buildingError } = await supabase
    .from('buildings')
    .select('id, name, code, description');
  if (buildingError) throw buildingError;

  const buildingRows = buildings || [];
  const buildingIds = buildingRows.map((building) => building.id);
  if (!buildingIds.length) return { buildings: [], floors: [], rooms: [] };

  const { data: floors, error: floorError } = await supabase
    .from('Floors')
    .select('id, building_id, floor_number, name')
    .in('building_id', buildingIds)
    .order('floor_number');
  if (floorError) throw floorError;

  const floorRows = floors || [];
  const floorIds = floorRows.map((floor) => floor.id);
  if (!floorIds.length) return { buildings: buildingRows, floors: [], rooms: [] };

  const { data: rooms, error: roomError } = await supabase
    .from('Rooms')
    .select('id, floor_id, room_no, capacity')
    .in('floor_id', floorIds)
    .order('id');
  if (roomError) throw roomError;

  return { buildings: buildingRows, floors: floorRows, rooms: rooms || [] };
}

export async function fetchBuildingStructure(buildingCode = 'All', organizationId = null) {
  const campus = organizationId
    ? await fetchOrganizationCampus(organizationId)
    : await fetchUnscopedCampus();
  const allBuildings = campus.buildings;
  const selectedBuildings =
    buildingCode && buildingCode !== 'All'
      ? allBuildings.filter((building) => building.code === buildingCode)
      : allBuildings;
  const selectedBuildingIds = new Set(selectedBuildings.map((building) => building.id));
  const floors = campus.floors.filter((floor) =>
    selectedBuildingIds.has(floor.building_id)
  );
  const selectedFloorIds = new Set(floors.map((floor) => floor.id));

  return {
    buildings: selectedBuildings,
    floors,
    rooms: campus.rooms.filter((room) => selectedFloorIds.has(room.floor_id)),
  };
}
