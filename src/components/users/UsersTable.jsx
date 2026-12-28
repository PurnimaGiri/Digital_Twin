import { Building2, ChevronDown, RefreshCw, Search, Trash2 } from 'lucide-react';

export default function UsersTable({
  filteredUsers,
  isLoading,
  buildings,
  searchTerm,
  setSearchTerm,
  buildingFilter,
  setBuildingFilter,
  statusFilter,
  setStatusFilter,
  designationPermissions,
  getInitials,
  formatLastLogin,
  canManageUsers,
  handleResendVerification,
  handleOpenEditModal,
  handleDeleteUser,
}) {
  return (
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name, email, post, or designation..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white transition"
            />
          </div>

          <div className="relative w-full sm:w-auto">
            <select
              value={buildingFilter}
              onChange={(e) => setBuildingFilter(e.target.value)}
              className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-8 py-2 text-xs font-medium text-slate-700 outline-none cursor-pointer"
            >
              <option value="All">All building scopes</option>
              {buildings.map((building) => (
                <option key={building.code} value={building.code}>
                  {building.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
          </div>

          <div className="relative w-full sm:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-8 py-2 text-xs font-medium text-slate-700 outline-none cursor-pointer"
            >
              <option value="All">All statuses</option>
              <option value="Active">Active (Verified)</option>
              <option value="Pending">Pending Verification</option>
              <option value="Inactive">Inactive</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[780px]">
            <thead className="bg-slate-50/70 border-b border-slate-200 font-bold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-6">USER</th>
                <th className="py-3 px-4">POST &amp; DESIGNATION</th>
                <th className="py-3 px-4">BUILDING SCOPE</th>
                <th className="py-3 px-4">VERIFICATION STATUS</th>
                <th className="py-3 px-4">LAST LOGIN</th>
                <th className="py-3 px-6 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
                    Loading authorized users from Supabase...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No users found matching filter criteria.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const badgeStyle =
                    designationPermissions[user.designation]?.badge ||
                    'bg-slate-100 text-slate-700 border-slate-200';
                  const buildingName =
                    user.assigned_building === 'All'
                      ? 'All Campus Buildings'
                      : buildings.find(
                          (building) => building.code === user.assigned_building
                        )?.name || user.assigned_building;

                  return (
                    <tr key={user.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-xs shrink-0">
                            {getInitials(user.full_name)}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">{user.full_name}</p>
                            <p className="text-[11px] text-slate-400">{user.email}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <p className="font-bold text-slate-800">{user.post || 'Staff'}</p>
                        <span
                          className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeStyle}`}
                        >
                          {user.designation}
                        </span>
                      </td>

                      <td className="py-4 px-4">
                        <span className="inline-flex items-center gap-1.5 text-slate-700 font-semibold">
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                          {buildingName}
                        </span>
                      </td>

                      <td className="py-4 px-4">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-bold ${
                            user.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-600'
                              : user.status === 'Pending'
                              ? 'bg-amber-50 text-amber-600'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {user.status === 'Pending' ? 'Pending Email Verification' : user.status}
                        </span>
                      </td>

                      <td className="py-4 px-4 text-slate-500">
                        {formatLastLogin(user.last_login_at)}
                      </td>

                      <td className="py-4 px-6 text-right">
                        {canManageUsers ? (
                          <div className="flex items-center justify-end gap-3">
                            {user.status === 'Pending' && (
                              <button
                                onClick={() => handleResendVerification(user.email)}
                                className="text-amber-600 hover:text-amber-800 font-semibold cursor-pointer text-xs"
                              >
                                Resend OTP
                              </button>
                            )}
                            <button
                              onClick={() => handleOpenEditModal(user)}
                              className="text-blue-600 hover:text-blue-800 font-semibold cursor-pointer text-xs"
                            >
                              Edit post &amp; role
                            </button>
                            <button
                              onClick={() => handleDeleteUser(user)}
                              className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                              title="Remove user"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">Read-only</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
  );
}
