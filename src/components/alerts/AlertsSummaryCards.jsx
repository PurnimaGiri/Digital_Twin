import { AlertTriangle, CheckCircle2, Clock, ShieldAlert } from 'lucide-react';

export default function AlertsSummaryCards({
  activeCount,
  highCount,
  acknowledgedCount,
  resolvedCount,
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500 font-medium">Open Active Alerts</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{activeCount}</p>
        </div>
        <div className="p-3 bg-red-50 text-red-600 rounded-xl">
          <AlertTriangle className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500 font-medium">High / Critical Priority</p>
          <p className="text-2xl font-bold text-red-600 mt-1">{highCount}</p>
        </div>
        <div className="p-3 bg-red-100 text-red-700 rounded-xl">
          <ShieldAlert className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500 font-medium">Acknowledged by Staff</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{acknowledgedCount}</p>
        </div>
        <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
          <Clock className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500 font-medium">Resolved Alerts</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{resolvedCount}</p>
        </div>
        <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
          <CheckCircle2 className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
