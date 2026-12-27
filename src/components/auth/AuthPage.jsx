import React, { useState } from 'react';
import { Building2, Leaf, Users, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import LoginForm from './LoginForm';
import RegisterOrgForm from './RegisterOrgForm';

export default function AuthPage() {
  const { authError, setAuthError } = useAuth();
  const [authMode, setAuthMode] = useState('login');
  const [successMsg, setSuccessMsg] = useState('');

  const clearMessages = () => {
    setAuthError('');
    setSuccessMsg('');
  };

  return (
    <div className="h-screen w-screen flex flex-col lg:flex-row font-sans bg-slate-50 text-slate-800 antialiased overflow-hidden">
      {/* Left Hero Panel */}
      <div className="relative w-full lg:w-7/12 h-auto lg:h-full bg-slate-900 text-white flex flex-col justify-between p-6 sm:p-10 lg:p-12 overflow-hidden shrink-0">
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-105 pointer-events-none"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1562774053-701939374585?q=80&w=1920&auto=format&fit=crop')",
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/80 to-slate-900/65" />
          <div className="absolute inset-0 bg-sky-950/30 backdrop-blur-[1px]" />
        </div>

        <div className="relative z-10 my-auto py-6 sm:py-8 max-w-xl">
          <h2 className="text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white mb-3 drop-shadow-md">
            CampusTwin
            <br />
            <span className="text-sky-300">EnergyMind</span>
          </h2>
          <p className="text-slate-200 text-xs sm:text-base leading-relaxed mb-8 max-w-lg">
            Multi-Tenant Digital Twin Platform for Occupancy-Aware Campus Energy and
            Indoor Environmental Monitoring
          </p>

          <div className="space-y-4">
            <FeatureItem
              icon={Building2}
              colorClass="bg-teal-800/80 text-teal-200 ring-teal-400/30"
              title="Real-time occupancy insights"
              desc="Understand how your campus spaces are used"
            />
            <FeatureItem
              icon={Leaf}
              colorClass="bg-emerald-800/80 text-emerald-200 ring-emerald-400/30"
              title="Energy & resource monitoring"
              desc="Promote sustainable and efficient operations"
            />
            <FeatureItem
              icon={Users}
              colorClass="bg-teal-800/80 text-teal-200 ring-teal-400/30"
              title="Smarter and greener campus"
              desc="Data-driven decisions for a better tomorrow"
            />
          </div>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="relative w-full lg:w-5/12 h-full flex flex-col justify-between p-6 sm:p-10 lg:p-12 bg-slate-100/70 overflow-y-auto">
        <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-gradient-to-tl from-sky-200/50 via-sky-100/30 to-transparent pointer-events-none" />

        <div className="my-auto max-w-md w-full mx-auto bg-white rounded-2xl shadow-xl shadow-slate-200/60 p-6 sm:p-8 border border-slate-100 z-10">
          <div className="flex p-1 bg-slate-100 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => { setAuthMode('login'); clearMessages(); }}
              className={`flex-1 py-2 text-xs sm:text-sm font-semibold rounded-lg transition cursor-pointer ${
                authMode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode('register'); clearMessages(); }}
              className={`flex-1 py-2 text-xs sm:text-sm font-semibold rounded-lg transition cursor-pointer ${
                authMode === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Register University
            </button>
          </div>

          <div className="mb-5">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {authMode === 'login' ? 'Welcome Back' : 'Create Campus Workspace'}
            </h2>
            <p className="text-slate-500 text-xs sm:text-sm mt-1">
              {authMode === 'login'
                ? 'Sign in with your university email or demo account'
                : 'Onboard your university onto CampusTwin EnergyMind'}
            </p>
          </div>

          {successMsg && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm rounded-lg flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-700"
            >
              {authError}
            </div>
          )}

          {authMode === 'login' ? (
            <LoginForm
              onError={setAuthError}
              onSuccess={setSuccessMsg}
              onClearMessages={clearMessages}
            />
          ) : (
            <RegisterOrgForm
              onError={setAuthError}
              onSuccess={setSuccessMsg}
              onClearMessages={clearMessages}
              onSwitchToLogin={() => setAuthMode('login')}
            />
          )}
        </div>

        <div className="mt-8 text-right z-10 shrink-0">
          <p className="font-serif italic text-slate-700 text-xs sm:text-base tracking-wide">
            “Sustainable Campuses for Brighter Tomorrows”
          </p>
          <div className="w-16 h-0.5 bg-slate-300 ml-auto mt-1 rounded-full" />
        </div>
      </div>
    </div>
  );
}

function FeatureItem({ icon: Icon, colorClass, title, desc }) {
  return (
    <div className="flex items-start space-x-4">
      <div className={`p-2.5 rounded-full ring-1 shadow-md shrink-0 ${colorClass}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <h3 className="text-sm sm:text-base font-semibold text-white">{title}</h3>
        <p className="text-xs sm:text-sm text-slate-300">{desc}</p>
      </div>
    </div>
  );
}