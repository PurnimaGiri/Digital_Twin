import { Building2 } from 'lucide-react';

export default function DashboardOperationsPanels({
  visibleBuildings,
  isLoading,
  alerts,
  setActiveNav,
}) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Building status
            </h2>
            <button
              onClick={() => setActiveNav && setActiveNav('Building')}
              className="text-xs sm:text-sm font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              View twin snapshot
            </button>
          </div>

          <p className="text-xs text-slate-500 mb-6">
            Building-wise average occupancy and power load for the selected period
          </p>

          <div className="space-y-4">
            {visibleBuildings.map((building) => (
              <div
                key={building.code}
                className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 hover:bg-slate-50 transition"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 text-sm">{building.name}</p>
                    <p className="text-xs text-slate-500">{building.occupancyPct}% occupied</p>
                    <p className="text-[11px] text-slate-400">
                      {building.totalRooms > 0
                        ? `${building.roomsReporting}/${building.totalRooms} rooms reporting`
                        : `${building.roomsReporting} rooms reported`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 text-sm">
                    {building.powerKw} kW
                  </span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                </div>
              </div>
            ))}

            {!isLoading && visibleBuildings.length === 0 && (
              <p className="text-sm text-slate-500 py-4">
                No building telemetry is available yet.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Recent alerts
            </h2>
            <button
              onClick={() => setActiveNav && setActiveNav('Alerts')}
              className="text-xs sm:text-sm font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              View all
            </button>
          </div>

          <p className="text-xs text-slate-500 mb-5">Latest campus anomalies</p>

          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[700px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  <th className="py-2.5 px-2 rounded-l-md font-semibold w-[20%]">ALERT</th>
                  <th className="py-2.5 px-2 font-semibold w-[25%]">BUILDING / ROOM</th>
                  <th className="py-2.5 px-2 font-semibold w-[25%]">TYPE</th>
                  <th className="py-2.5 px-1 font-semibold text-center w-[15%]">SEVERITY</th>
                  <th className="py-2.5 px-1 rounded-r-md font-semibold text-center w-[15%]">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {alerts.length ? (
                  alerts.slice(0, 4).map((alert) => {
                    const buildingName = alert.rooms?.floors?.buildings?.name || 'Campus';
                    const floorName = alert.rooms?.floors?.name || '—';
                    const roomName = alert.rooms?.room_number || '—';
                    const severity = String(alert.severity || 'info').toLowerCase();
                    const severityClass =
                      severity === 'critical' || severity === 'high'
                        ? 'bg-red-50 text-red-600'
                        : severity === 'medium'
                          ? 'bg-amber-50 text-amber-600'
                          : 'bg-blue-50 text-blue-600';

                    return (
                      <tr key={alert.id}>
                        <td className="py-4 px-2 font-bold text-slate-900 truncate">
                          ALT-{String(alert.id).padStart(4, '0')}
                        </td>
                        <td className="py-4 px-2 truncate">
                          <p className="font-medium text-slate-900 truncate">{buildingName}</p>
                          <p className="text-slate-400 text-[11px] mt-0.5 truncate">
                            {floorName} / {roomName}
                          </p>
                        </td>
                        <td className="py-4 px-2 text-slate-800 font-medium truncate">
                          {alert.message || alert.alert_type}
                        </td>
                        <td className="py-4 px-1 text-center">
                          <span className={`inline-block ${severityClass} px-2 py-1 rounded-full font-bold text-[11px] w-full text-center truncate`}>
                            {alert.severity || 'Info'}
                          </span>
                        </td>
                        <td className="py-4 px-1 text-center">
                          <span className="inline-block bg-slate-100/80 text-slate-700 px-2 py-1 rounded-full font-medium text-[11px] w-full text-center truncate">
                            {alert.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="5" className="py-6 text-center text-slate-400">
                      No active alerts.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
