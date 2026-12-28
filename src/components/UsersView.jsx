import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Users as UsersIcon,
  ShieldCheck,
  BarChart3,
  Eye,
  Plus,
  Bell,
  RefreshCw,
  MailCheck,
  FileSpreadsheet,
  Lock,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import UsersTable from './users/UsersTable';
import UsersModals from './users/UsersModals';

function getInviteClient() {
  return createClient(supabase.supabaseUrl, supabase.supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

const DESIGNATION_PERMISSIONS = {
  'Facility Administrator': {
    badge: 'bg-purple-50 text-purple-700 border-purple-200',
    accessSummary: 'Full CampusTwin access, User Management, Alerts & Reports',
  },
  'Energy Manager': {
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    accessSummary: 'Dashboard, 3D Twin, Analytics, Recommendations & Audit Reports',
  },
  'Operations Staff': {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    accessSummary: 'Dashboard, 3D Twin, Live Alerts (Acknowledge/Resolve) & Tasks',
  },
  'Read-only User': {
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    accessSummary: 'View-only Dashboard & 3D Campus Twin for assigned building',
  },
};

export default function UsersView({
  userName = 'Admin',
  userEmail = '',
  currentUserDesignation = 'Facility Administrator',
  setActiveNav,
  organizationId,
}) {
  const {
    organizationLabel,
    organizationId: authOrganizationId,
  } = useAuth();
  const invitedOrganizationId = authOrganizationId || organizationId;
  const [usersList, setUsersList] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [buildingFilter, setBuildingFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [currentTime24, setCurrentTime24] = useState('');
  const [notice, setNotice] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    post: 'Assistant Professor',
    designation: 'Operations Staff',
    assigned_building: 'All',
    status: 'Active',
  });

  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkPreviewRows, setBulkPreviewRows] = useState([]);
  const [isBulkUploading, setIsBulkUploading] = useState(false);
  const [bulkError, setBulkError] = useState('');

  const isDemoAccount = userEmail.trim().toLowerCase() === 'demo@campustwin.io';
  const canManageUsers = currentUserDesignation === 'Facility Administrator' && !isDemoAccount;

  useEffect(() => {
    if (!invitedOrganizationId) return;

    const loadBuildings = async () => {
      const { data, error } = await supabase
        .from('buildings')
        .select('code, name')
        .eq('organization_id', invitedOrganizationId)
        .order('name');

      if (error) {
        console.error('Error loading organization buildings:', error);
        setErrorMessage(error.message || 'Failed to load organization buildings.');
        return;
      }
      setBuildings(data || []);
    };

    loadBuildings();
  }, [invitedOrganizationId]);

  useEffect(() => {
    const updateClock = () => {
      setCurrentTime24(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 5500);
    return () => clearTimeout(t);
  }, [notice]);

  const loadUsers = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage('');
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setUsersList(data || []);
    } catch (err) {
      console.error('Error loading user profiles:', err);
      setErrorMessage(err.message || 'Failed to load users from Supabase.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();

    const channel = supabase
      .channel('user-profiles-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_profiles' },
        loadUsers
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadUsers]);

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  const formatLastLogin = (ts) => {
    if (!ts) return 'Awaiting first login';
    return new Date(ts).toLocaleString([], {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  };

  const filteredUsers = usersList.filter((user) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      (user.full_name || '').toLowerCase().includes(q) ||
      (user.email || '').toLowerCase().includes(q) ||
      (user.post || '').toLowerCase().includes(q) ||
      (user.designation || '').toLowerCase().includes(q);
    const matchesBuilding =
      buildingFilter === 'All' || user.assigned_building === buildingFilter;
    const matchesStatus =
      statusFilter === 'All' || user.status === statusFilter;
    return matchesSearch && matchesBuilding && matchesStatus;
  });

  const handleOpenAddModal = () => {
    if (isDemoAccount) {
      setErrorMessage('Demo Preview Mode: Adding new users is disabled.');
      return;
    }
    setEditingUser(null);
    setErrorMessage('');
    setFormData({
      full_name: '',
      email: '',
      post: 'Lab Coordinator',
      designation: 'Operations Staff',
      assigned_building: 'All',
      status: 'Pending',
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (user) => {
    if (isDemoAccount) {
      setErrorMessage('Demo Preview Mode: Editing user roles is disabled.');
      return;
    }
    setEditingUser(user);
    setErrorMessage('');
    setFormData({
      full_name: user.full_name || '',
      email: user.email || '',
      post: user.post || 'Faculty Member',
      designation: user.designation || 'Read-only User',
      assigned_building: user.assigned_building || 'All',
      status: user.status || 'Active',
    });
    setIsModalOpen(true);
  };

  const handleResendVerification = async (targetEmail) => {
    if (isDemoAccount) {
      setErrorMessage('Demo Preview Mode: Sending verification emails is disabled.');
      return;
    }
    try {
      setErrorMessage('');
      const inviteClient = getInviteClient();
      const { error } = await inviteClient.auth.signInWithOtp({
        email: targetEmail.trim(),
        options: {
          shouldCreateUser: false,
          emailRedirectTo: `${window.location.origin}/set-password`,
        },
      });
      if (error) throw error;
      setNotice(`Invite link sent! Ask the user to check their email to set their password.`);
    } catch (err) {
      console.error('Resend verification error:', err);
      setErrorMessage(err.message || 'Could not resend OTP email.');
    }
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (isDemoAccount) {
      setErrorMessage('Demo Preview Mode: User modifications are disabled.');
      return;
    }
    try {
      setIsSaving(true);
      setErrorMessage('');

      if (editingUser) {
        const { error } = await supabase.rpc('admin_update_user_profile', {
          p_user_id: editingUser.id,
          p_full_name: formData.full_name.trim(),
          p_post: formData.post.trim(),
          p_designation: formData.designation,
          p_assigned_building: formData.assigned_building,
          p_status: formData.status,
        });

        if (error) throw error;
        setNotice(`Updated post & designation for ${formData.full_name}.`);
      } else {
        if (!invitedOrganizationId) {
          throw new Error('Your organization could not be verified. No invite was sent.');
        }
        const inviteClient = getInviteClient();
        const { error } = await inviteClient.auth.signInWithOtp({
          email: formData.email.trim(),
          options: {
            shouldCreateUser: true,
            emailRedirectTo: `${window.location.origin}/set-password`,
            data: {
              organization_id: invitedOrganizationId,
              full_name: formData.full_name.trim(),
              post: formData.post.trim(),
              designation: formData.designation,
              assigned_building: formData.assigned_building,
            },
          },
        });

        if (error) throw error;

        setNotice('Invite link sent! Ask the user to check their email to set their password.');
      }

      setIsModalOpen(false);
      await loadUsers();
    } catch (err) {
      console.error('Save user error:', err);
      setErrorMessage(err.message || 'Unable to save user.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteUser = async (user) => {
    if (isDemoAccount) {
      setErrorMessage('Demo Preview Mode: Removing users is disabled.');
      return;
    }
    if (!window.confirm(`Remove ${user.full_name} (${user.email}) from CampusTwin?`)) {
      return;
    }
    try {
      const { error } = await supabase.rpc('admin_delete_user', {
        p_user_id: user.id,
      });
      if (error) throw error;
      setNotice(`Removed user ${user.full_name}.`);
      await loadUsers();
    } catch (err) {
      console.error('Delete user error:', err);
      setErrorMessage(err.message || 'Could not remove user.');
    }
  };

  const handleDownloadCsvTemplate = () => {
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
    link.setAttribute('download', 'campustwin_bulk_users_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleBulkCsvSelect = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setBulkError('');
    try {
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        throw new Error('CSV file must include a header row and at least one user row.');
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

      const validDesignations = Object.keys(DESIGNATION_PERMISSIONS);

      const parsed = lines
        .slice(1)
        .map((line) => {
          const cols = line.split(',').map((c) => c.trim());
          const rawDesignation = designationIdx !== -1 ? cols[designationIdx] : '';
          const designation = validDesignations.includes(rawDesignation)
            ? rawDesignation
            : 'Read-only User';
          const rowEmail = (cols[emailIdx] || '').toLowerCase();
          const fullName =
            nameIdx !== -1 && cols[nameIdx]
              ? cols[nameIdx]
              : rowEmail.split('@')[0];
          const post =
            postIdx !== -1 && cols[postIdx] ? cols[postIdx] : designation;
          const rawBldg =
            buildingIdx !== -1 && cols[buildingIdx]
              ? cols[buildingIdx].toUpperCase()
              : 'ALL';
          const assigned_building = buildings.some((building) => building.code === rawBldg)
            ? rawBldg
            : 'All';

          return {
            full_name: fullName,
            email: rowEmail,
            post,
            designation,
            assigned_building,
          };
        })
        .filter((row) => row.email && row.email.includes('@'));

      if (parsed.length === 0) {
        throw new Error('No valid email rows found in the CSV file.');
      }

      setBulkPreviewRows(parsed);
    } catch (err) {
      setBulkError(err.message || 'Could not parse CSV file.');
      setBulkPreviewRows([]);
    } finally {
      event.target.value = '';
    }
  };

  const handleConfirmBulkProvision = async () => {
    if (isDemoAccount) {
      setBulkError('Demo Preview Mode: Bulk user provisioning is disabled.');
      return;
    }
    if (!invitedOrganizationId) {
      setBulkError('Your organization could not be verified. No invites were sent.');
      return;
    }
    if (bulkPreviewRows.length === 0) return;

    setIsBulkUploading(true);
    setBulkError('');

    try {
      const inviteClient = getInviteClient();
      let successCount = 0;
      const failedEmails = [];

      for (const userRow of bulkPreviewRows) {
        const { error } = await inviteClient.auth.signInWithOtp({
          email: userRow.email,
          options: {
            shouldCreateUser: true,
            emailRedirectTo: `${window.location.origin}/set-password`,
            data: {
              organization_id: invitedOrganizationId,
              full_name: userRow.full_name,
              post: userRow.post,
              designation: userRow.designation,
              assigned_building: userRow.assigned_building,
            },
          },
        });

        if (error) {
          failedEmails.push(`${userRow.email} (${error.message})`);
        } else {
          successCount += 1;
        }
      }

      if (failedEmails.length > 0 && successCount === 0) {
        throw new Error(`Failed to provision users: ${failedEmails[0]}`);
      }

      setIsBulkModalOpen(false);
      setBulkPreviewRows([]);
      await loadUsers();

      setNotice(
        failedEmails.length > 0
          ? `Provisioned ${successCount} users (${failedEmails.length} skipped: ${failedEmails[0]}).`
          : `Successfully provisioned ${successCount} users in bulk & sent verification OTPs!`
      );
    } catch (err) {
      setBulkError(err.message || 'Bulk provisioning failed.');
    } finally {
      setIsBulkUploading(false);
    }
  };

  const totalUsers = usersList.length;
  const activeUsers = usersList.filter((u) => u.status === 'Active').length;
  const adminCount = usersList.filter((u) => u.designation === 'Facility Administrator').length;
  const managerCount = usersList.filter((u) => u.designation === 'Energy Manager').length;
  const readOnlyCount = usersList.filter((u) => u.designation === 'Read-only User').length;

  return (
    <div className="flex-1 p-4 sm:p-8 bg-slate-50 text-slate-900 overflow-y-auto h-full space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 sm:gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <span>CampusTwin</span>
          <span>/</span>
          <span className="text-slate-900 font-bold">Users &amp; Role Access</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="text-xs text-slate-600 font-mono font-semibold bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
            Updated {currentTime24 || '00:00:00'}
          </span>

          <button
            onClick={() => setActiveNav && setActiveNav('Alerts')}
            className="p-2 bg-white border border-slate-200 rounded-xl shadow-sm text-slate-600 hover:bg-slate-50 relative cursor-pointer"
          >
            <Bell className="w-4 h-4" />
          </button>

          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-xs border border-blue-200 uppercase">
            {getInitials(userName)}
          </div>
        </div>
      </div>

      {isDemoAccount && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <strong>Demo Preview Mode:</strong> You can inspect user roles and building scopes,
            but adding, editing, or deleting accounts is disabled.
          </span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 sm:gap-3">
        <div>
          <p className="text-[10px] sm:text-xs font-bold tracking-wider text-blue-600 uppercase mb-1">
            {organizationLabel}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            User &amp; Designation Management
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-1">
            Provision staff accounts with email verification and assign role-based campus visibility.
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 self-start sm:self-auto flex-wrap">
          <button
            onClick={loadUsers}
            className="p-2.5 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-slate-600 shadow-sm cursor-pointer"
            title="Refresh users"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-600' : ''}`} />
          </button>

          {canManageUsers && (
            <>
              <button
                onClick={() => {
                  setBulkError('');
                  setBulkPreviewRows([]);
                  setIsBulkModalOpen(true);
                }}
                className="flex items-center gap-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-semibold py-2.5 px-4 rounded-xl text-xs sm:text-sm transition cursor-pointer shadow-sm"
              >
                <FileSpreadsheet className="w-4 h-4 text-blue-600" />
                Bulk CSV Upload
              </button>

              <button
                onClick={handleOpenAddModal}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs sm:text-sm transition cursor-pointer shadow-sm shadow-blue-500/20"
              >
                <Plus className="w-4 h-4" />
                Add &amp; invite user
              </button>
            </>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700 flex items-center justify-between">
          <span className="flex items-center gap-2 font-semibold">
            <MailCheck className="w-4 h-4 shrink-0" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="font-bold text-emerald-800 hover:text-emerald-950 ml-4 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">Total users</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{totalUsers}</p>
            <p className="text-xs text-emerald-600 font-medium mt-0.5">{activeUsers} verified active</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <UsersIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">Facility Administrators</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{adminCount}</p>
            <p className="text-xs text-slate-400 mt-0.5">Full system &amp; user control</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">Energy Managers</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{managerCount}</p>
            <p className="text-xs text-slate-400 mt-0.5">Analytics &amp; audit exports</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">Read-only Users</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{readOnlyCount}</p>
            <p className="text-xs text-slate-400 mt-0.5">Faculty &amp; viewers</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
            <Eye className="w-5 h-5" />
          </div>
        </div>
      </div>

      <UsersTable
        filteredUsers={filteredUsers}
        isLoading={isLoading}
        buildings={buildings}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        buildingFilter={buildingFilter}
        setBuildingFilter={setBuildingFilter}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        designationPermissions={DESIGNATION_PERMISSIONS}
        getInitials={getInitials}
        formatLastLogin={formatLastLogin}
        canManageUsers={canManageUsers}
        handleResendVerification={handleResendVerification}
        handleOpenEditModal={handleOpenEditModal}
        handleDeleteUser={handleDeleteUser}
      />

      <UsersModals
        isModalOpen={isModalOpen}
        canManageUsers={canManageUsers}
        editingUser={editingUser}
        setIsModalOpen={setIsModalOpen}
        handleSaveUser={handleSaveUser}
        formData={formData}
        setFormData={setFormData}
        designationPermissions={DESIGNATION_PERMISSIONS}
        buildings={buildings}
        isSaving={isSaving}
        isBulkModalOpen={isBulkModalOpen}
        setIsBulkModalOpen={setIsBulkModalOpen}
        handleDownloadCsvTemplate={handleDownloadCsvTemplate}
        isBulkUploading={isBulkUploading}
        handleBulkCsvSelect={handleBulkCsvSelect}
        bulkError={bulkError}
        bulkPreviewRows={bulkPreviewRows}
        handleConfirmBulkProvision={handleConfirmBulkProvision}
      />
    </div>
  );
}