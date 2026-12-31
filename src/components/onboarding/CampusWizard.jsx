import React, { useState } from 'react';
import { Building2, Plus, Trash2, CheckCircle2, ArrowRight, LogOut } from 'lucide-react';
import { supabase } from '../../lib/supabase';

export default function CampusWizard({
  organizationId,
  userName = 'Admin',
  isReadOnly = false,
  onComplete,
  onSignOut,
}) {
  const [buildings, setBuildings] = useState([
    { name: 'Main Academic Block', code: 'MAIN', floors: 3 },
  ]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const addBuilding = () => {
    setBuildings((prev) => [...prev, { name: '', code: '', floors: 2 }]);
  };

  const removeBuilding = (index) => {
    setBuildings((prev) => prev.filter((_, i) => i !== index));
  };

  const updateBuilding = (index, field, value) => {
    setBuildings((prev) =>
      prev.map((b, i) => (i === index ? { ...b, [field]: value } : b))
    );
  };

  const handleFinishSetup = async (e) => {
    e.preventDefault();
    if (isReadOnly) return;
    setError('');

    const validBuildings = buildings.filter((b) => b.name.trim() && b.code.trim());
    if (validBuildings.length === 0) {
      setError('Please add at least one building with a name and short code.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = validBuildings.map((b) => ({
        organization_id: organizationId,
        name: b.name.trim(),
        code: b.code.trim().toUpperCase(),
        floors: Math.max(1, Number(b.floors) || 1),
      }));

      const { error: insertError } = await supabase
        .from('buildings')
        .insert(payload);

      if (insertError) throw insertError;
      onComplete();
    } catch (err) {
      setError(err.message || 'Could not save buildings. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen w-screen bg-slate-50 flex flex-col justify-between p-6 sm:p-10 font-sans">
      <div className="max-w-3xl w-full mx-auto bg-white rounded-2xl shadow-lg border border-slate-200 p-6 sm:p-8 my-auto space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-bold tracking-wider text-blue-600 uppercase mb-1">
              Campus Onboarding Wizard
            </p>
            <h1 className="text-2xl font-bold text-slate-900">Welcome, {userName}</h1>
            <p className="text-sm text-slate-500 mt-1">
              Add your campus buildings to initialize your CampusTwin EnergyMind workspace.
            </p>
          </div>
          <button
            onClick={onSignOut}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-red-600 cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleFinishSetup} className="space-y-4">
          <div className="space-y-3">
            {buildings.map((b, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 items-end"
              >
                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Building Name
                  </label>
                  <input
                    type="text"
                    required
                    value={b.name}
                    onChange={(e) => updateBuilding(idx, 'name', e.target.value)}
                    placeholder="e.g. Main Academic Building"
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs outline-none focus:border-blue-500"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Short Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={8}
                    value={b.code}
                    onChange={(e) =>
                      updateBuilding(idx, 'code', e.target.value.toUpperCase())
                    }
                    placeholder="ENG"
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono uppercase outline-none focus:border-blue-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Floors
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={b.floors}
                    onChange={(e) => updateBuilding(idx, 'floors', e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs outline-none focus:border-blue-500"
                  />
                </div>

                <div className="sm:col-span-2 flex justify-end">
                  {buildings.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeBuilding(idx)}
                      className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                      title="Remove building"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addBuilding}
            className="inline-flex items-center gap-2 text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add another building
          </button>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>You can add rooms and sensors later from the dashboard.</span>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-5 rounded-xl text-xs sm:text-sm transition cursor-pointer disabled:opacity-60"
            >
              <Building2 className="w-4 h-4" />
              {isSaving ? 'Saving Campus...' : 'Launch Workspace'}
              {!isSaving && <ArrowRight className="w-4 h-4" />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}