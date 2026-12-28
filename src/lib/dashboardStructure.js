import { supabase } from './supabase';

export async function fetchBuildingStructure(buildingCode = 'All', organizationId = null) {
  let buildingQuery = supabase
    .from('buildings')
    .select('id, name, code, description');
  if (organizationId) {
    buildingQuery = buildingQuery.eq('organization_id', organizationId);
  }

  const { data: buildings, error: buildingError } = await buildingQuery;
  if (buildingError) throw buildingError;

  const allBuildings = buildings || [];
  const selectedBuildings =
    buildingCode && buildingCode !== 'All'
      ? allBuildings.filter((building) => building.code === buildingCode)
      : allBuildings;
  const buildingIds = selectedBuildings.map((building) => building.id);

  if (!buildingIds.length) {
    return { buildings: [], floors: [], rooms: [] };
  }

  const { data: floors, error: floorError } = await supabase
    .from('Floors')
    .select('id, building_id, floor_number, name')
    .in('building_id', buildingIds)
    .order('floor_number');

  if (floorError) throw floorError;

  const floorIds = (floors || []).map((floor) => floor.id);

  if (!floorIds.length) {
    return { buildings: selectedBuildings, floors: [], rooms: [] };
  }

  const { data: rooms, error: roomError } = await supabase
    .from('Rooms')
    .select('id, floor_id, room_no, capacity')
    .in('floor_id', floorIds)
    .order('id');

  if (roomError) throw roomError;

  return {
    buildings: selectedBuildings,
    floors: floors || [],
    rooms: rooms || [],
  };
}
