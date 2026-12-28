import { useState, useEffect, useMemo } from 'react';
import { Menu } from 'lucide-react';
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
import Sidebar from './Sidebar';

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

  return (
    <div className="flex h-screen w-full overflow-x-hidden overflow-y-hidden bg-slate-50 font-sans">
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 lg:hidden"
          aria-hidden="true"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      <Sidebar
        activeAlertCount={activeAlertCount}
        activeNav={activeNav}
        allowedNavItems={allowedNavItems}
        isMobileMenuOpen={isMobileMenuOpen}
        setActiveNav={setActiveNav}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
        signOut={signOut}
        userDesignation={userDesignation}
        userName={userName}
        userPost={userPost}
      />

      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <div className="lg:hidden p-4 bg-[#0B1727] text-white flex items-center justify-between gap-3">
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={isMobileMenuOpen}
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