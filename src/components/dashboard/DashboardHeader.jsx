import { Bell, ChevronDown, FileText, LogOut } from 'lucide-react';

function getInitials(name) {
  if (!name) return 'U';
  const parts = name.trim().split(' ');
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export default function DashboardHeader({
  activeNav,
  activeAlertCount,
  assignedBuilding,
  buildings,
  currentTime,
  onSignOut,
  selectedBuilding,
  setActiveNav,
  setSelectedBuilding,
  userEmail,
  userName,
}) {
  return (
    <header className="min-h-16 bg-white border-b border-slate-200 px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3 shrink-0">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 font-medium">
          <span>CampusTwin</span>
          <span>/</span>
          <span className="text-slate-900 font-semibold">{activeNav}</span>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
          <div className="relative">
            <select
              value={selectedBuilding}
              disabled={assignedBuilding !== 'All'}
              onChange={(event) => {
                if (typeof setSelectedBuilding === 'function') {
                  setSelectedBuilding(event.target.value);
                }
              }}
              className="appearance-none bg-slate-50 border border-slate-300 rounded-lg pl-3 pr-8 py-1.5 text-xs sm:text-sm font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
            >
              <option value="All">All buildings</option>
              {buildings.map((building) => (
                <option key={building.code} value={building.code}>
                  {building.name || building.code}
                </option>
              ))}
            </select>

            <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2 top-2.5 pointer-events-none" />
          </div>

          <span className="hidden md:inline text-xs text-slate-600 font-mono font-semibold bg-slate-100 px-2.5 py-1 rounded border border-slate-200">
            Updated {currentTime || '00:00:00'}
          </span>

          <button
            onClick={() => setActiveNav && setActiveNav('Alerts')}
            title={`${activeAlertCount} active alerts`}
            className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg relative cursor-pointer"
          >
            <Bell className="w-5 h-5" />
            {activeAlertCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {activeAlertCount > 99 ? '99+' : activeAlertCount}
              </span>
            )}
          </button>

          <div className="flex items-center gap-2 sm:gap-3 pl-2 border-l border-slate-200">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-semibold flex items-center justify-center text-xs uppercase">
                {getInitials(userName)}
              </div>

              <div className="hidden sm:block text-left text-xs">
                <p className="font-semibold text-slate-800 leading-none truncate max-w-[120px]">
                  {userName}
                </p>
                <p className="text-slate-400 text-[10px] mt-0.5 truncate max-w-[120px]">
                  {userEmail}
                </p>
              </div>
            </div>

            {onSignOut && (
              <button
                onClick={onSignOut}
                title="Sign Out"
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            )}
          </div>
        </div>
    </header>
  );
}

export function DashboardOverviewHeader({
  campusName,
  buildings,
  timeRange,
  setTimeRange,
  loadMetrics,
  handleGenerateReport,
}) {
  return (
    <div className="flex flex-col md:flex-row md:flex-wrap md:items-start justify-between gap-2 sm:gap-3">
          <div>
            <p className="text-[10px] sm:text-xs font-bold tracking-wider text-blue-600 uppercase mb-1">
              {campusName}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Campus Overview
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm mt-1">
              Campus-wide live KPIs across all {buildings.length}{' '}
              {buildings.length === 1 ? 'building' : 'buildings'}, with a building-wise performance breakdown.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 self-start md:self-auto w-full sm:w-auto">
            <div className="relative">
              <select
                value={timeRange}
                onChange={(event) => {
                  const selectedPeriod = event.target.value;
                  setTimeRange(selectedPeriod);
                  loadMetrics(selectedPeriod);
                }}
                className="w-full sm:w-auto appearance-none bg-white border border-slate-300 rounded-xl px-3.5 pr-8 py-2 text-xs sm:text-sm font-medium text-slate-700 outline-none hover:border-slate-400 cursor-pointer shadow-sm"
              >
                <option>Last 24 hours</option>
                <option>Last 7 days</option>
                <option>Last 30 days</option>
              </select>

              <ChevronDown className="w-4 h-4 text-slate-500 absolute right-2.5 top-2.5 pointer-events-none" />
            </div>

            <button
              onClick={handleGenerateReport}
              className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs sm:text-sm rounded-xl px-3.5 py-2 shadow-sm transition cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>Generate report</span>
            </button>
          </div>
    </div>
  );
}
