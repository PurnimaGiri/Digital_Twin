import {
  LayoutDashboard,
  Building2,
  Bell,
  Lightbulb,
  BarChart3,
  FileText,
  Users,
  Settings,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'Dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'Building', label: 'Building', icon: Building2 },
  { id: 'Alerts', label: 'Alerts', icon: Bell, showAlertBadge: true },
  { id: 'Recommendations', label: 'Recommendations', icon: Lightbulb },
  { id: 'Analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'Reports', label: 'Reports', icon: FileText },
  { id: 'Users', label: 'Users', icon: Users },
  { id: 'Settings', label: 'Settings', icon: Settings },
];

export const DESIGNATION_TABS = {
  'Facility Administrator': [
    'Dashboard',
    'Building',
    'Alerts',
    'Recommendations',
    'Analytics',
    'Reports',
    'Users',
    'Settings',
  ],
  'Energy Manager': [
    'Dashboard',
    'Building',
    'Alerts',
    'Recommendations',
    'Analytics',
    'Reports',
    'Settings',
  ],
  'Operations Staff': [
    'Dashboard',
    'Building',
    'Alerts',
    'Recommendations',
    'Settings',
  ],
  'Read-only User': ['Dashboard', 'Building', 'Settings'],
};

export function normalizeBuildingScope(rawScope) {
  if (!rawScope || rawScope === 'All') return 'All';
  const upper = rawScope.trim().toUpperCase();
  if (upper === 'ENG' || upper.includes('ENGINEERING')) return 'ENG';
  if (upper === 'LAW' || upper.includes('LAW')) return 'LAW';
  if (upper === 'SVH' || upper.includes('SVH')) return 'SVH';
  return rawScope;
}