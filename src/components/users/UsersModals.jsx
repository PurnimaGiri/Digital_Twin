import { Download, FileSpreadsheet, Upload, UserPlus, X } from 'lucide-react';

export default function UsersModals({
  isModalOpen,
  canManageUsers,
  editingUser,
  setIsModalOpen,
  handleSaveUser,
  formData,
  setFormData,
  designationPermissions,
  buildings,
  isSaving,
  isBulkModalOpen,
  setIsBulkModalOpen,
  handleDownloadCsvTemplate,
  isBulkUploading,
  handleBulkCsvSelect,
  bulkError,
  bulkPreviewRows,
  handleConfirmBulkProvision,
}) {
  return (
    <>
      {isModalOpen && canManageUsers && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-[calc(100%-2rem)] max-w-lg max-h-[90vh] overflow-y-auto p-4 sm:p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-blue-600" />
                {editingUser ? 'Edit User Post & Designation' : 'Invite New Campus User'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  placeholder="e.g. Dr. Ananya Roy"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-medium outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  University Email
                </label>
                <input
                  type="email"
                  required
                  disabled={Boolean(editingUser)}
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="name@example.com"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-medium outline-none focus:border-blue-500 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  University Post / Title
                </label>
                <input
                  type="text"
                  required
                  value={formData.post}
                  onChange={(e) => setFormData({ ...formData, post: e.target.value })}
                  placeholder="e.g. Dean of Engineering, Lab In-Charge, Maintenance Head"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-medium outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  System Designation (Controls Dashboard Access)
                </label>
                <select
                  value={formData.designation}
                  onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-medium outline-none"
                >
                  <option value="Facility Administrator">Facility Administrator</option>
                  <option value="Energy Manager">Energy Manager</option>
                  <option value="Operations Staff">Operations Staff</option>
                  <option value="Read-only User">Read-only User</option>
                </select>
                <p className="text-[11px] text-blue-600 mt-1">
                  {designationPermissions[formData.designation]?.accessSummary}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Building Scope
                </label>
                <select
                  value={formData.assigned_building}
                  onChange={(e) =>
                    setFormData({ ...formData, assigned_building: e.target.value })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-medium outline-none"
                >
                  <option value="All">All Campus Buildings</option>
                  {buildings.map((building) => (
                    <option key={building.code} value={building.code}>
                      {building.name}
                    </option>
                  ))}
                </select>
              </div>

              {editingUser && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Account Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-medium outline-none"
                  >
                    <option value="Active">Active</option>
                    <option value="Pending">Pending</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              )}

              <div className="pt-3 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {isSaving
                    ? 'Processing...'
                    : editingUser
                    ? 'Save Post & Role'
                    : 'Send Invite Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isBulkModalOpen && canManageUsers && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-[calc(100%-2rem)] max-w-lg max-h-[90vh] overflow-y-auto p-4 sm:p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-blue-600" />
                  Bulk User Provisioning (CSV)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Upload a CSV to invite multiple staff members with roles and building scopes at once.
                </p>
              </div>
              <button
                onClick={() => setIsBulkModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-xs text-slate-600">
                <span className="font-bold text-slate-800">CSV Columns:</span>{' '}
                <code className="text-blue-600 font-semibold">
                  full_name, email, post, designation, assigned_building
                </code>
              </div>
              <button
                type="button"
                onClick={handleDownloadCsvTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer shrink-0 ml-2"
              >
                <Download className="w-3.5 h-3.5 text-blue-600" />
                Template
              </button>
            </div>

            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl p-6 bg-slate-50/60 hover:bg-blue-50/30 transition cursor-pointer">
              <Upload className="w-6 h-6 text-blue-600 mb-2" />
              <span className="text-xs font-bold text-slate-800">
                Click to select .CSV file
              </span>
              <span className="text-[11px] text-slate-500 mt-1">
                Preview all rows before sending verification OTPs
              </span>
              <input
                type="file"
                accept=".csv"
                disabled={isBulkUploading}
                onChange={handleBulkCsvSelect}
                className="hidden"
              />
            </label>

            {bulkError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {bulkError}
              </div>
            )}

            {bulkPreviewRows.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800">
                  Preview ({bulkPreviewRows.length} users ready to provision):
                </p>
                <div className="max-h-48 overflow-x-auto overflow-y-auto border border-slate-200 rounded-xl">
                  <table className="w-full min-w-[560px] text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">Name</th>
                        <th className="py-2 px-3">Email</th>
                        <th className="py-2 px-3">Designation</th>
                        <th className="py-2 px-3">Building</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bulkPreviewRows.map((row, idx) => (
                        <tr key={idx}>
                          <td className="py-1.5 px-3">{row.full_name}</td>
                          <td className="py-1.5 px-3 font-medium">{row.email}</td>
                          <td className="py-1.5 px-3">{row.designation}</td>
                          <td className="py-1.5 px-3">{row.assigned_building}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setIsBulkModalOpen(false)}
                disabled={isBulkUploading}
                className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isBulkUploading || bulkPreviewRows.length === 0}
                onClick={handleConfirmBulkProvision}
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {isBulkUploading
                  ? 'Provisioning Users...'
                  : `Grant Access (${bulkPreviewRows.length})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
