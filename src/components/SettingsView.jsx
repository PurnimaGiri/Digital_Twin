import { useState, useEffect, useMemo, useRef } from 'react';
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
  Plus,
  Trash2,
  Copy,
  FileUp,
  Download,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { fetchOrganizationCampus } from '../lib/organizationData';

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

export default function SettingsView({ userName = 'User', userProfile = null }) {
  const {
    organizationLabel,
    organizationId,
    campusRevision,
    refreshCampus,
  } = useAuth();
  const designation = userProfile?.designation || 'Read-only User';
  const canManageCampus =
    designation === 'Facility Administrator' ||
    designation.toLowerCase() === 'admin' ||
    String(userProfile?.role || '').toLowerCase() === 'admin';
  const assignedBuilding = userProfile?.assigned_building || 'All';
  const canEditSystemThresholds =
    designation === 'Facility Administrator' || designation === 'Energy Manager';

  const allowedLandingViews = useMemo(() => {
    const tabs = DESIGNATION_TABS[designation] || DESIGNATION_TABS['Read-only User'];
    return tabs.filter((tab) => tab !== 'Settings');
  }, [designation]);

  const [fullName, setFullName] = useState(userProfile?.full_name || userName);
  const [buildings, setBuildings] = useState([]);
  const [activeSection, setActiveSection] = useState('preferences');
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [thresholds, setThresholds] = useState({
    co2_warning_ppm: 1000,
    co2_critical_ppm: 1200,
    idle_power_threshold_kw: 1.5,
    temp_min_c: 20.0,
    temp_max_c: 26.0,
  });

  useEffect(() => {
    if (!organizationId) return;

    const loadBuildings = async () => {
      const { data, error } = await supabase
        .from('buildings')
        .select('code, name')
        .eq('organization_id', organizationId);

      if (error) {
        console.error('Error loading organization buildings:', error);
        return;
      }
      setBuildings(data || []);
    };

    loadBuildings();
  }, [campusRevision, organizationId]);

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
          {organizationLabel}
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

      {canManageCampus && (
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveSection('preferences')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeSection === 'preferences'
                ? 'bg-blue-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            Preferences
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('campus')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeSection === 'campus'
                ? 'bg-blue-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            Campus Structure
          </button>
        </div>
      )}

      {canManageCampus && activeSection === 'campus' ? (
        <CampusStructureManager
          organizationId={organizationId}
          campusRevision={campusRevision}
          onCampusChanged={refreshCampus}
        />
      ) : isLoading ? (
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
                      {assignedBuilding === 'All'
                        ? 'All campus buildings'
                        : buildings.find((building) => building.code === assignedBuilding)
                            ?.name || assignedBuilding}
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

function getStructureErrorMessage(error, action) {
  const details = [error?.message, error?.details, error?.hint].filter(Boolean).join(' ');
  if (error?.code === '42501') {
    return `${action} was denied by Supabase row-level security. Check your organization permissions. ${details}`;
  }
  if (error?.code === '42703' || error?.code === 'PGRST204') {
    return `${action} failed because the database schema does not recognize a requested column. ${details}`;
  }
  return `${action} failed. ${details || 'Check the database permissions and try again.'}`;
}

function normalizeStructureValue(value) {
  return String(value || '').trim().toLocaleLowerCase();
}

function parseStructureCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (inQuotes) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        inQuotes = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      inQuotes = true;
    } else if (character === ',') {
      row.push(field.trim());
      field = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field.trim());
      if (row.some((value) => value !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }

  if (inQuotes) throw new Error('The CSV contains an unclosed quoted field.');
  row.push(field.trim());
  if (row.some((value) => value !== '')) rows.push(row);
  if (!rows.length) throw new Error('The CSV file is empty.');

  const headers = rows[0].map((header, index) =>
    (index === 0 ? header.replace(/^\uFEFF/, '') : header).trim().toLowerCase()
  );
  const requiredHeaders = [
    'building_name',
    'building_code',
    'floor_name',
    'room_no',
    'capacity',
  ];
  const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
  if (missingHeaders.length) {
    throw new Error(`Missing CSV column(s): ${missingHeaders.join(', ')}.`);
  }

  return rows.slice(1).map((values, rowIndex) => {
    const record = Object.fromEntries(headers.map((header, index) => [header, values[index] || '']));
    const csvLine = rowIndex + 2;
    if (!record.building_name || !record.building_code || !record.floor_name || !record.room_no) {
      throw new Error(`CSV row ${csvLine} is missing a required name, code, or room number.`);
    }
    const capacity = Number(record.capacity);
    if (record.capacity === '' || !Number.isInteger(capacity) || capacity < 0) {
      throw new Error(`CSV row ${csvLine} must have a whole-number capacity of 0 or greater.`);
    }
    return {
      buildingName: record.building_name.trim(),
      buildingCode: record.building_code.trim().toUpperCase(),
      floorName: record.floor_name.trim(),
      roomNumber: record.room_no.trim(),
      capacity,
    };
  });
}

function nextAvailableRoomNumber(baseNumber, occupiedNumbers) {
  const occupied = new Set([...occupiedNumbers].map(normalizeStructureValue));
  const trailingDigits = String(baseNumber).match(/^(.*?)(\d+)$/);
  if (trailingDigits) {
    const [, prefix, digits] = trailingDigits;
    let candidateIndex = Number(digits) + 1;
    let candidate;
    do {
      candidate = `${prefix}${String(candidateIndex).padStart(digits.length, '0')}`;
      candidateIndex += 1;
    } while (occupied.has(normalizeStructureValue(candidate)));
    return candidate;
  }

  let candidate = `${baseNumber}-Copy`;
  let copyIndex = 2;
  while (occupied.has(normalizeStructureValue(candidate))) {
    candidate = `${baseNumber}-Copy-${copyIndex}`;
    copyIndex += 1;
  }
  return candidate;
}

function nextFloorNumber(floors) {
  return Math.max(-1, ...floors.map((floor) => Number(floor.floor_number) || 0)) + 1;
}

function nextDuplicateFloorNumber(sourceFloor, siblingFloors) {
  const usedNumbers = new Set(siblingFloors.map((floor) => Number(floor.floor_number)));
  const sourceNumber = Number(sourceFloor.floor_number);
  let candidate = Number.isInteger(sourceNumber)
    ? sourceNumber + 1
    : nextFloorNumber(siblingFloors);
  while (usedNumbers.has(candidate)) candidate += 1;
  return candidate;
}

function duplicatedFloorName(sourceName, floorNumber, existingNames) {
  const normalizedExistingNames = new Set(existingNames.map(normalizeStructureValue));
  const cleanName = String(sourceName || '').trim();
  const floorPattern = /^(.*?\bfloor\s*)(\d+)(.*)$/i;
  const floorMatch = cleanName.match(floorPattern);
  let candidate;
  if (/^ground\s+floor$/i.test(cleanName)) {
    candidate = `Floor ${floorNumber}`;
  } else if (floorMatch) {
    candidate = `${floorMatch[1]}${floorNumber}${floorMatch[3]}`;
  } else {
    candidate = `${cleanName} Copy`;
  }

  let suffix = 2;
  const baseName = candidate;
  while (normalizedExistingNames.has(normalizeStructureValue(candidate))) {
    candidate = `${baseName} ${suffix}`;
    suffix += 1;
  }
  return candidate;
}

function duplicateFloorRoomNumber(roomNumber, sourceFloorNumber, targetFloorNumber, occupiedNumbers) {
  const cleanNumber = String(roomNumber);
  if (/^\d+$/.test(cleanNumber)) {
    const sourcePrefix = String(sourceFloorNumber);
    let candidate;
    if (cleanNumber.startsWith(sourcePrefix) && cleanNumber.length > sourcePrefix.length) {
      candidate = `${targetFloorNumber}${cleanNumber.slice(sourcePrefix.length)}`;
    } else {
      candidate = String(Number(cleanNumber) + 100);
      candidate = candidate.padStart(cleanNumber.length, '0');
    }
    if (!occupiedNumbers.has(normalizeStructureValue(candidate))) return candidate;
    return nextAvailableRoomNumber(candidate, occupiedNumbers);
  }
  return nextAvailableRoomNumber(cleanNumber, occupiedNumbers);
}

function CampusStructureManager({ organizationId, campusRevision, onCampusChanged }) {
  const [campus, setCampus] = useState({ buildings: [], floors: [], rooms: [] });
  const [isLoadingCampus, setIsLoadingCampus] = useState(true);
  const [structureError, setStructureError] = useState('');
  const [structureNotice, setStructureNotice] = useState('');
  const [isAddingBuilding, setIsAddingBuilding] = useState(false);
  const [buildingName, setBuildingName] = useState('');
  const [buildingCode, setBuildingCode] = useState('');
  const [floorFormBuildingId, setFloorFormBuildingId] = useState(null);
  const [floorName, setFloorName] = useState('');
  const [floorNumber, setFloorNumber] = useState('');
  const [roomFormFloorId, setRoomFormFloorId] = useState(null);
  const [roomNumber, setRoomNumber] = useState('');
  const [roomType, setRoomType] = useState('');
  const [roomCapacity, setRoomCapacity] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const csvInputRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    const loadCampus = async () => {
      setIsLoadingCampus(true);
      try {
        const data = await fetchOrganizationCampus(organizationId);
        if (isMounted) setCampus(data);
      } catch (error) {
        console.error('Failed to load campus structure:', error);
        if (isMounted) {
          setStructureError(getStructureErrorMessage(error, 'Loading campus structure'));
        }
      } finally {
        if (isMounted) setIsLoadingCampus(false);
      }
    };

    loadCampus();
    return () => {
      isMounted = false;
    };
  }, [campusRevision, organizationId]);

  const runStructureAction = async (action, successMessage, operation) => {
    setIsSaving(true);
    setStructureError('');
    setStructureNotice('');
    try {
      const result = await operation();
      setStructureNotice(typeof result === 'string' ? result : successMessage);
      onCampusChanged();
      return true;
    } catch (error) {
      console.error(`${action} failed:`, error);
      setStructureError(getStructureErrorMessage(error, action));
      onCampusChanged();
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddBuilding = async (event) => {
    event.preventDefault();
    const cleanName = buildingName.trim();
    const cleanCode = buildingCode.trim().toUpperCase();
    if (!cleanName || !cleanCode || !organizationId) {
      setStructureError('Enter a building name and code. Your organization must be available.');
      return;
    }

    const saved = await runStructureAction(
      'Adding building',
      'Building added.',
      async () => {
        const { error } = await supabase.from('buildings').insert({
          organization_id: organizationId,
          name: cleanName,
          code: cleanCode,
        }).select('id').single();
        if (error) throw error;
      }
    );
    if (saved) {
      setBuildingName('');
      setBuildingCode('');
      setIsAddingBuilding(false);
    }
  };

  const handleAddFloor = async (event, building) => {
    event.preventDefault();
    const numericFloor = Number(floorNumber);
    if (
      !floorName.trim() ||
      !floorNumber.trim() ||
      !Number.isInteger(numericFloor) ||
      numericFloor < 0
    ) {
      setStructureError('Enter a floor name and a whole floor number (0 or greater).');
      return;
    }

    const saved = await runStructureAction(
      'Adding floor',
      `Floor added to ${building.name}.`,
      async () => {
        const { error } = await supabase.from('Floors').insert({
          building_id: building.id,
          name: floorName.trim(),
          floor_number: numericFloor,
        }).select('id').single();
        if (error) throw error;
      }
    );
    if (saved) {
      setFloorName('');
      setFloorNumber('');
      setFloorFormBuildingId(null);
    }
  };

  const handleAddRoom = async (event, floor) => {
    event.preventDefault();
    const capacity = Number(roomCapacity);
    if (
      !roomNumber.trim() ||
      !roomCapacity.trim() ||
      !Number.isInteger(capacity) ||
      capacity < 0
    ) {
      setStructureError('Enter a room number and a whole-number capacity (0 or greater).');
      return;
    }

    const roomRecord = {
      floor_id: floor.id,
      room_no: roomNumber.trim(),
      capacity,
    };
    if (roomType.trim()) roomRecord.room_type = roomType.trim();

    const saved = await runStructureAction(
      'Adding room',
      `Room ${roomNumber.trim()} added.`,
      async () => {
        const { error } = await supabase.from('Rooms').insert(roomRecord).select('id').single();
        if (error) throw error;
      }
    );
    if (saved) {
      setRoomNumber('');
      setRoomType('');
      setRoomCapacity('');
      setRoomFormFloorId(null);
    }
  };

  const getManagedFloor = (floorId) => {
    const floor = campus.floors.find((item) => item.id === floorId);
    const building = floor && campus.buildings.find(
      (item) => item.id === floor.building_id
    );
    if (!organizationId || !floor || !building) {
      throw new Error('This floor is not part of the current organization.');
    }
    return { floor, building };
  };

  const handleDuplicateRoom = async (room, floor) => {
    await runStructureAction(
      'Duplicating room',
      `Room ${room.room_no} duplicated.`,
      async () => {
        getManagedFloor(floor.id);
        const { data: sourceRoom, error: roomError } = await supabase
          .from('Rooms')
          .select('*')
          .eq('id', room.id)
          .eq('floor_id', floor.id)
          .maybeSingle();
        if (roomError) throw roomError;
        if (!sourceRoom) throw new Error('The room could not be found in this organization.');

        const occupiedNumbers = campus.rooms
          .filter((item) => item.floor_id === floor.id)
          .map((item) => item.room_no);
        const newRoomNumber = nextAvailableRoomNumber(sourceRoom.room_no, occupiedNumbers);
        const roomRecord = { floor_id: floor.id, room_no: newRoomNumber };
        ['capacity', 'room_type', 'room_name', 'name', 'type'].forEach((column) => {
          if (Object.prototype.hasOwnProperty.call(sourceRoom, column)) {
            roomRecord[column] = sourceRoom[column];
          }
        });

        const { error } = await supabase
          .from('Rooms')
          .insert(roomRecord)
          .select('id')
          .single();
        if (error) throw error;
        return `Room ${newRoomNumber} duplicated.`;
      }
    );
  };

  const handleDuplicateFloor = async (floor) => {
    await runStructureAction(
      'Duplicating floor',
      `${floor.name} duplicated.`,
      async () => {
        const { building } = getManagedFloor(floor.id);
        const siblingFloors = campus.floors.filter(
          (item) => item.building_id === building.id
        );
        const targetFloorNumber = nextDuplicateFloorNumber(floor, siblingFloors);
        const targetFloorName = duplicatedFloorName(
          floor.name,
          targetFloorNumber,
          siblingFloors.map((item) => item.name)
        );
        const { data: sourceRooms, error: roomLoadError } = await supabase
          .from('Rooms')
          .select('*')
          .eq('floor_id', floor.id);
        if (roomLoadError) throw roomLoadError;

        const { data: newFloor, error: floorError } = await supabase
          .from('Floors')
          .insert({
            building_id: building.id,
            name: targetFloorName,
            floor_number: targetFloorNumber,
          })
          .select('id')
          .single();
        if (floorError) throw floorError;

        const occupiedNumbers = new Set();
        const roomCopies = (sourceRooms || []).map((sourceRoom) => {
          const roomNumberCopy = duplicateFloorRoomNumber(
            sourceRoom.room_no,
            floor.floor_number,
            targetFloorNumber,
            occupiedNumbers
          );
          occupiedNumbers.add(normalizeStructureValue(roomNumberCopy));
          const copy = { floor_id: newFloor.id, room_no: roomNumberCopy };
          ['capacity', 'room_type', 'room_name', 'name', 'type'].forEach((column) => {
            if (Object.prototype.hasOwnProperty.call(sourceRoom, column)) {
              copy[column] = sourceRoom[column];
            }
          });
          return copy;
        });

        if (roomCopies.length) {
          const { error } = await supabase.from('Rooms').insert(roomCopies);
          if (error) throw error;
        }
        return `Floor ${targetFloorName} duplicated with ${roomCopies.length} room${roomCopies.length === 1 ? '' : 's'}.`;
      }
    );
  };

  const handleImportCsv = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      if (!organizationId) throw new Error('Your organization is not available.');
      const csvText = await file.text();
      await runStructureAction('Importing CSV', 'Campus CSV imported.', async () => {
        const records = parseStructureCsv(csvText);
        if (!records.length) throw new Error('The CSV has headers but no campus rows to import.');

        const currentCampus = await fetchOrganizationCampus(organizationId);
        const knownBuildings = [...currentCampus.buildings];
        const knownFloors = [...currentCampus.floors];
        const occupiedRoomsByFloor = new Map();
        currentCampus.rooms.forEach((room) => {
          const occupied = occupiedRoomsByFloor.get(room.floor_id) || new Set();
          occupied.add(normalizeStructureValue(room.room_no));
          occupiedRoomsByFloor.set(room.floor_id, occupied);
        });
        const pendingRoomRows = [];
        let addedBuildings = 0;
        let addedFloors = 0;
        let skippedRooms = 0;

        for (const record of records) {
          const buildingNameKey = normalizeStructureValue(record.buildingName);
          const buildingCodeKey = normalizeStructureValue(record.buildingCode);
          const nameMatch = knownBuildings.find(
            (item) => normalizeStructureValue(item.name) === buildingNameKey
          );
          const codeMatch = knownBuildings.find(
            (item) => normalizeStructureValue(item.code) === buildingCodeKey
          );
          if (nameMatch && codeMatch && nameMatch.id !== codeMatch.id) {
            throw new Error(
              `Building name "${record.buildingName}" and code "${record.buildingCode}" match different buildings.`
            );
          }

          let building = nameMatch || codeMatch;
          if (!building) {
            const { data, error } = await supabase
              .from('buildings')
              .insert({
                organization_id: organizationId,
                name: record.buildingName,
                code: record.buildingCode,
              })
              .select('id, name, code')
              .single();
            if (error) throw error;
            building = data;
            knownBuildings.push(building);
            addedBuildings += 1;
          }

          const floorNameKey = normalizeStructureValue(record.floorName);
          let floor = knownFloors.find(
            (item) =>
              item.building_id === building.id &&
              normalizeStructureValue(item.name) === floorNameKey
          );
          if (!floor) {
            const buildingFloors = knownFloors.filter(
              (item) => item.building_id === building.id
            );
            const floorNumberMatch = record.floorName.match(/\d+/);
            const floorNumber = /^ground\s+floor$/i.test(record.floorName)
              ? 0
              : floorNumberMatch
                ? Number(floorNumberMatch[0])
                : nextFloorNumber(buildingFloors);
            const { data, error } = await supabase
              .from('Floors')
              .insert({
                building_id: building.id,
                name: record.floorName,
                floor_number: floorNumber,
              })
              .select('id, building_id, name, floor_number')
              .single();
            if (error) throw error;
            floor = data;
            knownFloors.push(floor);
            addedFloors += 1;
          }

          const occupied = occupiedRoomsByFloor.get(floor.id) || new Set();
          const roomKey = normalizeStructureValue(record.roomNumber);
          if (occupied.has(roomKey)) {
            skippedRooms += 1;
            continue;
          }
          occupied.add(roomKey);
          occupiedRoomsByFloor.set(floor.id, occupied);
          pendingRoomRows.push({
            floor_id: floor.id,
            room_no: record.roomNumber,
            capacity: record.capacity,
          });
        }

        if (pendingRoomRows.length) {
          const { error } = await supabase.from('Rooms').insert(pendingRoomRows);
          if (error) throw error;
        }

        const summary =
          `Added ${addedBuildings} building${addedBuildings === 1 ? '' : 's'}, ` +
          `${addedFloors} floor${addedFloors === 1 ? '' : 's'}, ` +
          `${pendingRoomRows.length} room${pendingRoomRows.length === 1 ? '' : 's'}.`;
        return skippedRooms ? `${summary} Skipped ${skippedRooms} duplicate room${skippedRooms === 1 ? '' : 's'}.` : summary;
      });
    } catch (error) {
      console.error('Campus CSV import failed:', error);
      setStructureError(getStructureErrorMessage(error, 'Importing CSV'));
    } finally {
      event.target.value = '';
    }
  };

  const handleDownloadSampleCsv = () => {
    const csv = [
      'building_name,building_code,floor_name,room_no,capacity',
      'Engineering Block,ENG,Ground Floor,101,40',
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'campus-structure-sample.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteRoom = async (room, floor) => {
    if (!window.confirm(`Delete room ${room.room_no}? This cannot be undone.`)) return;
    await runStructureAction('Deleting room', `Room ${room.room_no} deleted.`, async () => {
      const { data, error } = await supabase
        .from('Rooms')
        .delete()
        .eq('id', room.id)
        .eq('floor_id', floor.id)
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('No room was deleted. Check row-level security permissions.');
    });
  };

  const handleDeleteFloor = async (floor, building) => {
    if (!window.confirm(`Delete ${floor.name} and all of its rooms? This cannot be undone.`)) {
      return;
    }
    await runStructureAction('Deleting floor', `${floor.name} deleted.`, async () => {
      const { data: roomRows, error: roomLoadError } = await supabase
        .from('Rooms')
        .select('id')
        .eq('floor_id', floor.id);
      if (roomLoadError) throw roomLoadError;

      const roomIds = (roomRows || []).map((room) => room.id);
      if (roomIds.length) {
        const { data, error } = await supabase
          .from('Rooms')
          .delete()
          .in('id', roomIds)
          .eq('floor_id', floor.id)
          .select('id');
        if (error) throw error;
        if (data?.length !== roomIds.length) {
          throw new Error('Not all rooms could be deleted. Check row-level security permissions.');
        }
      }

      const { data, error } = await supabase
        .from('Floors')
        .delete()
        .eq('id', floor.id)
        .eq('building_id', building.id)
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('No floor was deleted. Check row-level security permissions.');
    });
  };

  const handleDeleteBuilding = async (building) => {
    const buildingFloors = campus.floors.filter((floor) => floor.building_id === building.id);
    if (
      !window.confirm(
        `Delete ${building.name}, its ${buildingFloors.length} floors, and all rooms? This cannot be undone.`
      )
    ) {
      return;
    }

    await runStructureAction('Deleting building', `${building.name} deleted.`, async () => {
      const floorIds = buildingFloors.map((floor) => floor.id);
      if (floorIds.length) {
        const buildingRoomIds = campus.rooms
          .filter((room) => floorIds.includes(room.floor_id))
          .map((room) => room.id);
        if (buildingRoomIds.length) {
          const { data: deletedRooms, error: roomError } = await supabase
          .from('Rooms')
          .delete()
            .in('id', buildingRoomIds)
            .in('floor_id', floorIds)
            .select('id');
          if (roomError) throw roomError;
          if (deletedRooms?.length !== buildingRoomIds.length) {
            throw new Error('Not all rooms could be deleted. Check row-level security permissions.');
          }
        }

        const { data: deletedFloors, error: floorError } = await supabase
          .from('Floors')
          .delete()
          .in('id', floorIds)
          .eq('building_id', building.id)
          .select('id');
        if (floorError) throw floorError;
        if (deletedFloors?.length !== floorIds.length) {
          throw new Error('Not all floors could be deleted. Check row-level security permissions.');
        }
      }

      const { data, error } = await supabase
        .from('buildings')
        .delete()
        .eq('id', building.id)
        .eq('organization_id', organizationId)
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('No building was deleted. Check row-level security permissions.');
    });
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Campus Structure</h2>
          <p className="text-xs text-slate-500 mt-1">
            Manage organization buildings, floors, rooms, and classroom capacity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportCsv}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            <FileUp className="h-4 w-4" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={handleDownloadSampleCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Download Sample CSV
          </button>
          <button
            type="button"
            onClick={() => setIsAddingBuilding((open) => !open)}
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Building
          </button>
        </div>
      </div>

      {structureNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {structureNotice}
        </div>
      )}
      {structureError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {structureError}
        </div>
      )}

      {isAddingBuilding && (
        <form
          onSubmit={handleAddBuilding}
          className="grid grid-cols-1 sm:grid-cols-[1fr_180px_auto] gap-3 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm"
        >
          <label className="text-xs font-semibold text-slate-700">
            Building name
            <input
              value={buildingName}
              onChange={(event) => setBuildingName(event.target.value)}
              placeholder="Engineering Block"
              required
              className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Code
            <input
              value={buildingCode}
              onChange={(event) => setBuildingCode(event.target.value)}
              placeholder="ENG"
              required
              className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal uppercase outline-none focus:border-blue-500"
            />
          </label>
          <button
            type="submit"
            disabled={isSaving}
            className="self-end rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
          >
            {isSaving ? 'Saving…' : 'Save building'}
          </button>
        </form>
      )}

      {isLoadingCampus ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          <RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin text-blue-600" />
          Loading campus structure…
        </div>
      ) : campus.buildings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No buildings have been added to this organization yet.
        </div>
      ) : (
        <div className="space-y-4">
          {campus.buildings.map((building) => {
            const buildingFloors = campus.floors.filter(
              (floor) => floor.building_id === building.id
            );
            const roomCount = campus.rooms.filter((room) =>
              buildingFloors.some((floor) => floor.id === room.floor_id)
            ).length;

            return (
              <article
                key={building.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
                      <Building2 className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-slate-900">
                        {building.name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Code: {building.code} · {buildingFloors.length} floors · {roomCount} rooms
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setFloorFormBuildingId(building.id);
                        setFloorName('');
                        setFloorNumber('');
                      }}
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-60 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Floor
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBuilding(building)}
                      disabled={isSaving}
                      aria-label={`Delete ${building.name}`}
                      className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {floorFormBuildingId === building.id && (
                  <form
                    onSubmit={(event) => handleAddFloor(event, building)}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_180px_auto] gap-3 rounded-xl bg-slate-50 p-4"
                  >
                    <label className="text-xs font-semibold text-slate-700">
                      Floor name
                      <input
                        value={floorName}
                        onChange={(event) => setFloorName(event.target.value)}
                        placeholder="Ground Floor"
                        required
                        className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
                      />
                    </label>
                    <label className="text-xs font-semibold text-slate-700">
                      Floor number
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={floorNumber}
                        onChange={(event) => setFloorNumber(event.target.value)}
                        placeholder="0"
                        required
                        className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="self-end rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                    >
                      Save floor
                    </button>
                  </form>
                )}

                {buildingFloors.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
                    No floors have been added.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {buildingFloors.map((floor) => {
                      const floorRooms = campus.rooms.filter(
                        (room) => room.floor_id === floor.id
                      );
                      return (
                        <div
                          key={floor.id}
                          className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h4 className="text-xs font-bold text-slate-800">
                                {floor.name}
                              </h4>
                              <p className="text-[11px] text-slate-500">
                                Floor {floor.floor_number} · {floorRooms.length} rooms
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleDuplicateFloor(floor)}
                                disabled={isSaving}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
                              >
                                <Copy className="h-3.5 w-3.5" /> Duplicate Floor
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRoomFormFloorId(floor.id);
                                  setRoomNumber('');
                                  setRoomType('');
                                  setRoomCapacity('');
                                }}
                                disabled={isSaving}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-60 cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" /> Add Room / Classroom
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteFloor(floor, building)}
                                disabled={isSaving}
                                aria-label={`Delete ${floor.name}`}
                                className="rounded-lg border border-red-200 bg-white p-2 text-red-600 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          {roomFormFloorId === floor.id && (
                            <form
                              onSubmit={(event) => handleAddRoom(event, floor)}
                              className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg bg-white p-3"
                            >
                              <label className="text-xs font-semibold text-slate-700">
                                Room number
                                <input
                                  value={roomNumber}
                                  onChange={(event) => setRoomNumber(event.target.value)}
                                  placeholder="101"
                                  required
                                  className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
                                />
                              </label>
                              <label className="text-xs font-semibold text-slate-700">
                                Room name / type (optional)
                                <input
                                  value={roomType}
                                  onChange={(event) => setRoomType(event.target.value)}
                                  placeholder="Lecture Hall"
                                  className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
                                />
                              </label>
                              <label className="text-xs font-semibold text-slate-700">
                                Capacity (seats)
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={roomCapacity}
                                  onChange={(event) => setRoomCapacity(event.target.value)}
                                  placeholder="40"
                                  required
                                  className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
                                />
                              </label>
                              <div className="sm:col-span-3 flex justify-end">
                                <button
                                  type="submit"
                                  disabled={isSaving}
                                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                                >
                                  Save room
                                </button>
                              </div>
                            </form>
                          )}

                          {floorRooms.length === 0 ? (
                            <p className="text-[11px] text-slate-400">No rooms yet.</p>
                          ) : (
                            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                              {floorRooms.map((room) => (
                                <li
                                  key={room.id}
                                  className="flex items-center justify-between gap-3 px-3 py-2.5"
                                >
                                  <span className="text-xs font-medium text-slate-700">
                                    Room {room.room_no}
                                    <span className="ml-2 text-slate-400">
                                      Capacity: {room.capacity ?? 'Not set'}
                                    </span>
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDuplicateRoom(room, floor)}
                                      disabled={isSaving}
                                      aria-label={`Duplicate room ${room.room_no}`}
                                      title="Duplicate room"
                                      className="rounded-md p-1.5 text-blue-700 hover:bg-blue-50 disabled:opacity-60 cursor-pointer"
                                    >
                                      <Copy className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteRoom(room, floor)}
                                      disabled={isSaving}
                                      aria-label={`Delete room ${room.room_no}`}
                                      className="rounded-md p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}