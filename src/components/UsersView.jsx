import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Users as UsersIcon,
  ShieldCheck,
  BarChart3,
  Eye,
  Plus,
  Search,
  ChevronDown,
  Bell,
  X,
  UserPlus,
  Trash2,
  RefreshCw,
  MailCheck,
  Building2,
  Upload,
  Download,
  FileSpreadsheet,
  Lock,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <span>CampusTwin</span>
          <span>/</span>
          <span className="text-slate-900 font-bold">Users &amp; Role Access</span>
        </div>

        <div className="flex items-center gap-3">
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

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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

        <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                    DESIGNATION_PERMISSIONS[user.designation]?.badge ||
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

      {isModalOpen && canManageUsers && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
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
                  {DESIGNATION_PERMISSIONS[formData.designation]?.accessSummary}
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
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl border border-slate-200 space-y-4">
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
                <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs">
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
    </div>
  );
}