import {
  LayoutDashboard,
  Compass,
  PlusCircle,
  History,
  UserCircle,
  Share2,
  ShieldCheck,
  LogOut,
  LogIn,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'discover', label: 'Discover', icon: Compass },
  { id: 'list-resource', label: 'List Resource', icon: PlusCircle },
  { id: 'activity', label: 'My Activity', icon: History },
  { id: 'profile', label: 'Profile', icon: UserCircle },
];

export function SidebarContent({
  activePage,
  onNavigate,
  user,
  onOpenAuth,
  onLogout,
  onCloseDrawer,
  showCloseButton,
}) {
  return (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <span className="block text-sm font-semibold tracking-tight text-slate-900">
                ShareCircle
              </span>
              <span className="block text-[11px] font-medium text-indigo-600">
                Parul University
              </span>
            </div>
          </div>
          {showCloseButton && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <nav aria-label="Primary" className="px-3 py-4">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                activePage === item.id ||
                (activePage === 'detail' && item.id === 'discover') ||
                (activePage === 'edit-resource' && item.id === 'activity');
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => {
                      onNavigate(item.id);
                      if (onCloseDrawer) onCloseDrawer();
                    }}
                    className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-indigo-600' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <div className="border-t border-slate-200 p-4">
        {user ? (
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-indigo-700">
              <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
              <span className="truncate">{user.name}</span>
            </div>
            <p className="truncate text-[11px] text-slate-600">{user.email}</p>
            <button
              type="button"
              onClick={() => {
                onLogout();
                if (onCloseDrawer) onCloseDrawer();
              }}
              className="inline-flex min-h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              onOpenAuth();
              if (onCloseDrawer) onCloseDrawer();
            }}
            className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            Campus Sign In
          </button>
        )}
      </div>
    </div>
  );
}
