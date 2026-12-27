import { useEffect, useState } from 'react';
import { ArrowRight, KeyRound, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

function getAuthLinkError() {
  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  const queryParams = new URLSearchParams(window.location.search);
  return hashParams.get('error_description') || queryParams.get('error_description') || '';
}

export default function SetPasswordPage() {
  const { validateUserProfile, completePasswordSetup } = useAuth();
  const initialLinkError = getAuthLinkError();
  const [hasSession, setHasSession] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(!initialLinkError);
  const [isSaving, setIsSaving] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState(initialLinkError);
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    let active = true;
    const checkSession = async () => {
      const { data, error } = await supabase.auth.getSession();
      if (!active) return;
      if (error) {
        setErrorMessage(error.message || 'Could not verify your password setup link.');
      } else {
        setHasSession(Boolean(data.session));
      }
      setIsCheckingSession(false);
    };

    if (!initialLinkError) checkSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active && session) {
        setHasSession(true);
        setIsCheckingSession(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [initialLinkError]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    if (password.length < 8) {
      setErrorMessage('Your password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('The passwords do not match.');
      return;
    }
    if (!hasSession) {
      setErrorMessage('Your password setup link is no longer valid. Request a new link and try again.');
      return;
    }

    setIsSaving(true);
    try {
      const { data, error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      completePasswordSetup();
      setSuccessMessage('Password saved. Taking you to your campus dashboard…');
      if (data.user) await validateUserProfile(data.user);
      window.setTimeout(() => {
        window.location.assign('/');
      }, 1200);
    } catch (error) {
      console.error('Failed to set account password:', error);
      setErrorMessage(error.message || 'Could not save your password. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10 font-sans">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-2xl sm:p-9">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <KeyRound className="h-6 w-6" />
        </div>
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">CampusTwin</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Set your password</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Choose a secure password to finish setting up your account.
        </p>

        {isCheckingSession ? (
          <div className="mt-7 flex items-center gap-3 text-sm text-slate-500">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
            Verifying your secure link…
          </div>
        ) : !hasSession ? (
          <div className="mt-6 space-y-4">
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {errorMessage || 'This password setup link is invalid or has expired. Request a new link.'}
            </p>
            <a
              href="/"
              className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900"
            >
              Return to sign in <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <label className="block text-sm font-semibold text-slate-700" htmlFor="new-password">
              New Password
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-normal outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>
            <label className="block text-sm font-semibold text-slate-700" htmlFor="confirm-password">
              Confirm Password
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-normal outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>

            {errorMessage && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {errorMessage}
              </p>
            )}
            {successMessage && (
              <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                {successMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={isSaving || password.length < 8 || password !== confirmPassword}
              className="w-full rounded-lg bg-slate-900 px-4 py-3 font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? 'Saving password…' : 'Save Password & Continue'}
              {!isSaving && <ArrowRight className="ml-2 inline h-4 w-4" />}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
