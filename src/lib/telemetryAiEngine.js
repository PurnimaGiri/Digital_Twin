import { supabase } from './supabase';
import { fetchOrganizationCampus } from './organizationData';

const TELEMETRY_PAGE_SIZE = 1000;
const scansInFlight = new Map();
const queuedScans = new Set();

const RULES = {
  idleLoad: 'phantom_idle_load',
  overcooling: 'overcooling_hvac',
  highCo2: 'high_co2_ventilation',
  peakEnergy: 'peak_energy_spike',
  thermalComfort: 'thermal_comfort_warning',
};

function requireOrganizationId(organizationId) {
  if (typeof organizationId !== 'string' || !organizationId.trim()) {
    throw new Error('Your organization is not available for AI Scan.');
  }
  return organizationId;
}

function asNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function displayNumber(value, decimals = 2) {
  const number = asNumber(value);
  if (number === null) return '—';
  return Number.isInteger(number)
    ? String(number)
    : number.toFixed(decimals).replace(/0+$/, '').replace(/\.$/, '');
}

async function fetchLatestOrganizationReadings(roomIds) {
  if (!roomIds.length) return [];

  const latestByRoom = new Map();
  for (let offset = 0; latestByRoom.size < roomIds.length; offset += TELEMETRY_PAGE_SIZE) {
    const { data, error } = await supabase
      .from('telemetry_readings')
      .select('id, room_id, occupancy, temperature, humidity, co2, energy_kw, recorded_at')
      .in('room_id', roomIds)
      .order('recorded_at', { ascending: false })
      .range(offset, offset + TELEMETRY_PAGE_SIZE - 1);
    if (error) throw error;

    (data || []).forEach((reading) => {
      if (!latestByRoom.has(reading.room_id)) {
        latestByRoom.set(reading.room_id, reading);
      }
    });
    if (!data || data.length < TELEMETRY_PAGE_SIZE) break;
  }
  return Array.from(latestByRoom.values());
}

export async function fetchOrganizationTelemetryContext(organizationId) {
  const campus = await fetchOrganizationCampus(organizationId);
  const roomIds = campus.rooms.map((room) => room.id);
  const readings = await fetchLatestOrganizationReadings(roomIds);
  return { ...campus, readings };
}

function buildRuleFindings(reading, room, floor, building) {
  const occupancy = asNumber(reading.occupancy);
  const temperature = asNumber(reading.temperature);
  const humidity = asNumber(reading.humidity);
  const co2 = asNumber(reading.co2);
  const energyKw = asNumber(reading.energy_kw);
  const roomNo = room.room_no ?? room.id;
  const buildingName = building.name || building.code || 'Building';
  const floorName = floor.name || `Floor ${floor.floor_number}`;
  const location = `${buildingName} · ${floorName} · Room ${roomNo}`;
  const findings = [];

  if (occupancy === 0 && energyKw !== null && energyKw > 0.5) {
    const monthlyKwh = (energyKw * 8 * 30).toFixed(0);
    const monthlyRupees = (energyKw * 8 * 30 * 8).toFixed(0);
    findings.push({
      ruleType: RULES.idleLoad,
      severity: 'high',
      recommendationType: 'energy',
      message: `Idle power waste in ${location}: ${displayNumber(energyKw)} kW running with 0 occupants.`,
      title: `Reduce idle load in Room ${roomNo}`,
      description:
        `Schedule auto-shutoff / Eco Mode for Room ${roomNo} when unoccupied. ` +
        `Est. saving: ~${monthlyKwh} kWh/mo (~₹${monthlyRupees}/mo).`,
    });
  }

  if (occupancy === 0 && temperature !== null && temperature < 23) {
    findings.push({
      ruleType: RULES.overcooling,
      severity: 'medium',
      recommendationType: 'hvac',
      message:
        `Overcooling in ${location}: AC maintaining ${displayNumber(temperature, 1)}°C with 0 occupants.`,
      title: `Reduce overcooling in Room ${roomNo}`,
      description:
        `Raise empty-room HVAC setpoint from ${displayNumber(temperature, 1)}°C to 26°C to reduce compressor load.`,
    });
  }

  if (co2 !== null && co2 > 1000) {
    findings.push({
      ruleType: RULES.highCo2,
      severity: 'high',
      recommendationType: 'ventilation',
      message:
        `High CO₂ in ${location}: ${displayNumber(co2, 0)} ppm (${displayNumber(occupancy)} occupants).`,
      title: `Improve ventilation in Room ${roomNo}`,
      description:
        `Increase fresh-air intake / ventilation in Room ${roomNo} during occupied hours.`,
    });
  }

  if (energyKw !== null && energyKw > 5) {
    findings.push({
      ruleType: RULES.peakEnergy,
      severity: 'high',
      recommendationType: 'energy',
      message: `High load spike in ${location}: ${displayNumber(energyKw)} kW.`,
      title: `Inspect peak load in Room ${roomNo}`,
      description:
        `Inspect heavy loads / HVAC staging in Room ${roomNo} to avoid peak demand penalties.`,
    });
  }

  if (
    occupancy !== null &&
    occupancy > 0 &&
    ((temperature !== null && temperature > 27) || (humidity !== null && humidity > 70))
  ) {
    findings.push({
      ruleType: RULES.thermalComfort,
      severity: 'medium',
      recommendationType: 'temperature',
      message:
        `Comfort warning in ${location}: ${displayNumber(temperature, 1)}°C, ` +
        `${displayNumber(humidity, 1)}% humidity with ${displayNumber(occupancy)} occupants.`,
      title: `Improve comfort in Room ${roomNo}`,
      description:
        `Adjust cooling or dehumidification setpoints for occupied Room ${roomNo}.`,
    });
  }

  return findings.map((finding) => ({
    ...finding,
    roomId: room.id,
  }));
}

async function performOrganizationTelemetryAnalysis(organizationId) {
  requireOrganizationId(organizationId);

  const { buildings, floors, rooms, readings } =
    await fetchOrganizationTelemetryContext(organizationId);
  const roomIds = rooms.map((room) => room.id);
  if (!roomIds.length || !readings.length) {
    return {
      roomCount: rooms.length,
      roomsWithTelemetry: readings.length,
      alertsCreated: 0,
      recommendationsCreated: 0,
    };
  }

  const roomMap = new Map(rooms.map((room) => [room.id, room]));
  const floorMap = new Map(floors.map((floor) => [floor.id, floor]));
  const buildingMap = new Map(buildings.map((building) => [building.id, building]));
  const findings = [];
  readings.forEach((reading) => {
    const room = roomMap.get(reading.room_id);
    const floor = room && floorMap.get(room.floor_id);
    const building = floor && buildingMap.get(floor.building_id);
    if (room && floor && building) {
      findings.push(...buildRuleFindings(reading, room, floor, building));
    }
  });
  if (!findings.length) {
    return {
      roomCount: rooms.length,
      roomsWithTelemetry: readings.length,
      alertsCreated: 0,
      recommendationsCreated: 0,
    };
  }

  const { data: activeAlerts, error: alertsError } = await supabase
    .from('alerts')
    .select('id, room_id, alert_type')
    .eq('organization_id', organizationId)
    .eq('status', 'active')
    .in('room_id', roomIds);
  if (alertsError) throw alertsError;

  const activeByRule = new Map();
  (activeAlerts || []).forEach((alert) => {
    const key = `${alert.room_id}:${alert.alert_type}`;
    if (!activeByRule.has(key)) activeByRule.set(key, alert);
  });

  const alertRowsToInsert = findings
    .filter((finding) => !activeByRule.has(`${finding.roomId}:${finding.ruleType}`))
    .map((finding) => ({
      organization_id: organizationId,
      room_id: finding.roomId,
      alert_type: finding.ruleType,
      severity: finding.severity,
      message: finding.message,
      status: 'active',
    }));

  let insertedAlerts = [];
  if (alertRowsToInsert.length) {
    const { data, error } = await supabase
      .from('alerts')
      .insert(alertRowsToInsert)
      .select('id, room_id, alert_type');
    if (error) throw error;
    insertedAlerts = data || [];
    if (insertedAlerts.length !== alertRowsToInsert.length) {
      throw new Error('Some organization alerts could not be confirmed after insertion.');
    }
  }

  const alertByRule = new Map(activeByRule);
  insertedAlerts.forEach((alert) => {
    alertByRule.set(`${alert.room_id}:${alert.alert_type}`, alert);
  });

  const alertIds = [...new Set(findings
    .map((finding) => alertByRule.get(`${finding.roomId}:${finding.ruleType}`)?.id)
    .filter(Boolean))];
  const recommendationsByAlertId = new Set();
  if (alertIds.length) {
    const { data, error } = await supabase
      .from('recommendations')
      .select('id, alert_id')
      .in('alert_id', alertIds)
      .in('room_id', roomIds);
    if (error) throw error;
    (data || []).forEach((recommendation) => recommendationsByAlertId.add(recommendation.alert_id));
  }

  const recommendationRows = [];
  findings.forEach((finding) => {
    const alert = alertByRule.get(`${finding.roomId}:${finding.ruleType}`);
    if (!alert) return;
    if (recommendationsByAlertId.has(alert.id)) return;
    recommendationsByAlertId.add(alert.id);
    recommendationRows.push({
      organization_id: organizationId,
      alert_id: alert.id,
      room_id: finding.roomId,
      title: finding.title,
      description: finding.description,
      recommendation_type: finding.recommendationType,
      priority: finding.severity,
      status: 'pending',
    });
  });

  if (recommendationRows.length) {
    const { error } = await supabase.from('recommendations').insert(recommendationRows);
    if (error) throw error;
  }

  return {
    roomCount: rooms.length,
    roomsWithTelemetry: readings.length,
    alertsCreated: insertedAlerts.length,
    recommendationsCreated: recommendationRows.length,
  };
}

export function analyzeOrganizationTelemetry(organizationId) {
  try {
    requireOrganizationId(organizationId);
  } catch (error) {
    return Promise.reject(error);
  }
  const existingScan = scansInFlight.get(organizationId);
  if (existingScan) {
    queuedScans.add(organizationId);
    return existingScan;
  }

  const scanPromise = (async () => {
    let result;
    do {
      queuedScans.delete(organizationId);
      result = await performOrganizationTelemetryAnalysis(organizationId);
    } while (queuedScans.has(organizationId));
    return result;
  })().finally(() => {
    scansInFlight.delete(organizationId);
    queuedScans.delete(organizationId);
  });
  scansInFlight.set(organizationId, scanPromise);
  return scanPromise;
}

export function getCurrentReadingSummary(ruleType, reading) {
  if (!reading) return 'No current telemetry reading.';
  const occupancy = displayNumber(reading.occupancy);
  const energyKw = asNumber(reading.energy_kw);

  switch (ruleType) {
    case RULES.idleLoad: {
      if (energyKw === null) return `${occupancy} occupants.`;
      const monthlyKwh = (energyKw * 8 * 30).toFixed(0);
      const monthlyRupees = (energyKw * 8 * 30 * 8).toFixed(0);
      return (
        `${displayNumber(energyKw)} kW, ${occupancy} occupants. Current estimate: ` +
        `~${monthlyKwh} kWh/mo (~₹${monthlyRupees}/mo).`
      );
    }
    case RULES.overcooling:
      return `${displayNumber(reading.temperature, 1)}°C, ${occupancy} occupants.`;
    case RULES.highCo2:
      return `${displayNumber(reading.co2, 0)} ppm CO₂, ${occupancy} occupants.`;
    case RULES.peakEnergy:
      return `${displayNumber(energyKw)} kW.`;
    case RULES.thermalComfort:
      return (
        `${displayNumber(reading.temperature, 1)}°C, ${displayNumber(reading.humidity, 1)}% humidity, ` +
        `${occupancy} occupants.`
      );
    default:
      return 'Telemetry available.';
  }
}

export async function simulateOrganizationTelemetry(organizationId) {
  if (!organizationId) throw new Error('Your organization is not available.');
  const { rooms, readings } = await fetchOrganizationTelemetryContext(organizationId);
  if (!rooms.length) throw new Error('Add rooms to this organization before simulating readings.');
  if (readings.length) throw new Error('This organization already has telemetry readings.');

  const scenarios = [
    { occupancy: 0, temperature: 22, humidity: 45, co2: 620, energy_kw: 0.9 },
    { occupancy: 14, temperature: 25, humidity: 48, co2: 1320, energy_kw: 2.1 },
    { occupancy: 8, temperature: 25, humidity: 54, co2: 720, energy_kw: 6.2 },
    { occupancy: 12, temperature: 29, humidity: 74, co2: 850, energy_kw: 3.2 },
  ];
  const baseTime = Date.now();
  const sampleRows = rooms.map((room, index) => ({
    room_id: room.id,
    ...scenarios[index % scenarios.length],
    recorded_at: new Date(baseTime + index).toISOString(),
  }));

  const { error } = await supabase.from('telemetry_readings').insert(sampleRows);
  if (error) throw error;
  return sampleRows.length;
}
