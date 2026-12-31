import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import AuthPage from './components/auth/AuthPage';
import CampusWizard from './components/onboarding/CampusWizard';
import AppShell from './components/layout/AppShell';
import SetPasswordPage from './components/auth/SetPasswordPage';

function AppRouter() {
  const [location, setLocation] = useState(() => ({
    pathname: window.location.pathname,
    hash: window.location.hash,
  }));
  const {
    currentUser,
    currentProfile,
    organizationId,
    isReadOnly,
    needsOnboarding,
    setNeedsOnboarding,
    isCheckingSession,
    passwordSetupRequired,
    signOut,
  } = useAuth();

  useEffect(() => {
    const updateLocation = () => setLocation({
      pathname: window.location.pathname,
      hash: window.location.hash,
    });
    window.addEventListener('popstate', updateLocation);
    window.addEventListener('hashchange', updateLocation);
    return () => {
      window.removeEventListener('popstate', updateLocation);
      window.removeEventListener('hashchange', updateLocation);
    };
  }, []);

  if (isCheckingSession) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#0B1727] text-white p-4 gap-3">
        <div className="w-8 h-8 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium tracking-wide text-slate-300">
          Initializing CampusTwin EnergyMind...
        </p>
      </div>
    );
  }

  const authLinkHash = location.hash.toLowerCase();
  const isPasswordSetupRoute =
    passwordSetupRequired ||
    location.pathname === '/set-password' ||
    authLinkHash.includes('type=invite') ||
    authLinkHash.includes('type=recovery') ||
    authLinkHash.includes('access_token');

  if (isPasswordSetupRoute) {
    return <SetPasswordPage />;
  }

  if (!currentUser || !currentProfile) {
    return <AuthPage />;
  }

  if (needsOnboarding && !isReadOnly) {
    return (
      <CampusWizard
        organizationId={organizationId}
        userName={currentProfile.full_name || currentUser.email || 'Admin'}
        isReadOnly={isReadOnly}
        onComplete={() => setNeedsOnboarding(false)}
        onSignOut={signOut}
      />
    );
  }

  return <AppShell />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}