import { useState, useEffect, useCallback } from 'react';
import {
  Upload,
  CheckCircle2,
  AlertCircle,
  Download,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  BulkAccessPreviewTable,
  BulkProvisionedUsersTable,
} from './users/BulkAccessTables';

export default function BulkAccessUpload() {
  const [usersList, setUsersList] = useState([]);
  const [previewRows, setPreviewRows] = useState([]);
  const [status, setStatus] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isLoadingList, setIsLoadingList] = useState(true);

  const fetchProvisionedUsers = useCallback(async () => {
    setIsLoadingList(true);
    const { data, error } = await supabase
      .from('user_profiles')
      .select('id, full_name, email, post, designation, assigned_building, status')
      .order('email', { ascending: true });

    if (!error && data) {
      setUsersList(data);
    }
    setIsLoadingList(false);
  }, []);

  useEffect(() => {
    fetchProvisionedUsers();
  }, [fetchProvisionedUsers]);

  const downloadTemplate = () => {
    const csvContent = [
      'full_name,email,post,designation,assigned_building',
      'Alex Example,alex@example.com,Head of Department,Energy Manager,All',
      'Taylor Example,taylor@example.com,Lab Coordinator,Operations Staff,All',
      'Jordan Example,jordan@example.com,Faculty Member,Read-only User,All',
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'campustwin_bulk_access_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileSelect = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setStatus(null);
    try {
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        throw new Error('CSV file must have a header row and at least one user row.');
      }

      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      const emailIdx = headers.indexOf('email');
      const nameIdx = headers.indexOf('full_name');
      const postIdx = headers.indexOf('post');
      const designationIdx = headers.indexOf('designation');
      const buildingIdx = headers.indexOf('assigned_building');

      if (emailIdx === -1) {
        throw new Error('Missing required "email" column in CSV header.');
      }

      const parsed = lines
        .slice(1)
        .map((line) => {
          const cols = line.split(',').map((c) => c.trim());
          const designation = cols[designationIdx] || 'Read-only User';
          return {
            full_name: nameIdx !== -1 ? cols[nameIdx] || '' : '',
            email: cols[emailIdx]?.toLowerCase() || '',
            post: postIdx !== -1 ? cols[postIdx] || designation : designation,
            designation,
            assigned_building: buildingIdx !== -1 ? cols[buildingIdx] || 'All' : 'All',
            status: 'Pending',
          };
        })
        .filter((item) => item.email.includes('@'));

      if (parsed.length === 0) {
        throw new Error('No valid email addresses found in CSV.');
      }

      setPreviewRows(parsed);
    } catch (err) {
      setStatus({ type: 'error', message: err.message });
      setPreviewRows([]);
    } finally {
      event.target.value = '';
    }
  };

  const handleConfirmUpload = async () => {
    if (previewRows.length === 0) return;
    setIsUploading(true);
    setStatus(null);

    try {
      const { error } = await supabase
        .from('user_profiles')
        .upsert(previewRows, { onConflict: 'email' });

      if (error) throw error;

      setStatus({
        type: 'success',
        message: `${previewRows.length} users provisioned! They can now sign in via OTP.`,
      });
      setPreviewRows([]);
      await fetchProvisionedUsers();
    } catch (err) {
      setStatus({
        type: 'error',
        message: err.message || 'Failed to upload bulk access list.',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveUser = async (email) => {
    const { error } = await supabase
      .from('user_profiles')
      .delete()
      .eq('email', email);

    if (!error) {
      setUsersList((prev) => prev.filter((u) => u.email !== email));
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Bulk User Access Provisioning (CSV)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload a CSV file with{' '}
              <code className="text-blue-600 font-semibold">
                full_name, email, post, designation, assigned_building
              </code>{' '}
              to grant access in one click.
            </p>
          </div>

          <button
            type="button"
            onClick={downloadTemplate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download CSV Template
          </button>
        </div>

        <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl p-6 bg-slate-50/60 hover:bg-blue-50/30 transition cursor-pointer">
          <Upload className="w-6 h-6 text-blue-600 mb-2" />
          <span className="text-xs font-bold text-slate-800">
            Click to choose CSV file
          </span>
          <span className="text-[11px] text-slate-500 mt-1">
            Preview rows before granting access
          </span>
          <input
            type="file"
            accept=".csv"
            onChange={handleFileSelect}
            className="hidden"
          />
        </label>

        {previewRows.length > 0 && (
          <div className="border border-blue-200 bg-blue-50/40 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-blue-900">
                Ready to provision ({previewRows.length} users)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewRows([])}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={handleConfirmUpload}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition cursor-pointer disabled:opacity-60"
                >
                  {isUploading ? 'Saving...' : 'Confirm & Grant Access'}
                </button>
              </div>
            </div>

            <BulkAccessPreviewTable previewRows={previewRows} />
          </div>
        )}

        {status && (
          <div
            className={`flex items-center gap-2 p-3 rounded-xl text-xs font-semibold ${
              status.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            {status.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{status.message}</span>
          </div>
        )}
      </div>

      <BulkProvisionedUsersTable
        usersList={usersList}
        isLoadingList={isLoadingList}
        fetchProvisionedUsers={fetchProvisionedUsers}
        handleRemoveUser={handleRemoveUser}
      />
    </div>
  );
}