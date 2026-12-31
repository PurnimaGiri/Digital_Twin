import { supabase } from './supabase';
import { fetchBuildingStructure } from './dashboardStructure';
import { fetchLatestTelemetryReadings } from './organizationData';

export { fetchActiveAlerts, fetchRecommendations } from './dashboardOperations';

// Unified helper so Dashboard and 3D BuildingView calculate identical stats
export function calculateBuildingSnapshotStats(building, floors, rooms, latestReadingByRoom) {
  const buildingFloorIds = floors
    .filter((floor) => floor.building_id === building.id)
    .map((floor) => floor.id);

  const buildingRooms = rooms.filter((room) =>
    buildingFloorIds.includes(room.floor_id)
  );

  const buildingReadings = buildingRooms
    .map((room) => latestReadingByRoom.get(room.id))
    .filter(Boolean);

  const occupants = buildingReadings.reduce(
    (sum, reading) => sum + Number(reading.occupancy || 0),
    0
  );

  const powerKw = buildingReadings.reduce(
    (sum, reading) => sum + Number(reading.energy_kw || 0),
    0
  );

  const capacity = buildingRooms.reduce(
    (sum, room) => sum + Number(room.capacity || 0),
    0
  );

  return {
    id: building.id,
    code: building.code,
    name: building.name,
    totalRooms: buildingRooms.length,
    roomsReporting: buildingReadings.length,
    totalFloors: buildingFloorIds.length,
    occupants,
    powerKw: powerKw.toFixed(1),
    occupancyPct: capacity ? Math.round((occupants / capacity) * 100) : 0,
  };
}

export async function fetchDashboardMetrics(organizationId = null) {
  try {
    const { buildings, floors, rooms } = await fetchBuildingStructure(
      'All',
      organizationId
    );

    const roomIds = rooms.map((room) => room.id);
    const readings = await fetchLatestTelemetryReadings(roomIds);

    const totalOccupants = readings.reduce(
      (sum, reading) => sum + Number(reading.occupancy || 0),
      0
    );

    const totalPower = readings.reduce(
      (sum, reading) => sum + Number(reading.energy_kw || 0),
      0
    );

    const average = (field) =>
      readings.length
        ? readings.reduce(
            (sum, reading) => sum + Number(reading[field] || 0),
            0
          ) / readings.length
        : 0;

    const latestReadingByRoom = new Map(
      readings.map((reading) => [reading.room_id, reading])
    );

    const buildingSnapshots = buildings.map((building) =>
      calculateBuildingSnapshotStats(building, floors, rooms, latestReadingByRoom)
    );
    const assistantBuildings = buildings.map((building, index) => ({
      ...building,
      ...buildingSnapshots[index],
    }));
    const assistantCampusData = {
      buildings: assistantBuildings,
      floors,
      rooms: rooms.map((room) => ({
        ...room,
        latestReading: latestReadingByRoom.get(room.id) || null,
      })),
    };

    const latestTimestamp = readings.reduce((latest, reading) => {
      if (!reading.recorded_at) return latest;
      if (!latest || new Date(reading.recorded_at) > new Date(latest)) {
        return reading.recorded_at;
      }
      return latest;
    }, null);

    const totalPowerKw = Number(totalPower.toFixed(1));

    return {
      totalPowerKw: totalPowerKw.toFixed(1),
      estimatedDailyEnergyKwh: (totalPowerKw * 24).toFixed(0),
      totalOccupants,
      activeRooms: readings.filter((reading) => Number(reading.occupancy) > 0).length,
      avgTemp: average('temperature').toFixed(1),
      avgHumidity: average('humidity').toFixed(1),
      avgCO2: Math.round(average('co2')),
      totalRooms: rooms.length,
      roomsReporting: readings.length,
      telemetryCoverage: rooms.length
        ? Math.round((readings.length / rooms.length) * 100)
        : 0,
      latestReadingAt: latestTimestamp,
      buildingSnapshots,
      campusData: assistantCampusData,
    };
  } catch (error) {
    console.error('Error in fetchDashboardMetrics:', error);
    return null;
  }
}

/**
 * Fetch historical dashboard metrics from Supabase.
 * Supported periods: 24 hours, 7 days and 30 days.
 */
export async function fetchPeriodMetrics(hours = 24, organizationId = null) {
  try {
    const [periodRes, liveRes] = await Promise.all([
      supabase.rpc('get_dashboard_period_metrics', { p_hours: hours }),
      fetchDashboardMetrics(organizationId),
    ]);

    if (periodRes.error) throw periodRes.error;

    // Combine period-averaged KPIs with live synchronized buildingSnapshots
    return {
      ...(periodRes.data || {}),
      totalRooms: liveRes?.totalRooms ?? periodRes.data?.totalRooms,
      roomsReporting: liveRes?.roomsReporting ?? periodRes.data?.roomsReporting,
      telemetryCoverage:
        liveRes?.telemetryCoverage ?? periodRes.data?.telemetryCoverage,
      activeAlertsCount: liveRes?.activeAlertsCount ?? periodRes.data?.activeAlertsCount,
      buildingSnapshots:
        liveRes?.buildingSnapshots || periodRes.data?.buildingSnapshots || [],
      campusData: liveRes?.campusData || periodRes.data?.campusData,
    };
  } catch (error) {
    console.error('Error fetching period metrics:', error);
    return null;
  }
}

/**
 * Building Explorer: floors, rooms and latest telemetry.
 */
export async function getBuildingSnapshot(buildingCode = 'SVH') {
  try {
    const { buildings, floors, rooms } = await fetchBuildingStructure(buildingCode);

    const building = buildings[0];

    if (!building) {
      throw new Error(`Building ${buildingCode} not found`);
    }

    const readings = await fetchLatestTelemetryReadings(rooms.map((room) => room.id));

    const latestByRoom = new Map(
      readings.map((reading) => [reading.room_id, reading])
    );

    const enrichedRooms = rooms.map((room) => {
      const floor = floors.find((item) => item.id === room.floor_id);

      return {
        ...room,
        name: room.room_no,
        room_number: room.room_no,
        latestReading: latestByRoom.get(room.id) || {
          occupancy: 0,
          temperature: 0,
          humidity: 0,
          co2: 0,
          energy_kw: 0,
          recorded_at: null,
        },
        floor,
      };
    });

    return {
      building,
      floors,
      rooms: enrichedRooms,
    };
  } catch (error) {
    console.error('Error in getBuildingSnapshot:', error);
    return null;
  }
}

export function subscribeToTelemetry(onNewReading) {
  return supabase
    .channel('global_telemetry')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'telemetry_readings',
      },
      (payload) => {
        if (typeof onNewReading === 'function') {
          onNewReading(payload);
        }
      }
    )
    .subscribe();
}
