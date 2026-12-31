import { LogOut, X } from 'lucide-react';

function getInitials(name) {
  if (!name) return 'U';
  const parts = name.trim().split(' ');
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export default function Sidebar({
  activeAlertCount,
  activeNav,
  allowedNavItems,
  isMobileMenuOpen,
  setActiveNav,
  setIsMobileMenuOpen,
  signOut,
  isReadOnly = false,
  userDesignation,
  userName,
  userPost,
}) {
  return (
    <aside
      className={`fixed lg:static top-0 bottom-0 left-0 z-50 w-64 bg-[#0B1727] text-slate-300 flex flex-col justify-between p-4 transform transition-transform duration-300 ease-in-out shrink-0 h-full ${
        isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}
    >
      <div className="flex flex-col h-full justify-between">
        <div>
          <div className="flex items-center justify-between px-4 py-3">
            <div>
              <h1 className="text-white font-bold text-lg leading-tight">CampusTwin</h1>
              <p className="text-blue-400 font-semibold text-sm">EnergyMind</p>
              {isReadOnly && (
                <span className="mt-1 inline-flex rounded-full border border-amber-400/20 bg-amber-400/10 px-2 py-0.5 text-[9px] font-semibold tracking-wide text-amber-200">
                  Read-only Demo
                </span>
              )}
            </div>
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <nav className="mt-6 space-y-1">
            {allowedNavItems.map((item) => {
              const IconComponent = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveNav(item.id);
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-xl font-medium text-sm transition cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <IconComponent className="w-5 h-5" />
                    <span>{item.label}</span>
                  </div>
                  {item.showAlertBadge && activeAlertCount > 0 && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-white text-blue-600'
                          : 'bg-red-500/20 text-red-400 border border-red-500/30'
                      }`}
                    >
                      {activeAlertCount > 99 ? '99+' : activeAlertCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-800 space-y-3 px-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-sm shrink-0 uppercase">
              {getInitials(userName)}
            </div>
            <div className="truncate">
              <p className="text-white text-sm font-semibold leading-tight truncate">
                {userName}
              </p>
              <p className="text-blue-300 text-[11px] font-medium truncate">{userPost}</p>
              <p className="text-slate-400 text-[10px] truncate">{userDesignation}</p>
            </div>
          </div>

          <button
            onClick={signOut}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-800/80 hover:bg-red-500/20 text-slate-300 hover:text-red-300 text-xs font-semibold transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </aside>
  );
}
