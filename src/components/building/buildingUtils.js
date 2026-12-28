export function formatTimeAgo(timestamp) {
  if (!timestamp) return 'No readings';
  const seconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000)
  );
  if (seconds < 60) return `${seconds} sec ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  return `${Math.floor(seconds / 3600)} hr ago`;
}

export function getRoomStatus(room) {
  const reading = room.latestReading || {};
  const occupancy = Number(reading.occupancy || 0);
  const co2 = Number(reading.co2_level || reading.co2 || 0);
  const power = Number(reading.power_kw || reading.energy_kw || 0);

  if (co2 > 1200) {
    return { label: 'Critical CO₂', color: 'red', hex: '#ef4444' };
  }
  if (co2 > 1000) {
    return { label: 'CO₂ Warning', color: 'amber', hex: '#f59e0b' };
  }
  if (occupancy === 0 && power > 1.5) {
    return { label: 'Idle Waste', color: 'amber', hex: '#f59e0b' };
  }
  if (occupancy > 0) {
    return { label: 'Occupied', color: 'green', hex: '#10b981' };
  }
  return { label: 'Available', color: 'slate', hex: '#94a3b8' };
}

export function getBuildingStats(rooms = []) {
  const validRooms = rooms.filter((room) => room.latestReading);
  const occupancy = validRooms.reduce(
    (sum, room) => sum + Number(room.latestReading.occupancy || 0),
    0
  );
  const power = validRooms.reduce(
    (sum, room) =>
      sum + Number(room.latestReading.power_kw || room.latestReading.energy_kw || 0),
    0
  );
  const capacity = rooms.reduce(
    (sum, room) => sum + Number(room.capacity || 0),
    0
  );
  const hasCriticalAlert = validRooms.some(
    (room) => Number(room.latestReading.co2_level || room.latestReading.co2 || 0) > 1200
  );

  return {
    occupancy,
    power,
    capacity,
    occupancyPct: capacity ? Math.round((occupancy / capacity) * 100) : 0,
    hasCriticalAlert,
  };
}
