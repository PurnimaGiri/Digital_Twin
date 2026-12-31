import { Sliders } from 'lucide-react';

export default function TelemetryPreferencesCard({
  preferences,
  setPreferences,
  allowedLandingViews,
  isReadOnly = false,
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5">
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
        <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
          <Sliders className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">Telemetry &amp; Display Preferences</h2>
          <p className="text-xs text-slate-400">Customize units and live polling behavior</p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Temperature Unit</label>
          <select
            value={preferences.temp_unit}
            disabled={isReadOnly}
            onChange={(e) => setPreferences((prev) => ({ ...prev, temp_unit: e.target.value }))}
            className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 cursor-pointer"
          >
            <option value="C">Celsius (°C)</option>
            <option value="F">Fahrenheit (°F)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Sync Cadence</label>
          <select
            value={preferences.refresh_interval}
            disabled={isReadOnly}
            onChange={(e) => setPreferences((prev) => ({ ...prev, refresh_interval: e.target.value }))}
            className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 cursor-pointer"
          >
            <option value="realtime">Instant WebSocket</option>
            <option value="15">Every 15 seconds</option>
            <option value="30">Every 30 seconds</option>
            <option value="60">Every 60 seconds</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Default Landing Page</label>
          <select
            value={preferences.default_view}
            disabled={isReadOnly}
            onChange={(e) => setPreferences((prev) => ({ ...prev, default_view: e.target.value }))}
            className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 cursor-pointer"
          >
            {allowedLandingViews.map((view) => (
              <option key={view} value={view}>{view}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
