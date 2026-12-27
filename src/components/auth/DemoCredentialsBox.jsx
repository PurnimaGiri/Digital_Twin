import React from 'react';

export default function DemoCredentialsBox({ onAutoFill }) {
  return (
    <div className="mt-5 rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600">
      <div className="flex items-center justify-between mb-1.5">
        <span className="font-semibold text-slate-800">Recruiter Demo Credentials</span>
        <button
          type="button"
          onClick={onAutoFill}
          className="text-[11px] font-semibold text-sky-600 hover:text-sky-700 underline cursor-pointer"
        >
          Auto-fill
        </button>
      </div>
      <p className="font-mono text-[11px] text-slate-700">
        Email: <span className="select-all font-semibold">demo@campustwin.io</span>
      </p>
      <p className="font-mono text-[11px] text-slate-700 mt-0.5">
        Password: <span className="select-all font-semibold">DemoCampus@2026</span>
      </p>
    </div>
  );
}