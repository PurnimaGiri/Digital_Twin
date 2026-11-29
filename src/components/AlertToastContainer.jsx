import React, { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, X, Zap, Wind, CheckCircle2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function AlertToastContainer({ assignedBuilding = 'All', onInspectAlert }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.toastId !== id));
  }, []);

  const pushToast = useCallback(
    (alertRecord) => {
      if (!alertRecord) return;
      const buildingCode = alertRecord.building_code || alertRecord.building || '';
      if (
        assignedBuilding &&
        assignedBuilding !== 'All' &&
        buildingCode &&
        buildingCode !== assignedBuilding
      ) {
        return;
      }

      const toastId = `${alertRecord.id || Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const severity = (alertRecord.severity || 'warning').toLowerCase();

      setToasts((prev) => [
        {
          ...alertRecord,
          toastId,
          severity,
        },
        ...prev.slice(0, 3),
      ]);

      setTimeout(() => {
        removeToast(toastId);
      }, 8000);
    },
    [assignedBuilding, removeToast]
  );

 useEffect(() => {
    const channelName = `live-alert-popups-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;

    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'alerts' },
        (payload) => {
          pushToast(payload.new);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [pushToast]);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[9999] flex flex-col gap-3 w-full max-w-sm pointer-events-none px-4 sm:px-0">
      {toasts.map((toast) => {
        const isCritical = toast.severity === 'critical' || toast.severity === 'high';
        const title = toast.title || toast.alert_type || 'System Alert';
        const message =
          toast.message ||
          toast.description ||
          'Abnormal sensor threshold detected in monitored zone.';
        const location = [toast.building_code, toast.room_number]
          .filter(Boolean)
          .join(' • ');

        return (
          <div
            key={toast.toastId}
            className={`pointer-events-auto rounded-2xl border p-4 shadow-2xl backdrop-blur-md transition-all ${
              isCritical
                ? 'bg-red-950/95 border-red-500/60 text-white'
                : 'bg-slate-900/95 border-amber-400/60 text-white'
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`p-2 rounded-xl shrink-0 ${
                  isCritical
                    ? 'bg-red-500/20 text-red-400'
                    : 'bg-amber-500/20 text-amber-400'
                }`}
              >
                {title.toLowerCase().includes('co2') ? (
                  <Wind className="w-5 h-5" />
                ) : title.toLowerCase().includes('energy') ||
                  title.toLowerCase().includes('power') ? (
                  <Zap className="w-5 h-5" />
                ) : (
                  <AlertTriangle className="w-5 h-5" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      isCritical
                        ? 'bg-red-500/20 text-red-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {isCritical ? 'Critical Alert' : 'Warning'}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeToast(toast.toastId)}
                    className="text-slate-400 hover:text-white transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <h4 className="text-sm font-bold mt-1.5 leading-snug">{title}</h4>
                {location && (
                  <p className="text-[11px] font-semibold text-blue-300 mt-0.5">
                    {location}
                  </p>
                )}
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {message}
                </p>

                {typeof onInspectAlert === 'function' && (
                  <button
                    type="button"
                    onClick={() => {
                      onInspectAlert(toast);
                      removeToast(toast.toastId);
                    }}
                    className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-300 hover:text-blue-200 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Inspect in 3D View
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}