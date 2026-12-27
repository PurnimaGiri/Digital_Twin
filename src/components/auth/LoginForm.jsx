import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import DemoCredentialsBox from './DemoCredentialsBox';

export default function LoginForm({ onError, onSuccess, onClearMessages }) {
  const { validateUserProfile } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    onClearMessages();
    setIsLoading(true);

    try {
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

        <div className="mb-5">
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
        </div>

        <button
          type="submit"
          disabled={isLoading || !email.trim() || !password}
          className="w-full rounded-lg bg-slate-900 px-4 py-3 font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          {isLoading ? 'Signing in...' : 'Sign In'}
          {!isLoading && <ArrowRight className="inline ml-2 h-4 w-4" />}
        </button>
      </form>

      <DemoCredentialsBox
        onAutoFill={() => {
          setEmail('demo@campustwin.io');
          setPassword('DemoCampus@2026');
          onClearMessages();
        }}
      />
    </>
  );
}