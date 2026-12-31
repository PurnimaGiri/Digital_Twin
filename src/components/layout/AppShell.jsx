import { lazy, Suspense, useState, useEffect, useMemo, useCallback } from 'react';
import { Menu, MessageCircle, X } from 'lucide-react';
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

const CampusChatbot = lazy(() => import('../CampusChatbot'));

function mergeRows(previousRows = [], nextRows = []) {
  const previousById = new Map(previousRows.map((row) => [row.id, row]));
  return nextRows.map((row) => {
    const previous = previousById.get(row.id);
    const merged = { ...previous, ...row };
    if (row.latestReading === null && previous?.latestReading) {
      merged.latestReading = previous.latestReading;
    }
    return merged;
  });
}

function mergeCampusData(previous, next) {
  if (!previous) return next;
  return {
    ...previous,
    ...next,
    buildings: mergeRows(previous.buildings, next.buildings),
    floors: mergeRows(previous.floors, next.floors),
    rooms: mergeRows(previous.rooms, next.rooms),
  };
}

export default function AppShell() {
  const {
    currentUser,
    currentProfile,
    organizationId,
    isReadOnly,
    signOut,
  } = useAuth();
  const activeAlertCount = useAlertCount(currentUser?.id, organizationId);

  const [activeNav, setActiveNav] = useState(
    () => sessionStorage.getItem('campustwin_active_nav') || 'Dashboard'
  );
  const [selectedBuilding, setSelectedBuilding] = useState(
    currentProfile?.assigned_building !== 'All'
      ? currentProfile?.assigned_building
      : 'All'
  );
  const [analyticsRoomRequest, setAnalyticsRoomRequest] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [assistantData, setAssistantData] = useState({
    organizationId: null,
    campusData: null,
    alerts: [],
  });
  const [chatbotRequested, setChatbotRequested] = useState(false);
  const [chatbotOpen, setChatbotOpen] = useState(false);

  const userName = currentProfile?.full_name || currentUser?.email || 'User';
  const userDesignation = currentProfile?.designation || 'Read-only User';
  const userPost = currentProfile?.post || userDesignation;
  const assignedBuilding = currentProfile?.assigned_building || 'All';
  const isBuildingLocked = assignedBuilding !== 'All';

  useEffect(() => {
    sessionStorage.setItem('campustwin_active_nav', activeNav);
  }, [activeNav]);

  useEffect(() => {
    if (!organizationId || isReadOnly) return undefined;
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
  }, [isReadOnly, organizationId]);

  const allowedNavItems = useMemo(() => {
    const allowedIds = isReadOnly
      ? ['Dashboard', 'Building', 'Alerts', 'Recommendations', 'Analytics', 'Reports', 'Settings']
      : DESIGNATION_TABS[userDesignation] || DESIGNATION_TABS['Read-only User'];
    return NAV_ITEMS.filter((item) => allowedIds.includes(item.id));
  }, [isReadOnly, userDesignation]);

  useEffect(() => {
    if (
      allowedNavItems.length > 0 &&
      !allowedNavItems.some((item) => item.id === activeNav)
    ) {
      setActiveNav('Dashboard');
    }
  }, [allowedNavItems, activeNav]);

  const handleBuildingChange = useCallback((nextBldg) => {
    if (isBuildingLocked) return;
    setSelectedBuilding(nextBldg);
  }, [isBuildingLocked]);

  const handleAnalyticsRoomOpen = useCallback((buildingCode, roomId) => {
    handleBuildingChange(buildingCode);
    setAnalyticsRoomRequest({ roomId });
    setActiveNav('Building');
  }, [handleBuildingChange]);

  const clearAnalyticsRoomRequest = useCallback(() => {
    setAnalyticsRoomRequest(null);
  }, []);

  const handleAssistantDataChange = useCallback((sourceOrganizationId, update) => {
    if (!sourceOrganizationId) return;
    setAssistantData((previous) => {
      const current =
        previous.organizationId === sourceOrganizationId
          ? previous
          : { organizationId: sourceOrganizationId, campusData: null, alerts: [] };
      return {
        ...current,
        campusData: update.campusData
          ? mergeCampusData(current.campusData, update.campusData)
          : current.campusData,
        alerts: update.alerts ?? current.alerts,
      };
    });
  }, []);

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
        isReadOnly={isReadOnly}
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
            requestedRoomId={analyticsRoomRequest?.roomId}
            onRoomRequestHandled={clearAnalyticsRoomRequest}
            onAssistantDataChange={handleAssistantDataChange}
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
            onAssistantDataChange={handleAssistantDataChange}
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
            onOpenRoom={handleAnalyticsRoomOpen}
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
            activeAlertCount={activeAlertCount}
            organizationId={organizationId}
            activeNav={activeNav}
            setActiveNav={setActiveNav}
            selectedBuilding={selectedBuilding}
            setSelectedBuilding={handleBuildingChange}
            assignedBuilding={assignedBuilding}
            onAssistantDataChange={handleAssistantDataChange}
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
      {chatbotRequested && (
        <Suspense fallback={null}>
          <CampusChatbot
            key={organizationId}
            campusData={
              assistantData.organizationId === organizationId
                ? assistantData.campusData
                : null
            }
            alerts={
              assistantData.organizationId === organizationId
                ? assistantData.alerts
                : []
            }
            isOpen={chatbotOpen}
            onClose={() => setChatbotOpen(false)}
          />
        </Suspense>
      )}
      <button
        type="button"
        onClick={() => {
          if (!chatbotRequested) setChatbotRequested(true);
          setChatbotOpen((open) => !open);
        }}
        aria-label={chatbotOpen ? 'Close CampusTwin Assistant' : 'Open CampusTwin Assistant'}
        aria-expanded={chatbotOpen}
        className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-cyan-700 text-white shadow-lg shadow-cyan-900/20 transition hover:scale-105 hover:bg-cyan-800 focus:outline-none focus:ring-4 focus:ring-cyan-200"
      >
        {chatbotOpen ? (
          <X className="h-6 w-6" aria-hidden="true" />
        ) : (
          <MessageCircle className="h-6 w-6" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}