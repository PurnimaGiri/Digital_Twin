import { useEffect, useRef, useState } from 'react';
import { Building2, Copy, Download, FileUp, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { fetchOrganizationCampus } from '../../lib/organizationData';
import {
  duplicateFloorRoomNumber,
  duplicatedFloorName,
  getStructureErrorMessage,
  nextAvailableRoomNumber,
  nextDuplicateFloorNumber,
  nextFloorNumber,
  normalizeStructureValue,
  parseStructureCsv,
} from './campusStructureUtils';

export default function CampusStructureManager({ organizationId, campusRevision, onCampusChanged }) {
  const [campus, setCampus] = useState({ buildings: [], floors: [], rooms: [] });
  const [isLoadingCampus, setIsLoadingCampus] = useState(true);
  const [structureError, setStructureError] = useState('');
  const [structureNotice, setStructureNotice] = useState('');
  const [isAddingBuilding, setIsAddingBuilding] = useState(false);
  const [buildingName, setBuildingName] = useState('');
  const [buildingCode, setBuildingCode] = useState('');
  const [floorFormBuildingId, setFloorFormBuildingId] = useState(null);
  const [floorName, setFloorName] = useState('');
  const [floorNumber, setFloorNumber] = useState('');
  const [roomFormFloorId, setRoomFormFloorId] = useState(null);
  const [roomNumber, setRoomNumber] = useState('');
  const [roomType, setRoomType] = useState('');
  const [roomCapacity, setRoomCapacity] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const csvInputRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    const loadCampus = async () => {
      setIsLoadingCampus(true);
      try {
        const data = await fetchOrganizationCampus(organizationId);
        if (isMounted) setCampus(data);
      } catch (error) {
        console.error('Failed to load campus structure:', error);
        if (isMounted) {
          setStructureError(getStructureErrorMessage(error, 'Loading campus structure'));
        }
      } finally {
        if (isMounted) setIsLoadingCampus(false);
      }
    };

    loadCampus();
    return () => {
      isMounted = false;
    };
  }, [campusRevision, organizationId]);

  const runStructureAction = async (action, successMessage, operation) => {
    setIsSaving(true);
    setStructureError('');
    setStructureNotice('');
    try {
      const result = await operation();
      setStructureNotice(typeof result === 'string' ? result : successMessage);
      onCampusChanged();
      return true;
    } catch (error) {
      console.error(`${action} failed:`, error);
      setStructureError(getStructureErrorMessage(error, action));
      onCampusChanged();
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddBuilding = async (event) => {
    event.preventDefault();
    const cleanName = buildingName.trim();
    const cleanCode = buildingCode.trim().toUpperCase();
    if (!cleanName || !cleanCode || !organizationId) {
      setStructureError('Enter a building name and code. Your organization must be available.');
      return;
    }

    const saved = await runStructureAction(
      'Adding building',
      'Building added.',
      async () => {
        const { error } = await supabase.from('buildings').insert({
          organization_id: organizationId,
          name: cleanName,
          code: cleanCode,
        }).select('id').single();
        if (error) throw error;
      }
    );
    if (saved) {
      setBuildingName('');
      setBuildingCode('');
      setIsAddingBuilding(false);
    }
  };

  const handleAddFloor = async (event, building) => {
    event.preventDefault();
    const numericFloor = Number(floorNumber);
    if (
      !floorName.trim() ||
      !floorNumber.trim() ||
      !Number.isInteger(numericFloor) ||
      numericFloor < 0
    ) {
      setStructureError('Enter a floor name and a whole floor number (0 or greater).');
      return;
    }

    const saved = await runStructureAction(
      'Adding floor',
      `Floor added to ${building.name}.`,
      async () => {
        const { error } = await supabase.from('Floors').insert({
          building_id: building.id,
          name: floorName.trim(),
          floor_number: numericFloor,
        }).select('id').single();
        if (error) throw error;
      }
    );
    if (saved) {
      setFloorName('');
      setFloorNumber('');
      setFloorFormBuildingId(null);
    }
  };

  const handleAddRoom = async (event, floor) => {
    event.preventDefault();
    const capacity = Number(roomCapacity);
    if (
      !roomNumber.trim() ||
      !roomCapacity.trim() ||
      !Number.isInteger(capacity) ||
      capacity < 0
    ) {
      setStructureError('Enter a room number and a whole-number capacity (0 or greater).');
      return;
    }

    const roomRecord = {
      floor_id: floor.id,
      room_no: roomNumber.trim(),
      capacity,
    };
    if (roomType.trim()) roomRecord.room_type = roomType.trim();

    const saved = await runStructureAction(
      'Adding room',
      `Room ${roomNumber.trim()} added.`,
      async () => {
        const { error } = await supabase.from('Rooms').insert(roomRecord).select('id').single();
        if (error) throw error;
      }
    );
    if (saved) {
      setRoomNumber('');
      setRoomType('');
      setRoomCapacity('');
      setRoomFormFloorId(null);
    }
  };

  const getManagedFloor = (floorId) => {
    const floor = campus.floors.find((item) => item.id === floorId);
    const building = floor && campus.buildings.find(
      (item) => item.id === floor.building_id
    );
    if (!organizationId || !floor || !building) {
      throw new Error('This floor is not part of the current organization.');
    }
    return { floor, building };
  };

  const handleDuplicateRoom = async (room, floor) => {
    await runStructureAction(
      'Duplicating room',
      `Room ${room.room_no} duplicated.`,
      async () => {
        getManagedFloor(floor.id);
        const { data: sourceRoom, error: roomError } = await supabase
          .from('Rooms')
          .select('*')
          .eq('id', room.id)
          .eq('floor_id', floor.id)
          .maybeSingle();
        if (roomError) throw roomError;
        if (!sourceRoom) throw new Error('The room could not be found in this organization.');

        const occupiedNumbers = campus.rooms
          .filter((item) => item.floor_id === floor.id)
          .map((item) => item.room_no);
        const newRoomNumber = nextAvailableRoomNumber(sourceRoom.room_no, occupiedNumbers);
        const roomRecord = { floor_id: floor.id, room_no: newRoomNumber };
        ['capacity', 'room_type', 'room_name', 'name', 'type'].forEach((column) => {
          if (Object.prototype.hasOwnProperty.call(sourceRoom, column)) {
            roomRecord[column] = sourceRoom[column];
          }
        });

        const { error } = await supabase
          .from('Rooms')
          .insert(roomRecord)
          .select('id')
          .single();
        if (error) throw error;
        return `Room ${newRoomNumber} duplicated.`;
      }
    );
  };

  const handleDuplicateFloor = async (floor) => {
    await runStructureAction(
      'Duplicating floor',
      `${floor.name} duplicated.`,
      async () => {
        const { building } = getManagedFloor(floor.id);
        const siblingFloors = campus.floors.filter(
          (item) => item.building_id === building.id
        );
        const targetFloorNumber = nextDuplicateFloorNumber(floor, siblingFloors);
        const targetFloorName = duplicatedFloorName(
          floor.name,
          targetFloorNumber,
          siblingFloors.map((item) => item.name)
        );
        const { data: sourceRooms, error: roomLoadError } = await supabase
          .from('Rooms')
          .select('*')
          .eq('floor_id', floor.id);
        if (roomLoadError) throw roomLoadError;

        const { data: newFloor, error: floorError } = await supabase
          .from('Floors')
          .insert({
            building_id: building.id,
            name: targetFloorName,
            floor_number: targetFloorNumber,
          })
          .select('id')
          .single();
        if (floorError) throw floorError;

        const occupiedNumbers = new Set();
        const roomCopies = (sourceRooms || []).map((sourceRoom) => {
          const roomNumberCopy = duplicateFloorRoomNumber(
            sourceRoom.room_no,
            floor.floor_number,
            targetFloorNumber,
            occupiedNumbers
          );
          occupiedNumbers.add(normalizeStructureValue(roomNumberCopy));
          const copy = { floor_id: newFloor.id, room_no: roomNumberCopy };
          ['capacity', 'room_type', 'room_name', 'name', 'type'].forEach((column) => {
            if (Object.prototype.hasOwnProperty.call(sourceRoom, column)) {
              copy[column] = sourceRoom[column];
            }
          });
          return copy;
        });

        if (roomCopies.length) {
          const { error } = await supabase.from('Rooms').insert(roomCopies);
          if (error) throw error;
        }
        return `Floor ${targetFloorName} duplicated with ${roomCopies.length} room${roomCopies.length === 1 ? '' : 's'}.`;
      }
    );
  };

  const handleImportCsv = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      if (!organizationId) throw new Error('Your organization is not available.');
      const csvText = await file.text();
      await runStructureAction('Importing CSV', 'Campus CSV imported.', async () => {
        const records = parseStructureCsv(csvText);
        if (!records.length) throw new Error('The CSV has headers but no campus rows to import.');

        const currentCampus = await fetchOrganizationCampus(organizationId);
        const knownBuildings = [...currentCampus.buildings];
        const knownFloors = [...currentCampus.floors];
        const occupiedRoomsByFloor = new Map();
        currentCampus.rooms.forEach((room) => {
          const occupied = occupiedRoomsByFloor.get(room.floor_id) || new Set();
          occupied.add(normalizeStructureValue(room.room_no));
          occupiedRoomsByFloor.set(room.floor_id, occupied);
        });
        const pendingRoomRows = [];
        let addedBuildings = 0;
        let addedFloors = 0;
        let skippedRooms = 0;

        for (const record of records) {
          const buildingNameKey = normalizeStructureValue(record.buildingName);
          const buildingCodeKey = normalizeStructureValue(record.buildingCode);
          const nameMatch = knownBuildings.find(
            (item) => normalizeStructureValue(item.name) === buildingNameKey
          );
          const codeMatch = knownBuildings.find(
            (item) => normalizeStructureValue(item.code) === buildingCodeKey
          );
          if (nameMatch && codeMatch && nameMatch.id !== codeMatch.id) {
            throw new Error(
              `Building name "${record.buildingName}" and code "${record.buildingCode}" match different buildings.`
            );
          }

          let building = nameMatch || codeMatch;
          if (!building) {
            const { data, error } = await supabase
              .from('buildings')
              .insert({
                organization_id: organizationId,
                name: record.buildingName,
                code: record.buildingCode,
              })
              .select('id, name, code')
              .single();
            if (error) throw error;
            building = data;
            knownBuildings.push(building);
            addedBuildings += 1;
          }

          const floorNameKey = normalizeStructureValue(record.floorName);
          let floor = knownFloors.find(
            (item) =>
              item.building_id === building.id &&
              normalizeStructureValue(item.name) === floorNameKey
          );
          if (!floor) {
            const buildingFloors = knownFloors.filter(
              (item) => item.building_id === building.id
            );
            const floorNumberMatch = record.floorName.match(/\d+/);
            const floorNumber = /^ground\s+floor$/i.test(record.floorName)
              ? 0
              : floorNumberMatch
                ? Number(floorNumberMatch[0])
                : nextFloorNumber(buildingFloors);
            const { data, error } = await supabase
              .from('Floors')
              .insert({
                building_id: building.id,
                name: record.floorName,
                floor_number: floorNumber,
              })
              .select('id, building_id, name, floor_number')
              .single();
            if (error) throw error;
            floor = data;
            knownFloors.push(floor);
            addedFloors += 1;
          }

          const occupied = occupiedRoomsByFloor.get(floor.id) || new Set();
          const roomKey = normalizeStructureValue(record.roomNumber);
          if (occupied.has(roomKey)) {
            skippedRooms += 1;
            continue;
          }
          occupied.add(roomKey);
          occupiedRoomsByFloor.set(floor.id, occupied);
          pendingRoomRows.push({
            floor_id: floor.id,
            room_no: record.roomNumber,
            capacity: record.capacity,
          });
        }

        if (pendingRoomRows.length) {
          const { error } = await supabase.from('Rooms').insert(pendingRoomRows);
          if (error) throw error;
        }

        const summary =
          `Added ${addedBuildings} building${addedBuildings === 1 ? '' : 's'}, ` +
          `${addedFloors} floor${addedFloors === 1 ? '' : 's'}, ` +
          `${pendingRoomRows.length} room${pendingRoomRows.length === 1 ? '' : 's'}.`;
        return skippedRooms ? `${summary} Skipped ${skippedRooms} duplicate room${skippedRooms === 1 ? '' : 's'}.` : summary;
      });
    } catch (error) {
      console.error('Campus CSV import failed:', error);
      setStructureError(getStructureErrorMessage(error, 'Importing CSV'));
    } finally {
      event.target.value = '';
    }
  };

  const handleDownloadSampleCsv = () => {
    const csv = [
      'building_name,building_code,floor_name,room_no,capacity',
      'Engineering Block,ENG,Ground Floor,101,40',
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'campus-structure-sample.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteRoom = async (room, floor) => {
    if (!window.confirm(`Delete room ${room.room_no}? This cannot be undone.`)) return;
    await runStructureAction('Deleting room', `Room ${room.room_no} deleted.`, async () => {
      const { data, error } = await supabase
        .from('Rooms')
        .delete()
        .eq('id', room.id)
        .eq('floor_id', floor.id)
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('No room was deleted. Check row-level security permissions.');
    });
  };

  const handleDeleteFloor = async (floor, building) => {
    if (!window.confirm(`Delete ${floor.name} and all of its rooms? This cannot be undone.`)) {
      return;
    }
    await runStructureAction('Deleting floor', `${floor.name} deleted.`, async () => {
      const { data: roomRows, error: roomLoadError } = await supabase
        .from('Rooms')
        .select('id')
        .eq('floor_id', floor.id);
      if (roomLoadError) throw roomLoadError;

      const roomIds = (roomRows || []).map((room) => room.id);
      if (roomIds.length) {
        const { data, error } = await supabase
          .from('Rooms')
          .delete()
          .in('id', roomIds)
          .eq('floor_id', floor.id)
          .select('id');
        if (error) throw error;
        if (data?.length !== roomIds.length) {
          throw new Error('Not all rooms could be deleted. Check row-level security permissions.');
        }
      }

      const { data, error } = await supabase
        .from('Floors')
        .delete()
        .eq('id', floor.id)
        .eq('building_id', building.id)
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('No floor was deleted. Check row-level security permissions.');
    });
  };

  const handleDeleteBuilding = async (building) => {
    const buildingFloors = campus.floors.filter((floor) => floor.building_id === building.id);
    if (
      !window.confirm(
        `Delete ${building.name}, its ${buildingFloors.length} floors, and all rooms? This cannot be undone.`
      )
    ) {
      return;
    }

    await runStructureAction('Deleting building', `${building.name} deleted.`, async () => {
      const floorIds = buildingFloors.map((floor) => floor.id);
      if (floorIds.length) {
        const buildingRoomIds = campus.rooms
          .filter((room) => floorIds.includes(room.floor_id))
          .map((room) => room.id);
        if (buildingRoomIds.length) {
          const { data: deletedRooms, error: roomError } = await supabase
          .from('Rooms')
          .delete()
            .in('id', buildingRoomIds)
            .in('floor_id', floorIds)
            .select('id');
          if (roomError) throw roomError;
          if (deletedRooms?.length !== buildingRoomIds.length) {
            throw new Error('Not all rooms could be deleted. Check row-level security permissions.');
          }
        }

        const { data: deletedFloors, error: floorError } = await supabase
          .from('Floors')
          .delete()
          .in('id', floorIds)
          .eq('building_id', building.id)
          .select('id');
        if (floorError) throw floorError;
        if (deletedFloors?.length !== floorIds.length) {
          throw new Error('Not all floors could be deleted. Check row-level security permissions.');
        }
      }

      const { data, error } = await supabase
        .from('buildings')
        .delete()
        .eq('id', building.id)
        .eq('organization_id', organizationId)
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('No building was deleted. Check row-level security permissions.');
    });
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Campus Structure</h2>
          <p className="text-xs text-slate-500 mt-1">
            Manage organization buildings, floors, rooms, and classroom capacity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportCsv}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <FileUp className="h-4 w-4" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={handleDownloadSampleCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Download Sample CSV
          </button>
          <button
            type="button"
            onClick={() => setIsAddingBuilding((open) => !open)}
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Building
          </button>
        </div>
      </div>

      {structureNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {structureNotice}
        </div>
      )}
      {structureError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {structureError}
        </div>
      )}

      {isAddingBuilding && (
        <form
          onSubmit={handleAddBuilding}
          className="grid grid-cols-1 sm:grid-cols-[1fr_180px_auto] gap-3 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm"
        >
          <label className="text-xs font-semibold text-slate-700">
            Building name
            <input
              value={buildingName}
              onChange={(event) => setBuildingName(event.target.value)}
              placeholder="Engineering Block"
              required
              className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Code
            <input
              value={buildingCode}
              onChange={(event) => setBuildingCode(event.target.value)}
              placeholder="ENG"
              required
              className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal uppercase outline-none focus:border-blue-500"
            />
          </label>
          <button
            type="submit"
            disabled={isSaving}
            className="self-end rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
          >
            {isSaving ? 'Saving…' : 'Save building'}
          </button>
        </form>
      )}

      {isLoadingCampus ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          <RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin text-blue-600" />
          Loading campus structure…
        </div>
      ) : campus.buildings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No buildings have been added to this organization yet.
        </div>
      ) : (
        <div className="space-y-4">
          {campus.buildings.map((building) => {
            const buildingFloors = campus.floors.filter(
              (floor) => floor.building_id === building.id
            );
            const roomCount = campus.rooms.filter((room) =>
              buildingFloors.some((floor) => floor.id === room.floor_id)
            ).length;

            return (
              <article
                key={building.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
                      <Building2 className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-slate-900">
                        {building.name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Code: {building.code} · {buildingFloors.length} floors · {roomCount} rooms
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setFloorFormBuildingId(building.id);
                        setFloorName('');
                        setFloorNumber('');
                      }}
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-60 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Floor
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBuilding(building)}
                      disabled={isSaving}
                      aria-label={`Delete ${building.name}`}
                      className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {floorFormBuildingId === building.id && (
                  <form
                    onSubmit={(event) => handleAddFloor(event, building)}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_180px_auto] gap-3 rounded-xl bg-slate-50 p-4"
                  >
                    <label className="text-xs font-semibold text-slate-700">
                      Floor name
                      <input
                        value={floorName}
                        onChange={(event) => setFloorName(event.target.value)}
                        placeholder="Ground Floor"
                        required
                        className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-700">
                      Floor number
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={floorNumber}
                        onChange={(event) => setFloorNumber(event.target.value)}
                        placeholder="0"
                        required
                        className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="self-end rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                    >
                      Save floor
                    </button>
                  </form>
                )}

                {buildingFloors.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
                    No floors have been added.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {buildingFloors.map((floor) => {
                      const floorRooms = campus.rooms.filter(
                        (room) => room.floor_id === floor.id
                      );
                      return (
                        <div
                          key={floor.id}
                          className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h4 className="text-xs font-bold text-slate-800">
                                {floor.name}
                              </h4>
                              <p className="text-[11px] text-slate-500">
                                Floor {floor.floor_number} · {floorRooms.length} rooms
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleDuplicateFloor(floor)}
                                disabled={isSaving}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
                              >
                                <Copy className="h-3.5 w-3.5" /> Duplicate Floor
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRoomFormFloorId(floor.id);
                                  setRoomNumber('');
                                  setRoomType('');
                                  setRoomCapacity('');
                                }}
                                disabled={isSaving}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-60 cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" /> Add Room / Classroom
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteFloor(floor, building)}
                                disabled={isSaving}
                                aria-label={`Delete ${floor.name}`}
                                className="rounded-lg border border-red-200 bg-white p-2 text-red-600 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          {roomFormFloorId === floor.id && (
                            <form
                              onSubmit={(event) => handleAddRoom(event, floor)}
                              className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg bg-white p-3"
                            >
                              <label className="text-xs font-semibold text-slate-700">
                                Room number
                                <input
                                  value={roomNumber}
                                  onChange={(event) => setRoomNumber(event.target.value)}
                                  placeholder="101"
                                  required
                                  className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
                                />
                              </label>
                              <label className="text-xs font-semibold text-slate-700">
                                Room name / type (optional)
                                <input
                                  value={roomType}
                                  onChange={(event) => setRoomType(event.target.value)}
                                  placeholder="Lecture Hall"
                                  className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
                                />
                              </label>
                              <label className="text-xs font-semibold text-slate-700">
                                Capacity (seats)
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={roomCapacity}
                                  onChange={(event) => setRoomCapacity(event.target.value)}
                                  placeholder="40"
                                  required
                                  className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
                                />
                              </label>
                              <div className="sm:col-span-3 flex justify-end">
                                <button
                                  type="submit"
                                  disabled={isSaving}
                                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                                >
                                  Save room
                                </button>
                              </div>
                            </form>
                          )}

                          {floorRooms.length === 0 ? (
                            <p className="text-[11px] text-slate-400">No rooms yet.</p>
                          ) : (
                            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                              {floorRooms.map((room) => (
                                <li
                                  key={room.id}
                                  className="flex items-center justify-between gap-3 px-3 py-2.5"
                                >
                                  <span className="text-xs font-medium text-slate-700">
                                    Room {room.room_no}
                                    <span className="ml-2 text-slate-400">
                                      Capacity: {room.capacity ?? 'Not set'}
                                    </span>
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDuplicateRoom(room, floor)}
                                      disabled={isSaving}
                                      aria-label={`Duplicate room ${room.room_no}`}
                                      title="Duplicate room"
                                      className="rounded-md p-1.5 text-blue-700 hover:bg-blue-50 disabled:opacity-60 cursor-pointer"
                                    >
                                      <Copy className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteRoom(room, floor)}
                                      disabled={isSaving}
                                      aria-label={`Delete room ${room.room_no}`}
                                      className="rounded-md p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}