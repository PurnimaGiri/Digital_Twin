import React, { useState, useEffect, useMemo } from 'react';
import {
  User,
  Bell,
  Sliders,
  ShieldAlert,
  Save,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Mail,
  Briefcase,
  ShieldCheck,
  RefreshCw,
  Lock,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const DEFAULT_PREFERENCES = {
  temp_unit: 'C',
  refresh_interval: '30',
  default_view: 'Dashboard',
  notify_critical_co2: true,
  notify_idle_waste: true,
  notify_thermal_drift: true,
  notify_daily_digest: false,
};

const DESIGNATION_TABS = {
  'Facility Administrator': [
    'Dashboard',
    'Building',
    'Alerts',
    'Recommendations',
    'Analytics',
    'Reports',
    'Users',
    'Settings',
  ],
  'Energy Manager': [
    'Dashboard',
    'Building',
    'Alerts',
    'Recommendations',
    'Analytics',
    'Reports',
    'Settings',
  ],
  'Operations Staff': [
    'Dashboard',
    'Building',
    'Alerts',
    'Recommendations',
    'Settings',
  ],
  'Read-only User': ['Dashboard', 'Building', 'Settings'],
};

const BUILDING_NAMES = {
  All: 'All Campus Buildings (SVH, ENG, LAW)',
  SVH: 'SVH Block',
  ENG: 'Engineering Block',
  LAW: 'Law Block',
};

export default function SettingsView({ userName = 'User', userProfile = null }) {
  const designation = userProfile?.designation || 'Read-only User';
  const assignedBuilding = userProfile?.assigned_building || 'All';
  const canEditSystemThresholds =
    designation === 'Facility Administrator' || designation === 'Energy Manager';

  const allowedLandingViews = useMemo(() => {
    const tabs = DESIGNATION_TABS[designation] || DESIGNATION_TABS['Read-only User'];
    return tabs.filter((tab) => tab !== 'Settings');
  }, [designation]);

  const [fullName, setFullName] = useState(userProfile?.full_name || userName);
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [thresholds, setThresholds] = useState({
    co2_warning_ppm: 1000,
    co2_critical_ppm: 1200,
    idle_power_threshold_kw: 1.5,
    temp_min_c: 20.0,
    temp_max_c: 26.0,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingThresholds, setIsSavingThresholds] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [currentTime24, setCurrentTime24] = useState('');

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  useEffect(() => {
    const updateClock = () => {
      setCurrentTime24(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    async function loadSettings() {
      setIsLoading(true);
      setErrorMessage('');
      try {
        if (userProfile?.id) {
          const { data: profileRow } = await supabase
            .from('user_profiles')
            .select('full_name, preferences')
            .eq('id', userProfile.id)
            .single();

          if (profileRow) {
            if (profileRow.full_name) setFullName(profileRow.full_name);
            if (profileRow.preferences) {
              setPreferences((prev) => ({ ...prev, ...profileRow.preferences }));
            }
          }
        }

        const { data: sysRow } = await supabase
          .from('system_settings')
          .select(
            'co2_warning_ppm, co2_critical_ppm, idle_power_threshold_kw, temp_min_c, temp_max_c'
          )
          .eq('id', 1)
          .single();

        if (sysRow) {
          setThresholds({
            co2_warning_ppm: Number(sysRow.co2_warning_ppm),
            co2_critical_ppm: Number(sysRow.co2_critical_ppm),
            idle_power_threshold_kw: Number(sysRow.idle_power_threshold_kw),
            temp_min_c: Number(sysRow.temp_min_c),
            temp_max_c: Number(sysRow.temp_max_c),
          });
        }
      } catch (err) {
        console.error('Settings load error:', err);
        setErrorMessage('Some settings could not be loaded. Using default values.');
      } finally {
        setIsLoading(false);
      }
    }

    loadSettings();
  }, [userProfile?.id]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage('');
    }, 3500);
  };

  const handleSaveUserSettings = async (e) => {
    e.preventDefault();
    if (!userProfile?.id) return;

    setIsSavingProfile(true);
    setErrorMessage('');
    try {
      const trimmedName = fullName.trim() || userName;
      const { error } = await supabase
        .from('user_profiles')
        .update({
          full_name: trimmedName,
          preferences,
        })
        .eq('id', userProfile.id);

      if (error) throw error;
      showToast('Profile and personal preferences saved.');
    } catch (err) {
      console.error('Save user settings error:', err);
      setErrorMessage(err.message || 'Failed to save user settings.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSaveThresholds = async (e) => {
    e.preventDefault();
    if (!canEditSystemThresholds) return;

    if (Number(thresholds.co2_warning_ppm) >= Number(thresholds.co2_critical_ppm)) {
      setErrorMessage('CO₂ Warning threshold must be lower than CO₂ Critical threshold.');
      return;
    }

    if (Number(thresholds.temp_min_c) >= Number(thresholds.temp_max_c)) {
      setErrorMessage('Minimum comfort temperature must be lower than maximum temperature.');
      return;
    }

    setIsSavingThresholds(true);
    setErrorMessage('');
    try {
      const { error } = await supabase
        .from('system_settings')
        .update({
          co2_warning_ppm: Number(thresholds.co2_warning_ppm),
          co2_critical_ppm: Number(thresholds.co2_critical_ppm),
          idle_power_threshold_kw: Number(thresholds.idle_power_threshold_kw),
          temp_min_c: Number(thresholds.temp_min_c),
          temp_max_c: Number(thresholds.temp_max_c),
          updated_by: userProfile?.id || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);

      if (error) throw error;
      showToast('Campus alert thresholds updated across all monitoring nodes.');
    } catch (err) {
      console.error('Save thresholds error:', err);
      setErrorMessage(err.message || 'Failed to update campus thresholds.');
    } finally {
      setIsSavingThresholds(false);
    }
  };

  const togglePreference = (key) => {
    setPreferences((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  return (
    <div className="flex-1 p-4 sm:p-8 bg-slate-50 text-slate-900 overflow-y-auto h-full space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <span>CampusTwin</span>
          <span>/</span>
          <span className="text-slate-900 font-bold">Settings</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-600 font-mono font-semibold bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
            Updated {currentTime24 || '00:00:00'}
          </span>
          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-xs border border-blue-200 uppercase">
            {getInitials(fullName)}
          </div>
        </div>
      </div>

      <div>
        <p className="text-[10px] sm:text-xs font-bold tracking-wider text-blue-600 uppercase mb-1">
          IILM UNIVERSITY • GREATER NOIDA
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Account &amp; System Preferences
        </h1>
        <p className="text-slate-500 text-xs sm:text-sm mt-1">
          Manage your profile identity, alert notifications, telemetry display options, and campus operating thresholds.
        </p>
      </div>

      {toastMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 flex items-center gap-2 font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 flex items-center gap-2 font-semibold">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 flex flex-col items-center justify-center gap-3">
          <RefreshCw className="w-6 h-6 text-blue-600 animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Loading settings from Supabase...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSaveUserSettings} className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Account Identity &amp; Role Scope</h2>
                  <p className="text-xs text-slate-400">Your university credentials and building permissions</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    University Email
                  </label>
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-500 font-medium">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{userProfile?.email || 'Not available'}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    System Designation
                  </label>
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-700 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>{designation}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Academic / Administrative Post
                  </label>
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-700 font-semibold">
                    <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{userProfile?.post || designation}</span>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-slate-800">Assigned Monitoring Scope</p>
                    <p className="text-[11px] text-slate-500">
                      {BUILDING_NAMES[assignedBuilding] || assignedBuilding}
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 uppercase">
                  {userProfile?.status || 'Active'}
                </span>
              </div>
            </div>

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
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Temperature Unit
                  </label>
                  <select
                    value={preferences.temp_unit}
                    onChange={(e) =>
                      setPreferences((prev) => ({ ...prev, temp_unit: e.target.value }))
                    }
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="C">Celsius (°C)</option>
                    <option value="F">Fahrenheit (°F)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Sync Cadence
                  </label>
                  <select
                    value={preferences.refresh_interval}
                    onChange={(e) =>
                      setPreferences((prev) => ({ ...prev, refresh_interval: e.target.value }))
                    }
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="realtime">Instant WebSocket</option>
                    <option value="15">Every 15 seconds</option>
                    <option value="30">Every 30 seconds</option>
                    <option value="60">Every 60 seconds</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Default Landing Page
                  </label>
                  <select
                    value={preferences.default_view}
                    onChange={(e) =>
                      setPreferences((prev) => ({ ...prev, default_view: e.target.value }))
                    }
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 cursor-pointer"
                  >
                    {allowedLandingViews.map((view) => (
                      <option key={view} value={view}>
                        {view}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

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
                <ToggleRow
                  title="Critical CO₂ Concentration Alerts"
                  description="Notify immediately when classroom CO₂ exceeds critical ventilation thresholds."
                  checked={preferences.notify_critical_co2}
                  onChange={() => togglePreference('notify_critical_co2')}
                />
                <ToggleRow
                  title="Unoccupied Power Waste Alerts"
                  description="Flag classrooms drawing HVAC or lighting power with zero occupancy."
                  checked={preferences.notify_idle_waste}
                  onChange={() => togglePreference('notify_idle_waste')}
                />
                <ToggleRow
                  title="Thermal Comfort Drift Warnings"
                  description="Alert when indoor temperature moves outside configured comfort bounds."
                  checked={preferences.notify_thermal_drift}
                  onChange={() => togglePreference('notify_thermal_drift')}
                />
                <ToggleRow
                  title="Daily Campus Energy Digest"
                  description="Send an end-of-day summary of kWh consumption and efficiency score."
                  checked={preferences.notify_daily_digest}
                  onChange={() => togglePreference('notify_daily_digest')}
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-5 rounded-xl text-xs transition cursor-pointer shadow-sm shadow-blue-500/20 disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSavingProfile ? 'Saving preferences...' : 'Save profile & preferences'}
                </button>
              </div>
            </div>
          </form>

          <form onSubmit={handleSaveThresholds} className="lg:col-span-5 space-y-6">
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    CO₂ Warning Level (ppm)
                  </label>
                  <input
                    type="number"
                    min="600"
                    max="2000"
                    step="50"
                    disabled={!canEditSystemThresholds}
                    value={thresholds.co2_warning_ppm}
                    onChange={(e) =>
                      setThresholds((prev) => ({
                        ...prev,
                        co2_warning_ppm: e.target.value,
                      }))
                    }
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    CO₂ Critical Level (ppm)
                  </label>
                  <input
                    type="number"
                    min="800"
                    max="3000"
                    step="50"
                    disabled={!canEditSystemThresholds}
                    value={thresholds.co2_critical_ppm}
                    onChange={(e) =>
                      setThresholds((prev) => ({
                        ...prev,
                        co2_critical_ppm: e.target.value,
                      }))
                    }
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Idle Standby Power Waste Threshold (kW)
                  </label>
                  <input
                    type="number"
                    min="0.2"
                    max="20"
                    step="0.1"
                    disabled={!canEditSystemThresholds}
                    value={thresholds.idle_power_threshold_kw}
                    onChange={(e) =>
                      setThresholds((prev) => ({
                        ...prev,
                        idle_power_threshold_kw: e.target.value,
                      }))
                    }
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Triggers an idle waste alert if occupancy is 0 and power exceeds this value.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Min Comfort Temp (°C)
                    </label>
                    <input
                      type="number"
                      min="14"
                      max="25"
                      step="0.5"
                      disabled={!canEditSystemThresholds}
                      value={thresholds.temp_min_c}
                      onChange={(e) =>
                        setThresholds((prev) => ({
                          ...prev,
                          temp_min_c: e.target.value,
                        }))
                      }
                      className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Max Comfort Temp (°C)
                    </label>
                    <input
                      type="number"
                      min="22"
                      max="35"
                      step="0.5"
                      disabled={!canEditSystemThresholds}
                      value={thresholds.temp_max_c}
                      onChange={(e) =>
                        setThresholds((prev) => ({
                          ...prev,
                          temp_max_c: e.target.value,
                        }))
                      }
                      className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-500"
                    />
                  </div>
                </div>
              </div>

              {canEditSystemThresholds ? (
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSavingThresholds}
                    className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 px-4 rounded-xl text-xs transition cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {isSavingThresholds ? 'Updating thresholds...' : 'Update campus thresholds'}
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  Only Facility Administrators and Energy Managers can modify campus-wide alert thresholds.
                </p>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function ToggleRow({ title, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 p-3 rounded-xl border border-slate-100 hover:bg-slate-50/70 transition">
      <div>
        <p className="text-xs font-bold text-slate-800">{title}</p>
        <p className="text-[11px] text-slate-400 mt-0.5">{description}</p>
      </div>
      <button
        type="button"
        onClick={onChange}
        className={`w-10 h-5 rounded-full transition-colors relative shrink-0 cursor-pointer ${
          checked ? 'bg-blue-600' : 'bg-slate-300'
        }`}
      >
        <span
          className={`w-4 h-4 bg-white rounded-full absolute top-0.5 transition-transform shadow-sm ${
            checked ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  );
}