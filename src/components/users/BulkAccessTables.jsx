import { RefreshCw, Trash2, Users } from 'lucide-react';

export function BulkAccessPreviewTable({ previewRows }) {
  return (
    <div className="max-h-44 overflow-x-auto overflow-y-auto bg-white rounded-lg border border-slate-200">
      <table className="w-full min-w-[560px] text-left text-xs">
        <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
          <tr>
            <th className="py-2 px-3">Name</th>
            <th className="py-2 px-3">Email</th>
            <th className="py-2 px-3">Designation</th>
            <th className="py-2 px-3">Building</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {previewRows.map((row, index) => (
            <tr key={index}>
              <td className="py-1.5 px-3">{row.full_name || '—'}</td>
              <td className="py-1.5 px-3 font-medium">{row.email}</td>
              <td className="py-1.5 px-3">{row.designation}</td>
              <td className="py-1.5 px-3">{row.assigned_building}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BulkProvisionedUsersTable({
  usersList,
  isLoadingList,
  fetchProvisionedUsers,
  handleRemoveUser,
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-blue-600" />
          <h3 className="text-sm font-bold text-slate-900">
            Provisioned Users ({usersList.length})
          </h3>
        </div>
        <button
          type="button"
          onClick={fetchProvisionedUsers}
          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-slate-600 ${
              isLoadingList ? 'animate-spin' : ''
            }`}
          />
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3">Name</th>
              <th className="py-2.5 px-3">Email</th>
              <th className="py-2.5 px-3">Designation</th>
              <th className="py-2.5 px-3">Building</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {usersList.map((user) => (
              <tr key={user.email} className="hover:bg-slate-50/70">
                <td className="py-2.5 px-3 font-medium text-slate-700">
                  {user.full_name || '—'}
                </td>
                <td className="py-2.5 px-3 font-semibold text-slate-800">
                  {user.email}
                </td>
                <td className="py-2.5 px-3">
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold text-[11px]">
                    {user.designation}
                  </span>
                </td>
                <td className="py-2.5 px-3 font-medium text-slate-600">
                  {user.assigned_building}
                </td>
                <td className="py-2.5 px-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      user.status === 'Active'
                        ? 'bg-emerald-50 text-emerald-700'
                        : user.status === 'Pending'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {user.status}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleRemoveUser(user.email)}
                    className="text-slate-400 hover:text-red-600 transition cursor-pointer"
                    title="Revoke access"
                  >
                    <Trash2 className="w-4 h-4 inline" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
