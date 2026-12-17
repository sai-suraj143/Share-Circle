import { useCallback, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from './api/client';
import { AppLayout } from './components/AppLayout';
import { AuthDialog } from './components/AuthDialog';
import { DashboardPage } from './pages/DashboardPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { ResourceDetailPage } from './pages/ResourceDetailPage';
import { ListResourcePage } from './pages/ListResourcePage';
import { MyActivityPage } from './pages/MyActivityPage';
import { ProfilePage } from './pages/ProfilePage';

const EMPTY_ACTIVITY = { myBorrowings: [], incomingRequests: [] };

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [authOpen, setAuthOpen] = useState(false);

  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);

  const [resources, setResources] = useState([]);
  const [meta, setMeta] = useState({ totalCount: 0, availableCount: 0 });
  const [activity, setActivity] = useState(EMPTY_ACTIVITY);
  const [loading, setLoading] = useState(true);

  const [selectedResource, setSelectedResource] = useState(null);
  const [editingResource, setEditingResource] = useState(null);
  const [appError, setAppError] = useState('');

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');

  const refreshNotifications = useCallback(async (activeUser) => {
    if (!activeUser) {
      setNotifications([]);
      setUnreadCount(0);
      setNotificationsError('');
      return;
    }
    setNotificationsLoading(true);
    setNotificationsError('');
    try {
      const notifRes = await api.getNotifications();
      setNotifications(notifRes.notifications || []);
      setUnreadCount(notifRes.unreadCount ?? 0);
    } catch (err) {
      setNotificationsError(err.message || 'Could not load notifications.');
    } finally {
      setNotificationsLoading(false);
    }
  }, []);

  const refreshData = useCallback(async (activeUser) => {
    setLoading(true);
    setAppError('');
    try {
      const resourceRes = await api.getResources({ status: 'all' });
      setResources(resourceRes.resources || []);
      setMeta(resourceRes.meta || { totalCount: 0, availableCount: 0 });

      if (activeUser) {
        const [meRes, actRes] = await Promise.all([
          api.getMe(),
          api.getMyActivity(),
        ]);
        setUser(meRes.user);
        setStats(meRes.stats);
        setActivity({
          myBorrowings: actRes.myBorrowings || [],
          incomingRequests: actRes.incomingRequests || [],
        });
        await refreshNotifications(meRes.user);
      } else {
        setActivity(EMPTY_ACTIVITY);
        setStats(null);
        await refreshNotifications(null);
      }
    } catch (err) {
      setAppError(err.message || 'Unable to reach ShareCircle API server.');
    } finally {
      setLoading(false);
    }
  }, [refreshNotifications]);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      refreshData(null);
      return;
    }

    api
      .getMe()
      .then((res) => {
        setUser(res.user);
        setStats(res.stats);
        return refreshData(res.user);
      })
      .catch(() => {
        setStoredToken(null);
        setUser(null);
        refreshData(null);
      });
  }, [refreshData]);

  const handleNavigate = (pageId) => {
    if (pageId !== 'edit-resource') {
      setEditingResource(null);
    }
    setActivePage(pageId);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleAuthenticated = async ({ token, user: authedUser }) => {
    setStoredToken(token);
    setUser(authedUser);
    await refreshData(authedUser);
  };

  const handleLogout = async () => {
    setStoredToken(null);
    setUser(null);
    setEditingResource(null);
    await refreshData(null);
    if (activePage === 'list-resource' || activePage === 'edit-resource') {
      setActivePage('dashboard');
    }
  };

  const handleSelectResource = async (resource) => {
    setSelectedResource(resource);
    setActivePage('detail');
    window.scrollTo({ top: 0, behavior: 'auto' });
    try {
      const fresh = await api.getResourceById(resource.id);
      setSelectedResource(fresh.resource);
    } catch {
      // Fallback to already-loaded resource data
    }
  };

  const handleSavedResource = async (saved) => {
    setEditingResource(null);
    setSelectedResource(saved);
    await refreshData(user);
    setActivePage('detail');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleDeletedResource = async () => {
    setSelectedResource(null);
    await refreshData(user);
    setActivePage('discover');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleMarkNotificationRead = async (id) => {
    setNotificationsError('');
    try {
      const res = await api.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? res.notification : n)),
      );
      setUnreadCount(res.unreadCount ?? 0);
    } catch (err) {
      setNotificationsError(err.message || 'Could not mark notification as read.');
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    setNotificationsError('');
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true, readAt: n.readAt || new Date().toISOString() })),
      );
      setUnreadCount(0);
    } catch (err) {
      setNotificationsError(err.message || 'Could not mark notifications as read.');
    }
  };

  return (
    <>
      <AppLayout
        activePage={activePage}
        onNavigate={handleNavigate}
        user={user}
        notifications={notifications}
        unreadCount={unreadCount}
        notificationsLoading={notificationsLoading}
        notificationsError={notificationsError}
        onMarkNotificationRead={handleMarkNotificationRead}
        onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
      >
        {appError && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          >
            <span>{appError}</span>
            <button
              type="button"
              onClick={() => refreshData(user)}
              className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              Retry
            </button>
          </div>
        )}

        {activePage === 'dashboard' && (
          <DashboardPage
            user={user}
            resources={resources}
            meta={meta}
            activity={activity}
            loading={loading}
            onNavigate={handleNavigate}
            onSelectResource={handleSelectResource}
            onRefresh={() => refreshData(user)}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {activePage === 'discover' && (
          <DiscoverPage
            currentUserId={user?.id}
            onSelectResource={handleSelectResource}
          />
        )}

        {activePage === 'detail' && (
          <ResourceDetailPage
            resource={selectedResource}
            currentUser={user}
            onBack={() => handleNavigate('discover')}
            onEdit={(res) => {
              setEditingResource(res);
              setActivePage('edit-resource');
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            onDeleted={handleDeletedResource}
            onRequestCreated={async () => {
              await refreshData(user);
              if (selectedResource) {
                const fresh = await api.getResourceById(selectedResource.id);
                setSelectedResource(fresh.resource);
              }
            }}
            onViewActivity={() => handleNavigate('activity')}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {(activePage === 'list-resource' || activePage === 'edit-resource') && (
          <ListResourcePage
            user={user}
            editingResource={activePage === 'edit-resource' ? editingResource : null}
            onSaved={handleSavedResource}
            onCancel={() =>
              handleNavigate(activePage === 'edit-resource' ? 'detail' : 'dashboard')
            }
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {activePage === 'activity' && (
          <MyActivityPage
            user={user}
            resources={resources}
            activity={activity}
            onSelectResource={handleSelectResource}
            onRefresh={() => refreshData(user)}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {activePage === 'profile' && (
          <ProfilePage
            user={user}
            stats={stats}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}
      </AppLayout>

      <AuthDialog
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </>
  );
}
