export default function DashboardMetricCard({
  Icon,
  iconClassName,
  label,
  children,
}) {
  return (
    <div className="min-w-0 bg-white p-4 lg:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
      <div className="flex min-w-0 items-center justify-between gap-2 mb-3">
        <span className="min-w-0 text-xs text-slate-500 font-medium">{label}</span>
        <div className={`shrink-0 p-2 rounded-lg ${iconClassName}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
