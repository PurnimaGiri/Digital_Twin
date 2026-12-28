import { AlertTriangle, CheckCircle2, RefreshCw, Search } from 'lucide-react';

export default function ReportRoomsTable({
  filteredRooms,
  isLoading,
  reportData,
  searchQuery,
  setSearchQuery,
  setStatusFilter,
  statusFilter,
}) {
  return (
    <>
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Filter rooms, floors, or status..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
              statusFilter === 'all'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600'
            }`}
          >
            All ({reportData.rooms.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('anomalies')}
            className={`px-2.5 py-1 rounded-lg cursor-pointer transition flex items-center gap-1 ${
              statusFilter === 'anomalies'
                ? 'bg-white text-amber-700 shadow-sm'
                : 'text-slate-600'
            }`}
          >
            <AlertTriangle className="w-3 h-3" />
            Anomalies ({reportData.anomalyCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('optimal')}
            className={`px-2.5 py-1 rounded-lg cursor-pointer transition flex items-center gap-1 ${
              statusFilter === 'optimal'
                ? 'bg-white text-emerald-700 shadow-sm'
                : 'text-slate-600'
            }`}
          >
            <CheckCircle2 className="w-3 h-3" />
            Optimal
          </button>
        </div>
      </div>

      <div className="border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="overflow-x-auto max-h-[460px]">
          <table className="w-full text-left text-xs min-w-[740px]">
            <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-500 uppercase tracking-wider sticky top-0 z-10">
              <tr>
                <th className="py-3 px-3">BUILDING &amp; ROOM</th>
                <th className="py-3 px-3 text-center">OCCUPANTS (AVG/PK)</th>
                <th className="py-3 px-3 text-center">POWER / ENERGY</th>
                <th className="py-3 px-3 text-center">TEMP / PEAK CO₂</th>
                <th className="py-3 px-3 text-center">SCORE</th>
                <th className="py-3 px-3">STATUS &amp; ACTION PLAN</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
                    Compiling room-level audit from Supabase...
                  </td>
                </tr>
              ) : filteredRooms.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    {reportData.rooms.length === 0
                      ? 'No rooms yet'
                      : 'No telemetry or room audit records match the selected filters.'}
                  </td>
                </tr>
              ) : (
                filteredRooms.map((item) => {
                  const isWaste =
                    item.status.includes('Waste') || item.status.includes('Capacity');
                  const isHigh =
                    item.status.includes('CO₂') || item.status.includes('Thermal');
                  const isNoData = item.status === 'No Telemetry';

                  return (
                    <tr key={item.roomId} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-3">
                        <p className="font-bold text-slate-900">{item.room}</p>
                        <p className="text-[11px] text-slate-400">
                          {item.building} · {item.floor}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="font-bold text-slate-900">{item.occupants}</span>{' '}
                        <span className="text-slate-400 text-[11px]">
                          (pk {item.peakOccupants}) / {item.capacity}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <p className="font-bold text-slate-900">{item.powerKw} kW</p>
                        <p className="text-[11px] text-slate-400">{item.energyKwh} kWh</p>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <p className="font-semibold">{item.tempC} °C</p>
                        <p
                          className={`text-[11px] ${
                            item.co2Ppm > 1150
                              ? 'text-red-600 font-bold'
                              : 'text-slate-400'
                          }`}
                        >
                          {item.co2Ppm} ppm
                        </p>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            isNoData
                              ? 'bg-slate-100 text-slate-500'
                              : item.efficiencyNum >= 90
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {item.efficiency}
                        </span>
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <span
                          className={`font-bold block text-[11px] ${
                            isNoData
                              ? 'text-slate-400'
                              : isHigh
                              ? 'text-red-600'
                              : isWaste
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {item.status}
                        </span>
                        <span className="text-[10px] text-slate-500 block mt-0.5 whitespace-normal">
                          {item.action}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
