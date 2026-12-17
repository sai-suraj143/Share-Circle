import { useEffect, useRef, useState } from 'react';
import { Menu, Plus, LogIn, ShieldCheck } from 'lucide-react';
import { NAV_ITEMS, SidebarContent } from './Sidebar';
import { NotificationBell } from './NotificationBell';

const PAGE_LABELS = {
  ...Object.fromEntries(NAV_ITEMS.map((item) => [item.id, item.label])),
  detail: 'Resource Details',
  'edit-resource': 'Edit Resource',
};

export function AppLayout({
  activePage,
  onNavigate,
  user,
  notifications = [],
  unreadCount = 0,
  notificationsLoading = false,
  notificationsError = '',
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onOpenAuth,
  onLogout,
  children,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef(null);

  useEffect(() => {
    const drawer = drawerRef.current;
    if (!drawer) return;

    if (drawerOpen && !drawer.open) {
      drawer.showModal();
    } else if (!drawerOpen && drawer.open) {
      drawer.close();
    }
  }, [drawerOpen]);

  useEffect(() => {
    const drawer = drawerRef.current;
    if (!drawer) return;

    const handleClose = () => setDrawerOpen(false);
    drawer.addEventListener('close', handleClose);
    return () => drawer.removeEventListener('close', handleClose);
  }, []);

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 lg:grid lg:grid-cols-[16rem_1fr]">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to content
      </a>

      <aside className="hidden border-r border-slate-200 bg-white lg:sticky lg:top-0 lg:block lg:h-dvh">
        <SidebarContent
          activePage={activePage}
          onNavigate={onNavigate}
          user={user}
          onOpenAuth={onOpenAuth}
          onLogout={onLogout}
        />
      </aside>

      <dialog
        ref={drawerRef}
        id="mobile-nav-drawer"
        closedby="any"
        aria-label="Primary navigation"
        className="mobile-drawer shadow-2xl lg:hidden"
      >
        <SidebarContent
          activePage={activePage}
          onNavigate={onNavigate}
          user={user}
          onOpenAuth={onOpenAuth}
          onLogout={onLogout}
          showCloseButton
          onCloseDrawer={() => setDrawerOpen(false)}
        />
      </dialog>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav-drawer"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div>
              <p className="text-xs font-medium text-slate-500">
                {user ? `Campus Circle · ${user.campusZone}` : 'Parul University Resource Circle'}
              </p>
              <p className="text-sm font-semibold text-slate-900">
                {PAGE_LABELS[activePage] || 'ShareCircle'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {user && (
              <NotificationBell
                notifications={notifications}
                unreadCount={unreadCount}
                loading={notificationsLoading}
                error={notificationsError}
                onMarkRead={onMarkNotificationRead}
                onMarkAllRead={onMarkAllNotificationsRead}
              />
            )}

            {user ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className="hidden items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100 sm:inline-flex"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {user.name} · Switch
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Campus Sign In</span>
              </button>
            )}

            {activePage !== 'list-resource' && (
              <button
                type="button"
                onClick={() => (user ? onNavigate('list-resource') : onOpenAuth())}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>List Resource</span>
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
