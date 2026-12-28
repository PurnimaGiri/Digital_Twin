import { useCallback, useEffect, useRef, useState } from 'react';
import { subscribeToTelemetry } from '../lib/dashboardData';
import {
  fetchOrganizationCampus,
  fetchLatestTelemetryReadings,
} from '../lib/organizationData';

export function useBuildingCampusData(organizationId, campusRevision) {
  const [campusData, setCampusData] = useState({
    buildings: [],
    floors: [],
    rooms: [],
  });
  const [allSnapshots, setAllSnapshots] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [dataError, setDataError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const debounceTimerRef = useRef(null);

  const loadAllCampusData = useCallback(async (showLoader = false) => {
    if (showLoader) setIsLoading(true);
    try {
      setDataError(null);
      const campus = await fetchOrganizationCampus(organizationId);
      const readings = await fetchLatestTelemetryReadings(
        campus.rooms.map((room) => room.id)
      );
      const latestByRoom = new Map();
      readings.forEach((reading) => {
        const previous = latestByRoom.get(reading.room_id);
        if (
          !previous ||
          new Date(reading.recorded_at) > new Date(previous.recorded_at)
        ) {
          latestByRoom.set(reading.room_id, reading);
        }
      });

      const snapshotMap = {};
      campus.buildings.forEach((building) => {
        const floors = campus.floors.filter((floor) => floor.building_id === building.id);
        const floorIds = new Set(floors.map((floor) => floor.id));
        const rooms = campus.rooms
          .filter((room) => floorIds.has(room.floor_id))
          .map((room) => {
            const floor = floors.find((item) => item.id === room.floor_id);
            return {
              ...room,
              name: room.room_no,
              room_number: room.room_no,
              latestReading: latestByRoom.get(room.id) || null,
              floor,
            };
          });
        snapshotMap[building.code] = { building, floors, rooms };
      });

      setCampusData(campus);
      setAllSnapshots(snapshotMap);
      setLastUpdated(new Date());
    } catch (error) {
      console.error('Building Explorer error:', error);
      setDataError(error.message || 'Failed to load building data.');
    } finally {
      setIsLoading(false);
    }
  }, [campusRevision, organizationId]);

  useEffect(() => {
    loadAllCampusData(true);
  }, [loadAllCampusData]);

  useEffect(() => {
    const subscription = subscribeToTelemetry(() => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        loadAllCampusData(false);
      }, 1500);
    });

    const fallbackInterval = setInterval(() => {
      loadAllCampusData(false);
    }, 30000);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      clearInterval(fallbackInterval);
      if (subscription && typeof subscription.unsubscribe === 'function') {
        subscription.unsubscribe();
      }
    };
  }, [loadAllCampusData]);

  return {
    campusData,
    allSnapshots,
    isLoading,
    dataError,
    lastUpdated,
    loadAllCampusData,
  };
}
