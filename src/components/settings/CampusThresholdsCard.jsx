import { Lock, Save, ShieldAlert } from 'lucide-react';

export default function CampusThresholdsCard({
  thresholds,
  setThresholds,
  canEditSystemThresholds,
  isSavingThresholds,
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-red-50 text-red-600 rounded-xl">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Campus Alert Thresholds</h2>
            <p className="text-xs text-slate-400">Global telemetry trigger boundaries</p>
          </div>
        </div>
        {!canEditSystemThresholds && (
          <span className="flex items-center gap-1 text-[10px] font-bold bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full">
            <Lock className="w-3 h-3" /> Read-only
          </span>
        )}
      </div>
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">CO₂ Warning Level (ppm)</label>
          <input type="number" min="600" max="2000" step="50" disabled={!canEditSystemThresholds} value={thresholds.co2_warning_ppm} onChange={(e) => setThresholds((prev) => ({ ...prev, co2_warning_ppm: e.target.value }))} className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-500" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">CO₂ Critical Level (ppm)</label>
          <input type="number" min="800" max="3000" step="50" disabled={!canEditSystemThresholds} value={thresholds.co2_critical_ppm} onChange={(e) => setThresholds((prev) => ({ ...prev, co2_critical_ppm: e.target.value }))} className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-500" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Idle Standby Power Waste Threshold (kW)</label>
          <input type="number" min="0.2" max="20" step="0.1" disabled={!canEditSystemThresholds} value={thresholds.idle_power_threshold_kw} onChange={(e) => setThresholds((prev) => ({ ...prev, idle_power_threshold_kw: e.target.value }))} className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-500" />
          <p className="text-[11px] text-slate-400 mt-1">Triggers an idle waste alert if occupancy is 0 and power exceeds this value.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Min Comfort Temp (°C)</label>
            <input type="number" min="14" max="25" step="0.5" disabled={!canEditSystemThresholds} value={thresholds.temp_min_c} onChange={(e) => setThresholds((prev) => ({ ...prev, temp_min_c: e.target.value }))} className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-500" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Max Comfort Temp (°C)</label>
            <input type="number" min="22" max="35" step="0.5" disabled={!canEditSystemThresholds} value={thresholds.temp_max_c} onChange={(e) => setThresholds((prev) => ({ ...prev, temp_max_c: e.target.value }))} className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-500" />
          </div>
        </div>
      </div>
      {canEditSystemThresholds ? (
        <div className="pt-2">
          <button type="submit" disabled={isSavingThresholds} className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 px-4 rounded-xl text-xs transition cursor-pointer disabled:opacity-60">
            <Save className="w-3.5 h-3.5" />
            {isSavingThresholds ? 'Updating thresholds...' : 'Update campus thresholds'}
          </button>
        </div>
      ) : (
        <p className="text-[11px] text-slate-400 bg-slate-50 p-3 rounded-xl border border-slate-100">Only Facility Administrators and Energy Managers can modify campus-wide alert thresholds.</p>
      )}
    </div>
  );
}
