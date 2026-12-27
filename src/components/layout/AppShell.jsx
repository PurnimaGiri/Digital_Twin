import { useState, useEffect, useMemo } from 'react';
import { X, Menu, LogOut } from 'lucide-react';
import EnergyMindDashboard from '../dashboard';
import BuildingView from '../BuildingView';
import AlertsView from '../AlertsView';
import RecommendationsView from '../RecommendationsView';
import AnalyticsView from '../AnalyticsView';
import ReportsView from '../ReportsView';
import UsersView from '../UsersView';
import SettingsView from '../SettingsView';
import AlertToastContainer from '../AlertToastContainer';
import {
  NAV_ITEMS,
  DESIGNATION_TABS,
  normalizeBuildingScope,
} from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { useAlertCount } from '../../hooks/useAlertCount';
import { supabase } from '../../lib/supabase';
import { analyzeOrganizationTelemetry } from '../../lib/telemetryAiEngine';

export default function AppShell() {
  const { currentUser, currentProfile, organizationId, signOut } = useAuth();
  const activeAlertCount = useAlertCount(currentUser?.id, organizationId);

  const [activeNav, setActiveNav] = useState(
    () => sessionStorage.getItem('campustwin_active_nav') || 'Dashboard'
  );
  const [selectedBuilding, setSelectedBuilding] = useState(
    currentProfile?.assigned_building !== 'All'
      ? currentProfile?.assigned_building
      : 'All'
  );
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const userName = currentProfile?.full_name || currentUser?.email || 'User';
  const userDesignation = currentProfile?.designation || 'Read-only User';
  const userPost = currentProfile?.post || userDesignation;
  const assignedBuilding = currentProfile?.assigned_building || 'All';
  const isBuildingLocked = assignedBuilding !== 'All';

  useEffect(() => {
    sessionStorage.setItem('campustwin_active_nav', activeNav);
  }, [activeNav]);

  useEffect(() => {
    if (!organizationId) return undefined;
    let debounceTimer = null;
    const scan = () => {
      analyzeOrganizationTelemetry(organizationId).catch((error) => {
        console.error('Automatic organization AI Scan failed:', error);
      });
    };

    scan();
    const channel = supabase
      .channel(`organization-ai-scan-${organizationId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'telemetry_readings' },
        () => {
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(scan, 800);
        }
      )
      .subscribe();

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      supabase.removeChannel(channel);
    };
  }, [organizationId]);

  const allowedNavItems = useMemo(() => {
    const allowedIds =
      DESIGNATION_TABS[userDesignation] || DESIGNATION_TABS['Read-only User'];
    return NAV_ITEMS.filter((item) => allowedIds.includes(item.id));
  }, [userDesignation]);

  useEffect(() => {
    if (
      allowedNavItems.length > 0 &&
      !allowedNavItems.some((item) => item.id === activeNav)
    ) {
      setActiveNav('Dashboard');
    }
  }, [allowedNavItems, activeNav]);

  const handleBuildingChange = (nextBldg) => {
    if (isBuildingLocked) return;
    setSelectedBuilding(nextBldg);
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 font-sans">
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 w-64 bg-[#0B1727] text-slate-300 flex flex-col justify-between p-4 transform transition-transform duration-300 ease-in-out shrink-0 h-full ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col h-full justify-between">
          <div>
            <div className="flex items-center justify-between px-4 py-3">
              <div>
                <h1 className="text-white font-bold text-lg leading-tight">CampusTwin</h1>
                <p className="text-blue-400 font-semibold text-sm">EnergyMind</p>
              </div>
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="lg:hidden text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <nav className="mt-6 space-y-1">
              {allowedNavItems.map((item) => {
                const IconComponent = item.icon;
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveNav(item.id);
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl font-medium text-sm transition cursor-pointer ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <IconComponent className="w-5 h-5" />
                      <span>{item.label}</span>
                    </div>
                    {item.showAlertBadge && activeAlertCount > 0 && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isActive
                            ? 'bg-white text-blue-600'
                            : 'bg-red-500/20 text-red-400 border border-red-500/30'
                        }`}
                      >
                        {activeAlertCount > 99 ? '99+' : activeAlertCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="pt-4 border-t border-slate-800 space-y-3 px-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-sm shrink-0 uppercase">
                {getInitials(userName)}
              </div>
              <div className="truncate">
                <p className="text-white text-sm font-semibold leading-tight truncate">
                  {userName}
                </p>
                <p className="text-blue-300 text-[11px] font-medium truncate">
                  {userPost}
                </p>
                <p className="text-slate-400 text-[10px] truncate">{userDesignation}</p>
              </div>
            </div>

            <button
              onClick={signOut}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-800/80 hover:bg-red-500/20 text-slate-300 hover:text-red-300 text-xs font-semibold transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <div className="lg:hidden p-4 bg-[#0B1727] text-white flex items-center justify-between">
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="p-2 rounded-lg bg-slate-800 text-slate-200 cursor-pointer"
          >
            <Menu className="w-6 h-6" />
          </button>
          <span className="font-bold text-sm">{activeNav}</span>
        </div>

        {activeNav === 'Building' && (
          <BuildingView
            onNavigateToDashboard={() => setActiveNav('Dashboard')}
            selectedBuilding={selectedBuilding}
            setSelectedBuilding={handleBuildingChange}
            assignedBuilding={assignedBuilding}
            organizationId={organizationId}
          />
        )}
        {activeNav === 'Alerts' && (
          <AlertsView
            userName={userName}
            userDesignation={userDesignation}
            assignedBuilding={assignedBuilding}
            organizationId={organizationId}
            setActiveNav={setActiveNav}
            setSelectedBuilding={handleBuildingChange}
          />
        )}
        {activeNav === 'Recommendations' && (
          <RecommendationsView
            userName={userName}
            userDesignation={userDesignation}
            assignedBuilding={assignedBuilding}
            organizationId={organizationId}
            setActiveNav={setActiveNav}
            setSelectedBuilding={handleBuildingChange}
          />
        )}
        {activeNav === 'Analytics' && (
          <AnalyticsView
            userName={userName}
            assignedBuilding={assignedBuilding}
            organizationId={organizationId}
            setActiveNav={setActiveNav}
          />
        )}
        {activeNav === 'Reports' && (
          <ReportsView
            userName={userName}
            assignedBuilding={assignedBuilding}
            organizationId={organizationId}
            setActiveNav={setActiveNav}
          />
        )}
        {activeNav === 'Users' && (
          <UsersView
            userName={userName}
            userEmail={currentUser?.email || ''}
            currentUserDesignation={userDesignation}
            organizationId={organizationId}
            setActiveNav={setActiveNav}
          />
        )}
        {activeNav === 'Settings' && (
          <SettingsView userName={userName} userProfile={currentProfile} />
        )}
        {activeNav === 'Dashboard' && (
          <EnergyMindDashboard
            userName={userName}
            userRole={userDesignation}
            userPost={userPost}
            userEmail={currentUser?.email || ''}
            organizationId={organizationId}
            onSignOut={signOut}
            activeNav={activeNav}
            setActiveNav={setActiveNav}
            selectedBuilding={selectedBuilding}
            setSelectedBuilding={handleBuildingChange}
            assignedBuilding={assignedBuilding}
          />
        )}

        <AlertToastContainer
          assignedBuilding={assignedBuilding}
          organizationId={organizationId}
          onInspectAlert={(alert) => {
            const code = normalizeBuildingScope(
              alert.building_code || alert.building || ''
            );
            if (!isBuildingLocked && code && code !== 'All') {
              setSelectedBuilding(code);
            }
            setActiveNav('Building');
          }}
        />
      </main>
    </div>
  );
}