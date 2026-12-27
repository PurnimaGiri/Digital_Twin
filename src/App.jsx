import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import AuthPage from './components/auth/AuthPage';
import CampusWizard from './components/onboarding/CampusWizard';
import AppShell from './components/layout/AppShell';
import SetPasswordPage from './components/auth/SetPasswordPage';

function AppRouter() {
  const [pathname, setPathname] = useState(window.location.pathname);
  const {
    currentUser,
    currentProfile,
    organizationId,
    needsOnboarding,
    setNeedsOnboarding,
    isCheckingSession,
    signOut,
  } = useAuth();

  useEffect(() => {
    const updatePathname = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', updatePathname);
    return () => window.removeEventListener('popstate', updatePathname);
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

  if (pathname === '/set-password') {
    return <SetPasswordPage />;
  }

  if (!currentUser || !currentProfile) {
    return <AuthPage />;
  }

  if (needsOnboarding) {
    return (
      <CampusWizard
        organizationId={organizationId}
        userName={currentProfile.full_name || currentUser.email || 'Admin'}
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