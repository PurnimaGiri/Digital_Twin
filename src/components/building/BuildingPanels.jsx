export function MetricCell({ label, value }) {
  return (
    <div className="bg-white p-3.5 min-w-0">
      <p className="text-[11px] text-slate-500 font-medium">{label}</p>
      <p className="text-base font-bold text-slate-900 mt-0.5 break-words">
        {value}
      </p>
    </div>
  );
}

export function SummaryCard({ label, value }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4">
      <p className="text-xs text-slate-500 font-medium">{label}</p>
      <p className="text-xl font-bold text-slate-900 mt-1">{value}</p>
    </div>
  );
}

export function LayerButton({ icon, label, active, color, onClick }) {
  const colorClasses = {
    blue: active ? 'bg-blue-600' : 'bg-slate-300',
    emerald: active ? 'bg-emerald-600' : 'bg-slate-300',
    amber: active ? 'bg-amber-500' : 'bg-slate-300',
    sky: active ? 'bg-sky-500' : 'bg-slate-300',
    red: active ? 'bg-red-500' : 'bg-slate-300',
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-100/80 transition cursor-pointer"
    >
      <div className="flex items-center gap-2.5">
        {icon}
        <span className="text-xs font-semibold text-slate-700">{label}</span>
      </div>
      <div
        className={`w-8 h-4 rounded-full transition-colors relative ${colorClasses[color]}`}
      >
        <div
          className={`w-3 h-3 bg-white rounded-full absolute top-0.5 transition-transform ${
            active ? 'translate-x-4' : 'translate-x-0.5'
          }`}
        />
      </div>
    </button>
  );
}
