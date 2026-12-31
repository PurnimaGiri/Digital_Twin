import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { normalizeBuildingScope } from '../config/navigation';
import { invalidateOrganizationCampusCache } from '../lib/organizationData';

const AuthContext = createContext(null);

function isPasswordSetupUrl() {
  const hash = window.location.hash.toLowerCase();
  return (
    window.location.pathname === '/set-password' ||
    hash.includes('type=invite') ||
    hash.includes('type=recovery') ||
    hash.includes('access_token')
  );
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [currentProfile, setCurrentProfile] = useState(null);
  const [organization, setOrganization] = useState(null);
  const [campusRevision, setCampusRevision] = useState(0);
  const [passwordSetupRequired, setPasswordSetupRequired] = useState(isPasswordSetupUrl);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [authError, setAuthError] = useState('');

  const checkOnboardingStatus = useCallback(async (profile, userEmail) => {
    const isDemo = (userEmail || '').trim().toLowerCase() === 'demo@campustwin.io';
    if (isDemo || !profile?.organization_id) {
      setNeedsOnboarding(false);
      return;
    }

    const { count, error } = await supabase
      .from('buildings')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', profile.organization_id);

    setNeedsOnboarding(!error && count === 0);
  }, []);

  const refreshCampus = useCallback(() => {
    invalidateOrganizationCampusCache();
    setCampusRevision((revision) => revision + 1);
  }, []);

  const completePasswordSetup = useCallback(() => {
    setPasswordSetupRequired(false);
  }, []);

  const organizationName = [
    organization?.name,
    organization?.slug,
    organization?.org_name,
    organization?.organization_name,
    currentUser?.user_metadata?.org_name,
  ].find((value) => typeof value === 'string' && value.trim())?.trim() || 'CampusTwin';
  const organizationLocation = [
    organization?.city,
    organization?.location,
  ].find((value) => typeof value === 'string' && value.trim())?.trim();

  const validateUserProfile = useCallback(async (user) => {
    try {
      let { data: profile, error: profileError } = await supabase
        .from('user_profiles')
        .select('id, organization_id, full_name, email, post, designation, assigned_building, status')
        .eq('id', user.id)
        .maybeSingle();

      if (!profile && user.email) {
        const { data: preProvisioned, error: emailError } = await supabase
          .from('user_profiles')
          .select('id, organization_id, full_name, email, post, designation, assigned_building, status')
          .eq('email', user.email.toLowerCase())
          .maybeSingle();

        if (!emailError && preProvisioned) {
          const { data: linkedProfile, error: linkError } = await supabase
            .from('user_profiles')
            .update({
              id: user.id,
              status: preProvisioned.status === 'Inactive' ? 'Inactive' : 'Active',
              last_login_at: new Date().toISOString(),
            })
            .eq('email', user.email.toLowerCase())
            .select('id, organization_id, full_name, email, post, designation, assigned_building, status')
            .single();

          if (!linkError && linkedProfile) {
            profile = linkedProfile;
          }
        }
      }

      if (profileError || !profile) {
        await supabase.auth.signOut();
        setCurrentUser(null);
        setCurrentProfile(null);
        setOrganization(null);
        setCampusRevision(0);
        setNeedsOnboarding(false);
        setAuthError('No authorized profile found for this account.');
        return false;
      }

      if (profile.status === 'Inactive') {
        await supabase.auth.signOut();
        setCurrentUser(null);
        setCurrentProfile(null);
        setOrganization(null);
        setCampusRevision(0);
        setNeedsOnboarding(false);
        setAuthError('Your CampusTwin account has been deactivated. Contact the Facility Administrator.');
        return false;
      }

      if (profile.status === 'Pending') {
        await supabase
          .from('user_profiles')
          .update({ status: 'Active', last_login_at: new Date().toISOString() })
          .eq('id', user.id);
        profile.status = 'Active';
      }

      profile.assigned_building = normalizeBuildingScope(profile.assigned_building);

      const organizationRequest = profile.organization_id
        ? supabase
            .from('organizations')
            .select('id, name, slug')
            .eq('id', profile.organization_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null });
      const [organizationResult] = await Promise.all([
        organizationRequest,
        checkOnboardingStatus(profile, user.email),
      ]);
      const userOrganization = organizationResult.data;

      if (organizationResult.error) {
        console.error('Failed to load organization details:', organizationResult.error);
      }

      setCurrentUser(user);
      setCurrentProfile(profile);
      setOrganization(userOrganization);
      setAuthError('');
      return true;
    } catch (err) {
      await supabase.auth.signOut();
      setCurrentUser(null);
      setCurrentProfile(null);
      setOrganization(null);
      setCampusRevision(0);
      setNeedsOnboarding(false);
      setAuthError(err.message || 'Authorization failed.');
      return false;
    }
  }, [checkOnboardingStatus]);

  useEffect(() => {
    let isMounted = true;

    const init = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user && isMounted) {
          await validateUserProfile(session.user);
        }
      } catch (err) {
        console.error('Session check failed:', err);
      } finally {
        if (isMounted) setIsCheckingSession(false);
      }
    };

    init();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_OUT') {
          setCurrentUser(null);
          setCurrentProfile(null);
          setOrganization(null);
          setCampusRevision(0);
          setPasswordSetupRequired(false);
          setNeedsOnboarding(false);
          sessionStorage.removeItem('campustwin_active_nav');
        } else if (session?.user && event === 'SIGNED_IN') {
          if (isPasswordSetupUrl()) setPasswordSetupRequired(true);
          await validateUserProfile(session.user);
        } else if (session?.user && event === 'PASSWORD_RECOVERY') {
          setPasswordSetupRequired(true);
          window.history.replaceState({}, '', '/set-password');
          window.dispatchEvent(new PopStateEvent('popstate'));
          setTimeout(() => {
            validateUserProfile(session.user);
          }, 0);
        }
      }
    );

    return () => {
      isMounted = false;
      subscription?.unsubscribe();
    };
  }, [validateUserProfile]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
    setCurrentProfile(null);
    setOrganization(null);
    setCampusRevision(0);
    setPasswordSetupRequired(false);
    setNeedsOnboarding(false);
    setAuthError('');
    sessionStorage.removeItem('campustwin_active_nav');
  }, []);

  const value = {
    currentUser,
    currentProfile,
    organization,
    campusRevision,
    refreshCampus,
    passwordSetupRequired,
    completePasswordSetup,
    organizationLabel: [organizationName, organizationLocation]
      .filter(Boolean)
      .join(' • '),
    organizationId: currentProfile?.organization_id || null,
    needsOnboarding,
    setNeedsOnboarding,
    isCheckingSession,
    authError,
    setAuthError,
    validateUserProfile,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside an AuthProvider');
  return ctx;
}