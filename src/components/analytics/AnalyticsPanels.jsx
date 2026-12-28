import {
  Clock,
  RefreshCw,
  SlidersHorizontal,
  Thermometer,
  TrendingUp,
  Wind,
  Zap,
} from 'lucide-react';

export function AnalyticsChart({
  metricConfig,
  showOccupancyOverlay,
  showMainChartControls,
  setChartMetricMode,
  chartMetricMode,
  setShowOccupancyOverlay,
  setShowMainChartControls,
  pointsFormatted,
  isLoading,
  rooms,
  plotBottom,
  plotHeight,
  plotLeft,
  plotRight,
  plotTop,
  maxPrimaryVal,
  areaPath,
  occupancyPath,
  primaryPath,
  hoveredPoint,
  hoveredIdx,
  setHoveredIdx,
  labelStep,
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              <h2 className="text-base font-bold text-slate-900">{metricConfig.title}</h2>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500 mt-1">
              <span className="flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: metricConfig.color }}
                />
                Primary ({metricConfig.unit})
              </span>
              {showOccupancyOverlay && (
                <span className="flex items-center gap-1.5">
                  <span className="w-4 border-t-2 border-dashed border-emerald-500" />
                  Seat Occupancy (%)
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {showMainChartControls && (
              <>
                <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setChartMetricMode('energy')}
                    className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition ${
                      chartMetricMode === 'energy'
                        ? 'bg-white text-blue-600 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Energy
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMetricMode('co2')}
                    className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition ${
                      chartMetricMode === 'co2'
                        ? 'bg-white text-sky-600 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    <Wind className="w-3.5 h-3.5" />
                    CO₂
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMetricMode('temp')}
                    className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition ${
                      chartMetricMode === 'temp'
                        ? 'bg-white text-orange-600 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    <Thermometer className="w-3.5 h-3.5" />
                    Temp
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowOccupancyOverlay(!showOccupancyOverlay)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                    showOccupancyOverlay
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  Occupancy %
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowMainChartControls(!showMainChartControls)}
              className={`p-2 border rounded-xl transition cursor-pointer ${
                showMainChartControls
                  ? 'bg-blue-50 border-blue-200 text-blue-600'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
              title="Toggle chart controls"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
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

              {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                const yPos = plotBottom - ratio * plotHeight;
                const leftLabel = Math.round(maxPrimaryVal * ratio);
                const rightLabel = Math.round(100 * ratio);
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
                    {showOccupancyOverlay && (
                      <text
                        x={plotRight + 10}
                        y={yPos + 3.5}
                        fontSize="10"
                        fill="#10b981"
                        textAnchor="start"
                      >
                        {rightLabel}%
                      </text>
                    )}
                  </g>
                );
              })}

              {areaPath && <path d={areaPath} fill="url(#analyticsAreaGrad)" />}

              {showOccupancyOverlay && occupancyPath && (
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

                    {showOccupancyOverlay && (
                      <circle
                        cx={pt.x}
                        cy={pt.occY}
                        r={isHovered ? '5' : '2.5'}
                        fill="#10b981"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                    )}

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
                const boxH = 74;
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
                      {metricConfig.unit === 'kW'
                        ? `Power: ${hoveredPoint.energy} kW`
                        : metricConfig.unit === 'ppm'
                        ? `CO₂: ${hoveredPoint.co2} ppm`
                        : `Temp: ${hoveredPoint.temp} °C`}
                    </text>
                    <text x="12" y="53" fontSize="11" fontWeight="600" fill="#34d399">
                      Occupancy: {hoveredPoint.occPct}% ({hoveredPoint.occupancy} pax)
                    </text>
                    <text x="12" y="67" fontSize="10" fill="#cbd5e1">
                      CO₂ {hoveredPoint.co2} ppm · {hoveredPoint.temp}°C
                    </text>
                  </g>
                );
              })()}
            </svg>
          )}
        </div>
      </div>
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
                  {scheduleBreakdown.avgNightKw} kW avg · 0% occupied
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
                After-hours base load ratio vs. daytime peak:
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
              const hasWaste = Number(r.waste_kwh || 0) > 0.5;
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
                        Idle waste: {r.waste_kwh} kWh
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
