export function normalizeStructureValue(value) {
  return String(value || '').trim().toLocaleLowerCase();
}

export function parseStructureCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (inQuotes) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        inQuotes = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      inQuotes = true;
    } else if (character === ',') {
      row.push(field.trim());
      field = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field.trim());
      if (row.some((value) => value !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }

  if (inQuotes) throw new Error('The CSV contains an unclosed quoted field.');
  row.push(field.trim());
  if (row.some((value) => value !== '')) rows.push(row);
  if (!rows.length) throw new Error('The CSV file is empty.');

  const headers = rows[0].map((header, index) =>
    (index === 0 ? header.replace(/^\uFEFF/, '') : header).trim().toLowerCase()
  );
  const requiredHeaders = [
    'building_name',
    'building_code',
    'floor_name',
    'room_no',
    'capacity',
  ];
  const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
  if (missingHeaders.length) {
    throw new Error(`Missing CSV column(s): ${missingHeaders.join(', ')}.`);
  }

  return rows.slice(1).map((values, rowIndex) => {
    const record = Object.fromEntries(headers.map((header, index) => [header, values[index] || '']));
    const csvLine = rowIndex + 2;
    if (!record.building_name || !record.building_code || !record.floor_name || !record.room_no) {
      throw new Error(`CSV row ${csvLine} is missing a required name, code, or room number.`);
    }
    const capacity = Number(record.capacity);
    if (record.capacity === '' || !Number.isInteger(capacity) || capacity < 0) {
      throw new Error(`CSV row ${csvLine} must have a whole-number capacity of 0 or greater.`);
    }
    return {
      buildingName: record.building_name.trim(),
      buildingCode: record.building_code.trim().toUpperCase(),
      floorName: record.floor_name.trim(),
      roomNumber: record.room_no.trim(),
      capacity,
    };
  });
}

export function nextAvailableRoomNumber(baseNumber, occupiedNumbers) {
  const occupied = new Set([...occupiedNumbers].map(normalizeStructureValue));
  const trailingDigits = String(baseNumber).match(/^(.*?)(\d+)$/);
  if (trailingDigits) {
    const [, prefix, digits] = trailingDigits;
    let candidateIndex = Number(digits) + 1;
    let candidate;
    do {
      candidate = `${prefix}${String(candidateIndex).padStart(digits.length, '0')}`;
      candidateIndex += 1;
    } while (occupied.has(normalizeStructureValue(candidate)));
    return candidate;
  }

  let candidate = `${baseNumber}-Copy`;
  let copyIndex = 2;
  while (occupied.has(normalizeStructureValue(candidate))) {
    candidate = `${baseNumber}-Copy-${copyIndex}`;
    copyIndex += 1;
  }
  return candidate;
}

export function nextFloorNumber(floors) {
  return Math.max(-1, ...floors.map((floor) => Number(floor.floor_number) || 0)) + 1;
}

export function nextDuplicateFloorNumber(sourceFloor, siblingFloors) {
  const usedNumbers = new Set(siblingFloors.map((floor) => Number(floor.floor_number)));
  const sourceNumber = Number(sourceFloor.floor_number);
  let candidate = Number.isInteger(sourceNumber)
    ? sourceNumber + 1
    : nextFloorNumber(siblingFloors);
  while (usedNumbers.has(candidate)) candidate += 1;
  return candidate;
}

export function duplicatedFloorName(sourceName, floorNumber, existingNames) {
  const normalizedExistingNames = new Set(existingNames.map(normalizeStructureValue));
  const cleanName = String(sourceName || '').trim();
  const floorPattern = /^(.*?\bfloor\s*)(\d+)(.*)$/i;
  const floorMatch = cleanName.match(floorPattern);
  let candidate;
  if (/^ground\s+floor$/i.test(cleanName)) {
    candidate = `Floor ${floorNumber}`;
  } else if (floorMatch) {
    candidate = `${floorMatch[1]}${floorNumber}${floorMatch[3]}`;
  } else {
    candidate = `${cleanName} Copy`;
  }

  let suffix = 2;
  const baseName = candidate;
  while (normalizedExistingNames.has(normalizeStructureValue(candidate))) {
    candidate = `${baseName} ${suffix}`;
    suffix += 1;
  }
  return candidate;
}

export function duplicateFloorRoomNumber(
  roomNumber,
  sourceFloorNumber,
  targetFloorNumber,
  occupiedNumbers
) {
  const cleanNumber = String(roomNumber);
  if (/^\d+$/.test(cleanNumber)) {
    const sourcePrefix = String(sourceFloorNumber);
    let candidate;
    if (cleanNumber.startsWith(sourcePrefix) && cleanNumber.length > sourcePrefix.length) {
      candidate = `${targetFloorNumber}${cleanNumber.slice(sourcePrefix.length)}`;
    } else {
      candidate = String(Number(cleanNumber) + 100);
      candidate = candidate.padStart(cleanNumber.length, '0');
    }
    if (!occupiedNumbers.has(normalizeStructureValue(candidate))) return candidate;
    return nextAvailableRoomNumber(candidate, occupiedNumbers);
  }
  return nextAvailableRoomNumber(cleanNumber, occupiedNumbers);
}

export function getStructureErrorMessage(error, action) {
  const details = [error?.message, error?.details, error?.hint].filter(Boolean).join(' ');
  if (error?.code === '42501') {
    return `${action} was denied by Supabase row-level security. Check your organization permissions. ${details}`;
  }
  if (error?.code === '42703' || error?.code === 'PGRST204') {
    return `${action} failed because the database schema does not recognize a requested column. ${details}`;
  }
  return `${action} failed. ${details || 'Check the database permissions and try again.'}`;
}
