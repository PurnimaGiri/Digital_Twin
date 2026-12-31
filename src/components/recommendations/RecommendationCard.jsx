import {
  AlertTriangle,
  Box,
  Building2,
  CheckCircle2,
  Clock,
  Droplets,
  Lightbulb,
  ShieldAlert,
  Thermometer,
  Users,
  Wind,
  XCircle,
  Zap,
} from 'lucide-react';

function getCategoryIcon(type) {
  switch (type) {
    case 'occupancy':
      return <Users className="w-5 h-5 text-indigo-600" />;
    case 'energy':
      return <Zap className="w-5 h-5 text-amber-500" />;
    case 'temperature':
      return <Thermometer className="w-5 h-5 text-orange-500" />;
    case 'ventilation':
      return <Wind className="w-5 h-5 text-sky-500" />;
    case 'humidity':
      return <Droplets className="w-5 h-5 text-blue-500" />;
    case 'hvac':
      return <Zap className="w-5 h-5 text-red-500" />;
    case 'sensor':
      return <AlertTriangle className="w-5 h-5 text-purple-500" />;
    default:
      return <Lightbulb className="w-5 h-5 text-blue-600" />;
  }
}

function getPriorityBadge(priority) {
  const value = String(priority).toLowerCase();
  switch (value) {
    case 'high':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'medium':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export default function RecommendationCard({
  item,
  actionLoadingId,
  handleViewInTwin,
  handleStatusChange,
  isReadOnly = false,
}) {
  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 transition hover:border-slate-300">
      <div className="flex items-start gap-4">
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 shrink-0">
          {getCategoryIcon(item.recommendation_type)}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-slate-900 text-base">{item.title}</h3>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider ${getPriorityBadge(
                item.priority
              )}`}
            >
              {item.priority}
            </span>
            <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full uppercase">
              {item.recommendation_type}
            </span>
            {item.sourceAlert && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 rounded-full">
                <ShieldAlert className="w-3 h-3" />
                ALT-{String(item.sourceAlert.id).padStart(4, '0')} · {String(item.sourceAlert.alert_type || '').replace(/_/g, ' ')}
              </span>
            )}
          </div>

          <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
            {item.description}
          </p>
          <p className="text-[11px] font-medium text-slate-700">
            Current reading: {item.currentReading}
          </p>

          <div className="flex items-center gap-4 text-[11px] text-slate-400 pt-0.5 flex-wrap">
            <span className="flex items-center gap-1 font-medium text-slate-600">
              <Building2 className="w-3.5 h-3.5 text-slate-400" />
              {item.buildingName}
              {item.floorName ? ` · ${item.floorName}` : ''}
              {item.roomNo ? ` · Room ${item.roomNo}` : ''}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {new Date(item.created_at).toLocaleDateString()}{' '}
              {new Date(item.created_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 self-end md:self-center shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100 w-full md:w-auto justify-end">
        <button
          type="button"
          onClick={() => handleViewInTwin(item.buildingCode)}
          disabled={!item.buildingCode}
          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50 cursor-pointer"
        >
          <Box className="h-3.5 w-3.5" />
          View in 3D Twin
        </button>
        {!isReadOnly && item.status === 'pending' && (
          <>
            <button
              disabled={actionLoadingId === item.id}
              onClick={() => handleStatusChange(item.id, 'accepted')}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Accept
            </button>
            <button
              disabled={actionLoadingId === item.id}
              onClick={() => handleStatusChange(item.id, 'dismissed')}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
            >
              <XCircle className="w-3.5 h-3.5" />
              Dismiss
            </button>
          </>
        )}

        {!isReadOnly && item.status === 'accepted' && (
          <button
            disabled={actionLoadingId === item.id}
            onClick={() => handleStatusChange(item.id, 'completed')}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Mark Complete
          </button>
        )}

        {(isReadOnly || item.status === 'completed' || item.status === 'dismissed') && (
          <span className="text-xs font-bold text-slate-400 capitalize bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
            {isReadOnly ? `Read-only · ${item.status}` : item.status}
          </span>
        )}
      </div>
    </div>
  );
}
