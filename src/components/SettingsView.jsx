import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import AccountIdentityCard from './settings/AccountIdentityCard';
import AlertSubscriptionsCard from './settings/AlertSubscriptionsCard';
import CampusStructureManager from './settings/CampusStructureManager';
import CampusThresholdsCard from './settings/CampusThresholdsCard';
import TelemetryPreferencesCard from './settings/TelemetryPreferencesCard';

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
  'Facility Administrator': ['Dashboard','Building','Alerts','Recommendations','Analytics','Reports','Users','Settings'],
  'Energy Manager': ['Dashboard','Building','Alerts','Recommendations','Analytics','Reports','Settings'],
  'Operations Staff': ['Dashboard','Building','Alerts','Recommendations','Settings'],
  'Read-only User': ['Dashboard','Building','Settings'],
};

export default function SettingsView({ userName = 'User', userProfile = null }) {
  const {
    organizationLabel,
    organizationId,
    campusRevision,
    refreshCampus,
    isReadOnly,
  } = useAuth();
  const designation = userProfile?.designation || 'Read-only User';
  const canManageCampus =
    !isReadOnly &&
    (designation === 'Facility Administrator' ||
      designation.toLowerCase() === 'admin' ||
      String(userProfile?.role || '').toLowerCase() === 'admin');
  const assignedBuilding = userProfile?.assigned_building || 'All';
  const canEditSystemThresholds =
    !isReadOnly &&
    (designation === 'Facility Administrator' || designation === 'Energy Manager');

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
          .select('co2_warning_ppm, co2_critical_ppm, idle_power_threshold_kw, temp_min_c, temp_max_c')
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
    setTimeout(() => setToastMessage(''), 3500);
  };

  const handleSaveUserSettings = async (e) => {
    e.preventDefault();
    if (isReadOnly || !userProfile?.id) return;
    setIsSavingProfile(true);
    setErrorMessage('');
    try {
      const trimmedName = fullName.trim() || userName;
      const { error } = await supabase
        .from('user_profiles')
        .update({ full_name: trimmedName, preferences })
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
    setPreferences((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="flex-1 p-4 sm:p-8 bg-slate-50 text-slate-900 overflow-y-auto h-full space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 sm:gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <span>CampusTwin</span><span>/</span><span className="text-slate-900 font-bold">Settings</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="text-xs text-slate-600 font-mono font-semibold bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
            Updated {currentTime24 || '00:00:00'}
          </span>
          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-xs border border-blue-200 uppercase">
            {getInitials(fullName)}
          </div>
        </div>
      </div>

      <div>
        <p className="text-[10px] sm:text-xs font-bold tracking-wider text-blue-600 uppercase mb-1">{organizationLabel}</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Account &amp; System Preferences</h1>
        <p className="text-slate-500 text-xs sm:text-sm mt-1">Manage your profile identity, alert notifications, telemetry display options, and campus operating thresholds.</p>
      </div>

      {toastMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 flex items-center gap-2 font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /><span>{toastMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 flex items-center gap-2 font-semibold">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" /><span>{errorMessage}</span>
        </div>
      )}

      {canManageCampus && (
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <button type="button" onClick={() => setActiveSection('preferences')} className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${activeSection === 'preferences' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>Preferences</button>
          <button type="button" onClick={() => setActiveSection('campus')} className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${activeSection === 'campus' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>Campus Structure</button>
        </div>
      )}

      {canManageCampus && activeSection === 'campus' ? (
        <CampusStructureManager organizationId={organizationId} campusRevision={campusRevision} onCampusChanged={refreshCampus} />
      ) : isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 flex flex-col items-center justify-center gap-3">
          <RefreshCw className="w-6 h-6 text-blue-600 animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Loading settings from Supabase...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSaveUserSettings} className="lg:col-span-7 space-y-6">
            <AccountIdentityCard fullName={fullName} setFullName={setFullName} userProfile={userProfile} designation={designation} assignedBuilding={assignedBuilding} buildings={buildings} isReadOnly={isReadOnly} />
            <TelemetryPreferencesCard preferences={preferences} setPreferences={setPreferences} allowedLandingViews={allowedLandingViews} isReadOnly={isReadOnly} />
            <AlertSubscriptionsCard assignedBuilding={assignedBuilding} preferences={preferences} togglePreference={togglePreference} isSavingProfile={isSavingProfile} isReadOnly={isReadOnly} />
          </form>
          <form onSubmit={handleSaveThresholds} className="lg:col-span-5 space-y-6">
            <CampusThresholdsCard thresholds={thresholds} setThresholds={setThresholds} canEditSystemThresholds={canEditSystemThresholds} isSavingThresholds={isSavingThresholds} />
          </form>
        </div>
      )}
    </div>
  );
}
