import { Box, ChevronDown, Lightbulb, RefreshCw, Search, Sparkles } from 'lucide-react';

export default function AlertsTable({
  searchTerm,
  setSearchTerm,
  severityFilter,
  setSeverityFilter,
  statusFilter,
  setStatusFilter,
  loading,
  hasTelemetry,
  errorMessage,
  hasRooms,
  isReadOnly = false,
  handleSimulateReadings,
  isSimulating,
  filteredAlerts,
  setActiveNav,
  handleViewInTwin,
  updatingId,
  handleUpdateAlertStatus,
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by alert code, building, room, or anomaly type..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition"
          />
        </div>

        <div className="relative w-full sm:w-auto">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-8 py-2 text-xs font-medium text-slate-700 outline-none cursor-pointer"
          >
            <option value="All">All severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
        </div>

        <div className="relative w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-8 py-2 text-xs font-medium text-slate-700 outline-none cursor-pointer"
          >
            <option value="All">All statuses</option>
            <option value="active">Active</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="resolved">Resolved</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[780px]">
          <thead className="bg-slate-50/70 border-b border-slate-200 font-bold text-slate-500 uppercase tracking-wider">
            <tr>
              <th className="py-3 px-4">CODE</th>
              <th className="py-3 px-4">LOCATION</th>
              <th className="py-3 px-4">ANOMALY & PRESCRIPTIVE ACTION</th>
              <th className="py-3 px-4">SEVERITY</th>
              <th className="py-3 px-4">STATUS</th>
              <th className="py-3 px-4">TIMESTAMP</th>
              <th className="py-3 px-4 text-right">ACTION</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-400">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
                  Fetching live alerts from Supabase...
                </td>
              </tr>
            ) : !hasTelemetry && !errorMessage ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-400">
                  <div className="space-y-3">
                    <p>
                      No telemetry readings yet for this organization.
                      {!hasRooms && !isReadOnly && ' Add rooms before simulating readings.'}
                    </p>
                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={handleSimulateReadings}
                        disabled={isSimulating || !hasRooms}
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                      >
                        <Sparkles className="h-4 w-4" />
                        {isSimulating ? 'Simulating…' : 'Simulate Live Readings'}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : filteredAlerts.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-400">
                  No alerts matching your filter criteria.
                </td>
              </tr>
            ) : (
              filteredAlerts.map((alert) => (
                <tr key={alert.id} className="hover:bg-slate-50/80 transition">
                  <td className="py-4 px-4 font-bold text-slate-900">{alert.code}</td>
                  <td className="py-4 px-4">
                    <p className="font-bold text-slate-800">{alert.buildingName}</p>
                    <p className="text-[11px] text-slate-400">
                      {alert.floorName ? `${alert.floorName} · ` : ''}
                      {alert.roomName}
                    </p>
                  </td>
                  <td className="py-4 px-4 max-w-sm">
                    <p className="font-semibold text-slate-800">
                      {String(alert.alert_type || 'Campus alert').replace(/_/g, ' ')}
                    </p>
                    <p className="text-[11px] text-slate-500 whitespace-normal mt-0.5">
                      {alert.message}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-slate-700">
                      Current reading: {alert.currentReading}
                    </p>
                    {alert.linkedRecommendation && (
                      <button
                        type="button"
                        onClick={() => setActiveNav && setActiveNav('Recommendations')}
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                      >
                        <Lightbulb className="w-3 h-3" />
                        <span>Action: {alert.linkedRecommendation.title}</span>
                      </button>
                    )}
                    {alert.linkedRecommendation?.description && (
                      <p className="mt-1 text-[11px] text-emerald-700">
                        {alert.linkedRecommendation.description}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => handleViewInTwin(alert.buildingCode)}
                      disabled={!alert.buildingCode}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-900 disabled:opacity-50 cursor-pointer"
                    >
                      <Box className="h-3.5 w-3.5" />
                      View in 3D Twin
                    </button>
                  </td>
                  <td className="py-4 px-4">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-bold ${
                        alert.severity === 'critical'
                          ? 'bg-red-100 text-red-700'
                          : alert.severity === 'high'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {alert.severityLabel}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-bold ${
                        alert.status === 'active'
                          ? 'bg-red-50 text-red-600'
                          : alert.status === 'acknowledged'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-emerald-50 text-emerald-600'
                      }`}
                    >
                      {alert.statusLabel}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-slate-500 whitespace-nowrap">
                    {new Date(alert.created_at).toLocaleString([], {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: false,
                    })}
                  </td>
                  <td className="py-4 px-4 text-right whitespace-nowrap">
                    {isReadOnly ? (
                      <span className="text-slate-400 text-xs">
                        Read-only · {alert.statusLabel}
                      </span>
                    ) : alert.status === 'active' ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => handleUpdateAlertStatus(alert.id, 'acknowledged')}
                          disabled={updatingId === alert.id}
                          className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 font-semibold text-xs cursor-pointer disabled:opacity-50"
                        >
                          Acknowledge
                        </button>
                        <button
                          onClick={() => handleUpdateAlertStatus(alert.id, 'resolved')}
                          disabled={updatingId === alert.id}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-xs cursor-pointer disabled:opacity-50"
                        >
                          {updatingId === alert.id ? '...' : 'Resolve'}
                        </button>
                      </div>
                    ) : alert.status === 'acknowledged' ? (
                      <button
                        onClick={() => handleUpdateAlertStatus(alert.id, 'resolved')}
                        disabled={updatingId === alert.id}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-xs cursor-pointer disabled:opacity-50"
                      >
                        {updatingId === alert.id ? 'Updating...' : 'Resolve'}
                      </button>
                    ) : alert.status === 'resolved' ? (
                      <span className="text-slate-400 text-xs">Resolved</span>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
