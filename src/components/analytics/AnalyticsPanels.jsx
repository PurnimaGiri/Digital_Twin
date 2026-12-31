import {
  Clock,
  RefreshCw,
  TrendingUp,
  ArrowUpRight,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';

export function AnalyticsChart({
  metricConfig,
  pointsFormatted,
  isLoading,
  rooms,
  plotBottom,
  plotHeight,
  plotLeft,
  plotRight,
  plotTop,
  maxPowerVal,
  maxOccupancyVal,
  areaPath,
  occupancyPath,
  primaryPath,
  hoveredPoint,
  hoveredIdx,
  setHoveredIdx,
  labelStep,
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">{metricConfig.title}</h2>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-500 mt-1">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
              Power load (kW) · left axis
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-emerald-500" />
              Occupancy (people) · right axis
            </span>
          </div>
        </div>
        <span className="text-[11px] text-slate-500">
          Hover a point to compare load and occupancy
        </span>
      </div>

        <div className="relative w-full h-72 pt-2 select-none">
          {isLoading && !pointsFormatted.length ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400 gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
              Aggregating telemetry history...
            </div>
          ) : !pointsFormatted.length ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              {rooms.length === 0 ? 'No rooms yet' : 'No telemetry yet'}
            </div>
          ) : (
            <svg className="w-full h-full overflow-visible" viewBox="0 0 900 245">
              <defs>
                <linearGradient id="analyticsAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={metricConfig.gradStart} stopOpacity="0.22" />
                  <stop offset="100%" stopColor={metricConfig.gradStart} stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <text x={plotLeft} y="14" fontSize="9" fontWeight="700" fill="#64748b">
                POWER (kW)
              </text>
              <text
                x={plotRight}
                y="14"
                fontSize="9"
                fontWeight="700"
                fill="#059669"
                textAnchor="end"
              >
                OCCUPANCY (PEOPLE)
              </text>

              {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                const yPos = plotBottom - ratio * plotHeight;
                const leftLabel = Math.round(maxPowerVal * ratio);
                const rightLabel = Math.round(maxOccupancyVal * ratio);
                return (
                  <g key={i}>
                    <line
                      x1={plotLeft}
                      y1={yPos}
                      x2={plotRight}
                      y2={yPos}
                      stroke={i === 0 ? '#cbd5e1' : '#f1f5f9'}
                      strokeDasharray={i === 0 ? undefined : '4 4'}
                      strokeWidth={i === 0 ? '1.5' : '1'}
                    />
                    <text
                      x={plotLeft - 10}
                      y={yPos + 3.5}
                      fontSize="10"
                      fill="#64748b"
                      textAnchor="end"
                    >
                      {leftLabel}
                    </text>
                    <text
                      x={plotRight + 10}
                      y={yPos + 3.5}
                      fontSize="10"
                      fill="#10b981"
                      textAnchor="start"
                    >
                      {rightLabel}
                    </text>
                  </g>
                );
              })}

              {areaPath && <path d={areaPath} fill="url(#analyticsAreaGrad)" />}

              {occupancyPath && (
                <path
                  d={occupancyPath}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.2"
                  strokeDasharray="6 4"
                />
              )}

              {primaryPath && (
                <path
                  d={primaryPath}
                  fill="none"
                  stroke={metricConfig.color}
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              )}

              {hoveredPoint && (
                <line
                  x1={hoveredPoint.x}
                  y1={plotTop}
                  x2={hoveredPoint.x}
                  y2={plotBottom}
                  stroke="#94a3b8"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              )}

              {pointsFormatted.map((pt, idx) => {
                const isHovered = hoveredIdx === idx;
                const colWidth =
                  pointsFormatted.length > 1
                    ? (plotRight - plotLeft) / pointsFormatted.length
                    : 60;

                return (
                  <g
                    key={idx}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={pt.x - colWidth / 2}
                      y={plotTop}
                      width={colWidth}
                      height={plotHeight + 25}
                      fill="transparent"
                    />

                    <circle
                      cx={pt.x}
                      cy={pt.occY}
                      r={isHovered ? '5' : '2.5'}
                      fill="#10b981"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />

                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? '6.5' : '3.5'}
                      fill="#ffffff"
                      stroke={metricConfig.color}
                      strokeWidth={isHovered ? '3' : '2.2'}
                    />

                    {idx % labelStep === 0 && (
                      <text
                        x={pt.x}
                        y={plotBottom + 20}
                        fontSize="10"
                        fontWeight={isHovered ? '700' : '500'}
                        fill={isHovered ? '#0f172a' : '#64748b'}
                        textAnchor="middle"
                      >
                        {pt.time_label}
                      </text>
                    )}
                  </g>
                );
              })}

              {hoveredPoint && (() => {
                const boxW = 185;
                const boxH = 84;
                const tooltipX =
                  hoveredPoint.x + boxW + 20 > plotRight
                    ? hoveredPoint.x - boxW - 14
                    : hoveredPoint.x + 14;
                const tooltipY = Math.max(plotTop, Math.min(hoveredPoint.y - 20, plotBottom - boxH));

                return (
                  <g transform={`translate(${tooltipX}, ${tooltipY})`} style={{ pointerEvents: 'none' }}>
                    <rect
                      width={boxW}
                      height={boxH}
                      rx="10"
                      fill="#0f172a"
                      fillOpacity="0.95"
                    />
                    <text x="12" y="19" fontSize="10" fontWeight="700" fill="#94a3b8">
                      {hoveredPoint.time_label} IST
                    </text>
                    <text x="12" y="37" fontSize="12" fontWeight="700" fill="#ffffff">
                      Power: {hoveredPoint.power.toFixed(1)} kW
                    </text>
                    <text x="12" y="53" fontSize="11" fontWeight="600" fill="#34d399">
                      Occupancy: {Math.round(hoveredPoint.occupancy)} people
                    </text>
                    {hoveredPoint.occupancy === 0 && hoveredPoint.power >= 0.5 && (
                      <text x="12" y="72" fontSize="10" fontWeight="700" fill="#fbbf24">
                        High load while unoccupied
                      </text>
                    )}
                  </g>
                );
              })()}
            </svg>
          )}
        </div>
      </div>
  );
}

const statusStyles = {
  blue: {
    icon: 'bg-blue-50 text-blue-600',
    badge: 'text-blue-700 bg-blue-50 border-blue-100',
  },
  violet: {
    icon: 'bg-violet-50 text-violet-600',
    badge: 'text-violet-700 bg-violet-50 border-violet-100',
  },
  emerald: {
    icon: 'bg-emerald-50 text-emerald-600',
    badge: 'text-emerald-700 bg-emerald-50 border-emerald-100',
  },
  amber: {
    icon: 'bg-amber-50 text-amber-600',
    badge: 'text-amber-700 bg-amber-50 border-amber-100',
  },
  rose: {
    icon: 'bg-rose-50 text-rose-600',
    badge: 'text-rose-700 bg-rose-50 border-rose-100',
  },
  slate: {
    icon: 'bg-slate-100 text-slate-500',
    badge: 'text-slate-600 bg-slate-100 border-slate-200',
  },
};

export function AnalyticsKpi({
  icon: Icon,
  label,
  value,
  unit,
  subtitle,
  status = 'blue',
  statusLabel,
}) {
  const styles = statusStyles[status] || statusStyles.blue;
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className={`shrink-0 rounded-xl p-2.5 ${styles.icon}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-500">{label}</p>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 break-words">
            {value}{' '}
            {unit && <span className="text-xs font-normal text-slate-500">{unit}</span>}
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">{subtitle}</p>
          {statusLabel && (
            <span className={`mt-2 inline-flex rounded-full border px-2 py-0.5 text-[9px] font-bold ${styles.badge}`}>
              {statusLabel}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function AnalyticsInsights({ insights }) {
  return (
    <section className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/90 via-white to-emerald-50/60 p-4 sm:p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-blue-600" />
        <h2 className="text-sm font-bold text-slate-900">Auto-generated campus insights</h2>
        <span className="ml-auto text-[10px] font-semibold uppercase tracking-wide text-slate-500">
          Live telemetry
        </span>
      </div>
      {insights.length === 0 ? (
        <p className="rounded-xl border border-white/80 bg-white/70 p-3 text-xs text-slate-500">
          Insights will appear when telemetry is available for this selection.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {insights.map((insight) => {
            const styles = statusStyles[insight.tone] || statusStyles.blue;
            return (
              <article
                key={insight.label}
                className="min-w-0 rounded-xl border border-white/90 bg-white/85 p-3.5"
              >
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  {insight.label}
                </p>
                <p className="mt-1 text-sm font-bold leading-snug text-slate-900">
                  {insight.value}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  {insight.detail}
                </p>
                <span className={`mt-2 inline-flex rounded-full border px-2 py-0.5 text-[9px] font-bold ${styles.badge}`}>
                  {insight.tone === 'amber' ? 'Review opportunity' : 'Telemetry based'}
                </span>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function BuildingEfficiencyTable({ buildings }) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-sm">
      <div className="mb-4">
        <h2 className="text-base font-bold text-slate-900">Building efficiency comparison</h2>
        <p className="mt-1 text-xs text-slate-500">
          Buildings ranked by average combined room load for the selected period.
        </p>
      </div>
      {buildings.length === 0 ? (
        <p className="py-4 text-xs text-slate-400">No building telemetry is available.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-500">
                <th className="px-3 py-2.5 font-bold">Rank</th>
                <th className="px-3 py-2.5 font-bold">Building</th>
                <th className="px-3 py-2.5 text-right font-bold">Avg total power</th>
                <th className="px-3 py-2.5 text-right font-bold">Avg occupancy</th>
                <th className="px-3 py-2.5 text-right font-bold">kW / person</th>
                <th className="px-3 py-2.5 text-right font-bold">Active alerts</th>
              </tr>
            </thead>
            <tbody>
              {buildings.map((building, index) => {
                const efficiencyTone =
                  building.power_per_occupant === null
                    ? 'text-slate-400'
                    : building.power_per_occupant > 3
                    ? 'text-rose-700'
                    : building.power_per_occupant > 1.5
                    ? 'text-amber-700'
                    : 'text-emerald-700';
                return (
                  <tr
                    key={building.building_code}
                    className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70"
                  >
                    <td className="px-3 py-3 font-bold text-slate-400">#{index + 1}</td>
                    <td className="px-3 py-3 font-semibold text-slate-800">
                      {building.building_name}
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-slate-900">
                      {building.total_power_kw.toFixed(1)} kW
                    </td>
                    <td className="px-3 py-3 text-right text-slate-600">
                      {building.avg_occupancy.toFixed(1)} people
                    </td>
                    <td className={`px-3 py-3 text-right font-bold ${efficiencyTone}`}>
                      {building.power_per_occupant === null
                        ? '—'
                        : `${building.power_per_occupant.toFixed(2)} kW`}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span className={`inline-flex min-w-7 justify-center rounded-full px-2 py-1 font-bold ${
                        building.active_alerts
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}>
                        {building.active_alerts}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function IdleWasteHotspots({ rooms, buildings, onOpenRoom }) {
  const buildingNameByCode = new Map(
    buildings.map((building) => [building.code, building.name || building.code])
  );

  return (
    <section className="rounded-2xl border border-amber-200/80 bg-white p-4 sm:p-6 shadow-sm">
      <div className="mb-4 flex items-start gap-3">
        <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
          <TriangleAlert className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">Top Idle Waste Hotspots</h2>
          <p className="mt-1 text-xs text-slate-500">
            Rooms with the highest average power draw in zero-occupancy readings.
          </p>
        </div>
      </div>
      {rooms.length === 0 ? (
        <p className="rounded-xl bg-emerald-50 px-3 py-3 text-xs text-emerald-700">
          No significant idle-load hotspots found in this period.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rooms.map((room, index) => (
            <article
              key={room.room_id}
              className="flex min-w-0 flex-col justify-between rounded-xl border border-amber-100 bg-amber-50/40 p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900">
                    {buildingNameByCode.get(room.building_code) || room.building_code} · Room {room.room_label}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Idle in {room.idle_pct}% of readings
                  </p>
                </div>
                <span className="shrink-0 rounded-lg bg-white px-2 py-1 text-xs font-extrabold text-amber-700">
                  {room.idle_kw.toFixed(1)} kW
                </span>
              </div>
              <button
                type="button"
                disabled={!onOpenRoom}
                onClick={() => onOpenRoom?.(room.building_code, room.room_id)}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-white px-3 py-2 text-[11px] font-bold text-amber-800 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Open room view <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
              <span className="sr-only">Hotspot rank {index + 1}</span>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function AnalyticsDetails({
  analytics,
  donutSegments,
  hoveredBuilding,
  setHoveredBuilding,
  scheduleBreakdown,
  timeRange,
}) {
  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Building Energy Load Share
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Proportional average kW draw across campus buildings
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-around gap-6 my-4">
            <div className="relative w-40 h-40 shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 140 140">
                <circle
                  cx="70"
                  cy="70"
                  r={donutSegments.radius}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="18"
                />
                {donutSegments.segments.map((seg) => (
                  <circle
                    key={seg.building_code}
                    cx="70"
                    cy="70"
                    r={donutSegments.radius}
                    fill="none"
                    stroke={seg.hex}
                    strokeWidth={hoveredBuilding === seg.building_code ? '22' : '18'}
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                    className="transition-all duration-200 cursor-pointer"
                    onMouseEnter={() => setHoveredBuilding(seg.building_code)}
                    onMouseLeave={() => setHoveredBuilding(null)}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-[10px] font-bold uppercase text-slate-400">
                  {donutSegments.segments.find(
                    (segment) => segment.building_code === hoveredBuilding
                  )?.label || 'Combined'}
                </span>
                <span className="text-lg font-extrabold text-slate-900">
                  {hoveredBuilding
                    ? `${
                        donutSegments.segments.find((s) => s.building_code === hoveredBuilding)
                          ?.avg_kw || 0
                      } kW`
                    : `${donutSegments.totalKw} kW`}
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3">
              {donutSegments.segments.length === 0 ? (
                <p className="text-xs text-slate-400">No building load data available.</p>
              ) : (
                donutSegments.segments.map((seg) => (
                  <div
                    key={seg.building_code}
                    onMouseEnter={() => setHoveredBuilding(seg.building_code)}
                    onMouseLeave={() => setHoveredBuilding(null)}
                    className={`p-2.5 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                      hoveredBuilding === seg.building_code
                        ? 'bg-slate-50 border-slate-300'
                        : 'border-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: seg.hex }}
                      />
                      <div>
                        <p className="text-xs font-bold text-slate-800">{seg.label}</p>
                        <p className="text-[11px] text-slate-400">
                          {seg.avg_util_pct}% avg seat occupancy
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-slate-900">{seg.avg_kw} kW</p>
                      <p className="text-[11px] font-semibold text-slate-500">
                        {seg.pctDisplay}% share
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                9-to-5 Academic vs. After-Hours Load Profile
              </h3>
              <Clock className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Comparing daytime lecture operations (09:00–17:00 IST) against standby hours
            </p>
          </div>

          <div className="space-y-5 my-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">
                  Daytime Academic Hours (9:00 AM – 5:00 PM)
                </span>
                <span className="font-bold text-blue-600">
                  {scheduleBreakdown.avgDayKw} kW avg · {scheduleBreakdown.avgDayOcc}% occupied
                </span>
              </div>
              <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden p-0.5">
                <div
                  className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-full transition-all duration-500"
                  style={{ width: `${scheduleBreakdown.dayPctWidth}%` }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">
                  After-Hours Standby (5:00 PM – 9:00 AM)
                </span>
                <span className="font-bold text-amber-600">
                  {scheduleBreakdown.avgNightKw} kW avg · {scheduleBreakdown.avgNightOcc}% occupied
                </span>
              </div>
              <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden p-0.5">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full transition-all duration-500"
                  style={{ width: `${scheduleBreakdown.nightPctWidth}%` }}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">
                After-hours average load vs. daytime average:
              </span>
              <span className="font-extrabold text-slate-900">
                {scheduleBreakdown.nightRatio}% of daytime load
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Classroom Utilization &amp; Idle Load Leaderboard
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Top active classrooms ranked by occupancy efficiency across {timeRange.toLowerCase()}
            </p>
          </div>
          <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-3 py-1 rounded-full self-start sm:self-auto">
            Showing top {analytics.topRooms.length} rooms
          </span>
        </div>

        {analytics.topRooms.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">No room ranking data available yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {analytics.topRooms.map((r, idx) => {
              const util = Math.min(100, Number(r.util_pct || 0));
              const hasWaste = Number(r.idle_kw || 0) > 0.5;
              return (
                <div
                  key={r.room_id}
                  className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/40 hover:bg-white transition space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center">
                        #{idx + 1}
                      </span>
                      <span className="font-bold text-sm text-slate-900">{r.room_label}</span>
                    </div>
                    <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                      {util}% util
                    </span>
                  </div>

                  <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                      style={{ width: `${util}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                    <span>Avg load: {r.avg_kw} kW</span>
                    {hasWaste ? (
                      <span className="text-amber-600 font-semibold">
                        Idle draw: {r.idle_kw} kW
                      </span>
                    ) : (
                      <span className="text-slate-400">Optimal standby</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
