import { Building2, Briefcase, Mail, ShieldCheck, User } from 'lucide-react';

export default function AccountIdentityCard({
  fullName,
  setFullName,
  userProfile,
  designation,
  assignedBuilding,
  buildings,
  isReadOnly = false,
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5">
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
        <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
          <User className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">Account Identity &amp; Role Scope</h2>
          <p className="text-xs text-slate-400">Your university credentials and building permissions</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Display Name</label>
          <input
            type="text"
            value={fullName}
            disabled={isReadOnly}
            onChange={(e) => setFullName(e.target.value)}
            required
            className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">University Email</label>
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-500 font-medium">
            <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{userProfile?.email || 'Not available'}</span>
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">System Designation</label>
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-700 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>{designation}</span>
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Academic / Administrative Post</label>
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-700 font-semibold">
            <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{userProfile?.post || designation}</span>
          </div>
        </div>
      </div>

      <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
          <div>
            <p className="text-xs font-bold text-slate-800">Assigned Monitoring Scope</p>
            <p className="text-[11px] text-slate-500">
              {assignedBuilding === 'All'
                ? 'All campus buildings'
                : buildings.find((building) => building.code === assignedBuilding)?.name || assignedBuilding}
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 uppercase">
          {userProfile?.status || 'Active'}
        </span>
      </div>
    </div>
  );
}
