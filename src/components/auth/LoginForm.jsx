import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import DemoCredentialsBox from './DemoCredentialsBox';

export default function LoginForm({ onError, onSuccess, onClearMessages }) {
  const { validateUserProfile } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    onClearMessages();
    setIsLoading(true);

    try {
      if (isForgotPassword) {
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim().toLowerCase(),
          { redirectTo: `${window.location.origin}/set-password` }
        );
        if (error) throw error;
        onSuccess('Password reset link sent. Check your email to set a new password.');
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error || !data?.user) {
        onError(error?.message || 'Invalid email or password.');
        return;
      }

      const isValidated = await validateUserProfile(data.user);
      if (isValidated) {
        onSuccess('Sign in successful! Redirecting to dashboard...');
      }
    } catch (err) {
      onError(err.message || 'Could not sign in.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit}>
        <div className="mb-4">
          <label
            htmlFor="login-email"
            className="block text-xs sm:text-sm font-medium text-slate-700 mb-1.5"
          >
            Email Address
          </label>
          <input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@university.edu"
            autoComplete="email"
            required
            className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
          />
        </div>

        {!isForgotPassword && <div className="mb-5">
          <label
            htmlFor="login-password"
            className="block text-xs sm:text-sm font-medium text-slate-700 mb-1.5"
          >
            Password
          </label>
          <input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
            required
            className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
          />
        </div>}

        {!isForgotPassword && (
          <div className="mb-5 -mt-2 text-right">
            <button
              type="button"
              onClick={() => {
                setIsForgotPassword(true);
                onClearMessages();
              }}
              className="text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
            >
              Forgot password?
            </button>
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading || !email.trim() || (!isForgotPassword && !password)}
          className="w-full rounded-lg bg-slate-900 px-4 py-3 font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          {isLoading
            ? (isForgotPassword ? 'Sending reset link…' : 'Signing in...')
            : (isForgotPassword ? 'Send Password Reset Link' : 'Sign In')}
          {!isLoading && <ArrowRight className="inline ml-2 h-4 w-4" />}
        </button>

        {isForgotPassword && (
          <button
            type="button"
            onClick={() => {
              setIsForgotPassword(false);
              onClearMessages();
            }}
            className="mt-3 w-full text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            Back to sign in
          </button>
        )}
      </form>

      {!isForgotPassword && <DemoCredentialsBox
        onAutoFill={() => {
          setEmail('demo@campustwin.io');
          setPassword('DemoCampus@2026');
          onClearMessages();
        }}
      />}
    </>
  );
}