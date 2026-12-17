import { useEffect, useRef, useState } from 'react';
import { Bell, Check, CheckCheck, AlertCircle } from 'lucide-react';

const TYPE_META = {
  UPCOMING_RETURN: {
    label: 'Upcoming',
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  DUE_TODAY: {
    label: 'Due Today',
    classes: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  OVERDUE: {
    label: 'Overdue',
    classes: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  RETURN_INITIATED: {
    label: 'Return Initiated',
    classes: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  RETURN_CONFIRMED: {
    label: 'Completed',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

function formatTimestamp(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleString('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NotificationBell({
  notifications,
  unreadCount,
  loading,
  error,
  onMarkRead,
  onMarkAllRead,
}) {
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  const handleMarkSingle = async (id) => {
    setBusyId(id);
    try {
      await onMarkRead(id);
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAll = async () => {
    setBusyId('ALL');
    try {
      await onMarkAllRead();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="notifications-popover"
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : 'Notifications'
        }
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 inline-flex min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section
          id="notifications-popover"
          aria-label="Notifications"
          className="fixed top-16 right-4 left-4 z-40 rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:top-12 sm:right-0 sm:left-auto sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Notifications</h2>
              <p className="text-xs text-slate-500">
                {unreadCount > 0
                  ? `${unreadCount} unread reminder${unreadCount === 1 ? '' : 's'}`
                  : 'All caught up'}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={busyId === 'ALL'}
                onClick={handleMarkAll}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-60"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Mark all read
              </button>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="m-3 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {loading && notifications.length === 0 ? (
              <p className="p-4 text-center text-xs text-slate-500">
                Loading notifications...
              </p>
            ) : notifications.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                No reminders or return alerts yet.
              </p>
            ) : (
              notifications.map((item) => {
                const meta = TYPE_META[item.type] || TYPE_META.UPCOMING_RETURN;
                return (
                  <article
                    key={item.id}
                    className={`p-4 transition-colors ${
                      item.isRead ? 'bg-white' : 'bg-indigo-50/45'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold ${meta.classes}`}
                      >
                        {meta.label}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatTimestamp(item.createdAt)}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-start gap-2">
                      {!item.isRead && (
                        <span
                          className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-600"
                          aria-label="Unread"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-xs leading-snug ${
                            item.isRead
                              ? 'font-medium text-slate-700'
                              : 'font-semibold text-slate-900'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {item.message}
                        </p>
                      </div>
                    </div>

                    {!item.isRead && (
                      <div className="mt-2.5 flex justify-end">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleMarkSingle(item.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          {busyId === item.id ? 'Marking...' : 'Mark as read'}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </section>
      )}
    </div>
  );
}
