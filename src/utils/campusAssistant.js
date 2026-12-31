const INTENT_WORDS = {
  power: new Set([
    'power', 'energy', 'electricity', 'ac', 'load', 'kw', 'watt', 'bijli',
    'light', 'bill', 'kharcha', 'zyada',
  ]),
  idle: new Set([
    'waste', 'idle', 'empty', 'vacant', 'unused', 'khali', 'khaali', 'band',
    'bekar', 'barbad',
  ]),
  occupancy: new Set([
    'occupancy', 'people', 'students', 'crowded', 'crowd', 'busy', 'bheed',
    'log', 'bachhe', 'kitne', 'kitna', 'kitni',
  ]),
  alerts: new Set([
    'alert', 'alerts', 'issue', 'problem', 'warning', 'critical', 'dikkat',
    'khabar', 'error', 'fault',
  ]),
  summary: new Set([
    'status', 'summary', 'report', 'overview', 'haal', 'kaisa', 'kaisi',
    'batao', 'show', 'check', 'sab',
  ]),
  highest: new Set([
    'highest', 'most', 'top', 'max', 'sabse', 'zyada', 'kaun', 'konsa',
    'kaunsa',
  ]),
  place: new Set([
    'building', 'buildings', 'block', 'blocks', 'floor', 'floors', 'room',
    'rooms', 'kamra', 'manzil',
  ]),
};

const HINGLISH_MARKERS = new Set([
  'kya', 'hai', 'batao', 'kaun', 'kitna', 'kitne', 'kitni', 'khali', 'khaali',
  'bijli', 'dikkat', 'haal', 'konsa', 'kaunsa', 'sabse', 'bheed', 'bachhe',
  'log', 'band', 'bekar', 'barbad', 'kharcha',
]);

export function normalizeAssistantInput(value = '') {
  return String(value)
    .toLowerCase()
    .replace(/(.)\1{2,}/g, '$1')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function editDistanceAtMostOne(left, right) {
  if (left === right) return true;
  if (Math.abs(left.length - right.length) > 1) return false;

  let leftIndex = 0;
  let rightIndex = 0;
  let edits = 0;
  while (leftIndex < left.length && rightIndex < right.length) {
    if (left[leftIndex] === right[rightIndex]) {
      leftIndex += 1;
      rightIndex += 1;
      continue;
    }

    edits += 1;
    if (edits > 1) return false;
    if (left.length > right.length) leftIndex += 1;
    else if (right.length > left.length) rightIndex += 1;
    else {
      leftIndex += 1;
      rightIndex += 1;
    }
  }

  if (leftIndex < left.length || rightIndex < right.length) edits += 1;
  return edits <= 1;
}

function getEntityTokens(value) {
  return normalizeAssistantInput(value)
    .split(' ')
    .filter((token) => token.length > 1);
}

function findFuzzyEntity(query, entities, aliasesForEntity) {
  const queryTokens = normalizeAssistantInput(query).split(' ').filter(Boolean);
  let match = null;
  let bestScore = 0;

  entities.forEach((entity) => {
    const aliases = aliasesForEntity(entity)
      .filter(Boolean)
      .map((alias) => normalizeAssistantInput(alias))
      .filter(Boolean);

    aliases.forEach((alias) => {
      const paddedQuery = ` ${queryTokens.join(' ')} `;
      const paddedAlias = ` ${alias} `;
      if (paddedQuery.includes(paddedAlias)) {
        const score = 100 + alias.length;
        if (score > bestScore) {
          match = entity;
          bestScore = score;
        }
        return;
      }

      const aliasTokens = getEntityTokens(alias);
      if (!aliasTokens.length) return;

      let matchedTokens = 0;
      aliasTokens.forEach((aliasToken) => {
        const exact = queryTokens.includes(aliasToken);
        const fuzzy =
          !exact &&
          aliasToken.length >= 4 &&
          queryTokens.some(
            (queryToken) =>
              queryToken.length >= 4 &&
              editDistanceAtMostOne(aliasToken, queryToken)
          );
        if (exact || fuzzy) matchedTokens += 1;
      });

      if (matchedTokens === aliasTokens.length) {
        const score = 50 + aliasTokens.length * 5 + alias.length / 100;
        if (score > bestScore) {
          match = entity;
          bestScore = score;
        }
      }
    });
  });

  return match;
}

function getBuildingForRoom(room, campusData) {
  const floor = campusData.floors?.find((item) => item.id === room.floor_id);
  return campusData.buildings?.find((item) => item.id === floor?.building_id);
}

function getRoomReading(room) {
  return room.latestReading || room.latest_reading || room.reading || {};
}

function numberOrZero(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getBuildingStats(building, campusData) {
  const floorIds = new Set(
    (campusData.floors || [])
      .filter((floor) => floor.building_id === building.id)
      .map((floor) => floor.id)
  );
  const rooms = (campusData.rooms || []).filter((room) =>
    floorIds.has(room.floor_id)
  );
  const hasReadings = rooms.some((room) => {
    const reading = getRoomReading(room);
    return reading.recorded_at || reading.energy_kw !== undefined;
  });

  if (!hasReadings && (building.powerKw !== undefined || building.occupants !== undefined)) {
    return {
      building,
      rooms,
      power: numberOrZero(building.powerKw),
      occupants: numberOrZero(building.occupants),
    };
  }

  return {
    building,
    rooms,
    power: rooms.reduce(
      (sum, room) => sum + numberOrZero(getRoomReading(room).energy_kw),
      0
    ),
    occupants: rooms.reduce(
      (sum, room) => sum + numberOrZero(getRoomReading(room).occupancy),
      0
    ),
  };
}

function formatNumber(value, digits = 1) {
  return Number(value || 0).toLocaleString(undefined, {
    maximumFractionDigits: digits,
  });
}

function getRoomLabel(room) {
  return room.room_no ?? room.room_number ?? room.name ?? room.id;
}

function resolveEntities(query, campusData) {
  const buildings = campusData.buildings || [];
  const rooms = campusData.rooms || [];
  const building = findFuzzyEntity(query, buildings, (item) => [
    item.name,
    item.code,
  ]);
  const room = findFuzzyEntity(query, rooms, (item) => [
    getRoomLabel(item),
    `room ${getRoomLabel(item)}`,
  ]);
  return { building, room };
}

function getActiveAlerts(alerts = []) {
  return alerts.filter((alert) =>
    ['active', 'acknowledged', 'open'].includes(
      String(alert.status || 'active').toLowerCase()
    )
  );
}

function makeReply(query, campusData = {}, alerts = []) {
  const normalized = normalizeAssistantInput(query);
  const tokens = normalized.split(' ').filter(Boolean);
  const hinglish = tokens.some((token) => HINGLISH_MARKERS.has(token));
  const hasIntent = (intent) =>
    tokens.some(
      (token) =>
        INTENT_WORDS[intent].has(token) ||
        (token.endsWith('s') && INTENT_WORDS[intent].has(token.slice(0, -1)))
    );
  const asksPower = hasIntent('power');
  const asksIdle = hasIntent('idle');
  const asksOccupancy = hasIntent('occupancy');
  const asksAlerts = hasIntent('alerts');
  const asksSummary = hasIntent('summary');
  const asksHighest = hasIntent('highest');
  const entities = resolveEntities(normalized, campusData);
  const buildings = campusData.buildings || [];
  const rooms = campusData.rooms || [];
  const activeAlerts = getActiveAlerts(alerts);
  const relevantAlerts = activeAlerts.filter((alert) => {
    const alertRoom = rooms.find(
      (room) => String(room.id) === String(alert.room_id)
    );
    if (entities.room && String(alert.room_id) !== String(entities.room.id)) {
      return false;
    }
    if (entities.building) {
      const alertBuilding =
        getBuildingForRoom(alertRoom || {}, campusData) ||
        buildings.find(
          (building) =>
            building.code ===
            (alert.buildingCode || alert.rooms?.floors?.buildings?.code)
        );
      return alertBuilding?.id === entities.building.id;
    }
    return true;
  });
  const buildingStats = buildings.map((building) =>
    getBuildingStats(building, campusData)
  );
  const scopedRooms = entities.room
    ? [entities.room]
    : entities.building
      ? rooms.filter(
          (room) => getBuildingForRoom(room, campusData)?.id === entities.building.id
        )
      : rooms;
  const scopedStats = entities.building
    ? buildingStats.filter((item) => item.building.id === entities.building.id)
    : buildingStats;

  const idleRooms = scopedRooms
    .map((room) => ({
      room,
      reading: getRoomReading(room),
      building: getBuildingForRoom(room, campusData),
    }))
    .filter(
      ({ reading }) =>
        numberOrZero(reading.occupancy) === 0 &&
        numberOrZero(reading.energy_kw) > 0
    )
    .sort(
      (left, right) =>
        numberOrZero(right.reading.energy_kw) -
        numberOrZero(left.reading.energy_kw)
    );

  if (!buildings.length && !rooms.length && !alerts.length) {
    return hinglish
      ? 'Abhi campus data load nahi hua hai. Campus view ya dashboard khulne ke baad phir poochhein.'
      : 'Campus data is not loaded yet. Please try again after the dashboard or campus view has loaded.';
  }

  if (asksAlerts) {
    if (!relevantAlerts.length) {
      return hinglish
        ? `Abhi ${entities.building ? `${entities.building.name || entities.building.code} mein ` : ''}koi active alert nahi hai.`
        : `There are no active alerts${entities.building ? ` in ${entities.building.name || entities.building.code}` : ''} right now.`;
    }
    const examples = relevantAlerts
      .slice(0, 3)
      .map((alert) => alert.message || alert.alert_type || 'Campus alert');
    return hinglish
      ? `${relevantAlerts.length} active alert(s) hain. ${examples.join(' · ')}`
      : `${relevantAlerts.length} active alert(s). ${examples.join(' · ')}`;
  }

  if (asksIdle) {
    if (!idleRooms.length) {
      return hinglish
        ? 'Mujhe abhi unoccupied rooms mein power waste nahi dikh raha.'
        : 'I do not see power waste in any currently unoccupied rooms.';
    }
    const hotspots = idleRooms.slice(0, 3).map(({ room, reading, building }) =>
      `${building?.name || building?.code || 'Campus'} · Room ${getRoomLabel(room)} (${formatNumber(reading.energy_kw)} kW)`
    );
    return hinglish
      ? `Khali rooms mein power use ho rahi hai: ${hotspots.join('; ')}.`
      : `Unoccupied rooms still drawing power: ${hotspots.join('; ')}.`;
  }

  if (asksOccupancy && entities.room) {
    const occupancy = numberOrZero(getRoomReading(entities.room).occupancy);
    return hinglish
      ? `Room ${getRoomLabel(entities.room)} mein abhi ${formatNumber(occupancy, 0)} log hain.`
      : `Room ${getRoomLabel(entities.room)} currently has ${formatNumber(occupancy, 0)} occupants.`;
  }

  if (asksOccupancy) {
    if (asksHighest && !entities.building) {
      const busiest = [...buildingStats].sort(
        (left, right) => right.occupants - left.occupants
      )[0];
      if (busiest) {
        return hinglish
          ? `${busiest.building.name || busiest.building.code} mein sabse zyada bheed hai: ${formatNumber(busiest.occupants, 0)} occupants.`
          : `${busiest.building.name || busiest.building.code} has the highest occupancy at ${formatNumber(busiest.occupants, 0)} people.`;
      }
    }
    if (entities.building && scopedStats.length) {
      const { occupants } = scopedStats[0];
      return hinglish
        ? `${entities.building.name || entities.building.code} mein abhi lagbhag ${formatNumber(occupants, 0)} occupants hain.`
        : `${entities.building.name || entities.building.code} currently has about ${formatNumber(occupants, 0)} occupants.`;
    }
    const total = buildingStats.reduce((sum, item) => sum + item.occupants, 0);
    return hinglish
      ? `Campus mein abhi lagbhag ${formatNumber(total, 0)} occupants hain.`
      : `Campus occupancy is about ${formatNumber(total, 0)} people.`;
  }

  if (asksPower || asksHighest) {
    if (entities.room) {
      const power = numberOrZero(getRoomReading(entities.room).energy_kw);
      return hinglish
        ? `Room ${getRoomLabel(entities.room)} ka current load ${formatNumber(power)} kW hai.`
        : `Room ${getRoomLabel(entities.room)} is currently using ${formatNumber(power)} kW.`;
    }
    const ranked = [...scopedStats].sort((a, b) => b.power - a.power);
    const top = ranked[0];
    if (!top) {
      return hinglish
        ? 'Power readings abhi available nahi hain.'
        : 'Power readings are not available yet.';
    }
    return hinglish
      ? `${top.building.name || top.building.code} sabse zyada power use kar raha hai: ${formatNumber(top.power)} kW.`
      : `${top.building.name || top.building.code} has the highest power load at ${formatNumber(top.power)} kW.`;
  }

  if (asksSummary || hasIntent('place')) {
    const totalOccupants = buildingStats.reduce(
      (sum, item) => sum + item.occupants,
      0
    );
    const totalPower = buildingStats.reduce((sum, item) => sum + item.power, 0);
    const scopeLabel = entities.building
      ? entities.building.name || entities.building.code
      : 'Campus';
    const stats = entities.building
      ? scopedStats[0]
      : { occupants: totalOccupants, power: totalPower };
    const alertCount = relevantAlerts.length;
    return hinglish
      ? `${scopeLabel} ka snapshot: ${formatNumber(stats?.occupants, 0)} occupants, ${formatNumber(stats?.power)} kW load, ${alertCount} active alert(s), ${entities.building ? scopedRooms.length : rooms.length} rooms.`
      : `${scopeLabel} snapshot: ${formatNumber(stats?.occupants, 0)} occupants, ${formatNumber(stats?.power)} kW load, ${alertCount} active alert(s), ${entities.building ? scopedRooms.length : rooms.length} rooms.`;
  }

  return hinglish
    ? 'Main campus ki power, khali rooms, occupancy, alerts ya kisi building/room ke baare mein bata sakta hoon.'
    : 'I can help with campus power, idle waste, occupancy, alerts, or a specific building or room.';
}

export function getAssistantReply({ query, campusData = {}, alerts = [] } = {}) {
  return makeReply(query || '', campusData || {}, alerts || []);
}
