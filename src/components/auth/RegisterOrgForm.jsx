import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

export default function RegisterOrgForm({
  onError,
  onSuccess,
  onClearMessages,
  onSwitchToLogin,
}) {
  const { validateUserProfile } = useAuth();
  const [orgName, setOrgName] = useState('');
  const [fullName, setFullName] = useState('');
  const [postTitle, setPostTitle] = useState('Facility Administrator');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    onClearMessages();
    setIsLoading(true);

    const cleanOrg = orgName.trim();
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPost = postTitle.trim() || 'Facility Administrator';

    if (!cleanOrg || !cleanName || !cleanEmail || password.length < 6) {
      onError('Please fill all fields. Password must be at least 6 characters.');
      setIsLoading(false);
      return;
    }

    try {
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { full_name: cleanName, post: cleanPost, org_name: cleanOrg },
        },
      });

      if (signUpError) {
        onError(signUpError.message || 'Could not register university account.');
        return;
      }

      if (!signUpData?.session) {
        onSuccess('Account created! Please verify your email, then sign in.');
        onSwitchToLogin();
        return;
      }

      const { error: rpcError } = await supabase.rpc('register_new_organization', {
        p_org_name: cleanOrg,
        p_full_name: cleanName,
        p_email: cleanEmail,
        p_post: cleanPost,
      });

      if (rpcError) {
        onError(rpcError.message || 'Could not create organization profile.');
        return;
      }

      await validateUserProfile(signUpData.user);
    } catch (err) {
      onError(err.message || 'Registration failed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          University / Campus Name
        </label>
        <input
          type="text"
          value={orgName}
          onChange={(e) => setOrgName(e.target.value)}
          placeholder="e.g. Amity University Noida"
          required
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Admin Full Name
        </label>
        <input
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="e.g. Dr. Rahul Verma"
          required
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Role / Post
        </label>
        <input
          type="text"
          value={postTitle}
          onChange={(e) => setPostTitle(e.target.value)}
          placeholder="Facility Administrator"
          required
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Work Email
        </label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="admin@university.edu"
          autoComplete="email"
          required
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Password (min 6 characters)
        </label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          autoComplete="new-password"
          required
          minLength={6}
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
        />
      </div>

      <button
        type="submit"
        disabled={
          isLoading ||
          !orgName.trim() ||
          !fullName.trim() ||
          !email.trim() ||
          password.length < 6
        }
        className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer mt-2"
      >
        {isLoading ? 'Creating Workspace...' : 'Register University'}
        {!isLoading && <ArrowRight className="inline ml-2 h-4 w-4" />}
      </button>
    </form>
  );
}