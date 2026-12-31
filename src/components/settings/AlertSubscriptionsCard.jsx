import { Bell, Save } from 'lucide-react';
import ToggleRow from './ToggleRow';

export default function AlertSubscriptionsCard({
  assignedBuilding,
  preferences,
  togglePreference,
  isSavingProfile,
  isReadOnly = false,
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
        <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
          <Bell className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">Alert Subscriptions</h2>
          <p className="text-xs text-slate-400">
            Choose which anomaly notifications apply to {assignedBuilding === 'All' ? 'all buildings' : assignedBuilding}
          </p>
        </div>
      </div>
      <div className="space-y-3">
        <ToggleRow title="Critical CO₂ Concentration Alerts" description="Notify immediately when classroom CO₂ exceeds critical ventilation thresholds." checked={preferences.notify_critical_co2} onChange={() => togglePreference('notify_critical_co2')} disabled={isReadOnly} />
        <ToggleRow title="Unoccupied Power Waste Alerts" description="Flag classrooms drawing HVAC or lighting power with zero occupancy." checked={preferences.notify_idle_waste} onChange={() => togglePreference('notify_idle_waste')} disabled={isReadOnly} />
        <ToggleRow title="Thermal Comfort Drift Warnings" description="Alert when indoor temperature moves outside configured comfort bounds." checked={preferences.notify_thermal_drift} onChange={() => togglePreference('notify_thermal_drift')} disabled={isReadOnly} />
        <ToggleRow title="Daily Campus Energy Digest" description="Send an end-of-day summary of kWh consumption and efficiency score." checked={preferences.notify_daily_digest} onChange={() => togglePreference('notify_daily_digest')} disabled={isReadOnly} />
      </div>
      <div className="pt-2 flex justify-end">
        <button
          type="submit"
          disabled={isSavingProfile || isReadOnly}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-5 rounded-xl text-xs transition cursor-pointer shadow-sm shadow-blue-500/20 disabled:opacity-60"
        >
          <Save className="w-3.5 h-3.5" />
          {isSavingProfile ? 'Saving preferences...' : 'Save profile & preferences'}
        </button>
      </div>
    </div>
  );
}
