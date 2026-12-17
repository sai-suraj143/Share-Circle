import { useState } from 'react';
import {
  PackageCheck,
  HandHelping,
  Clock3,
  Plus,
  ArrowRight,
  Compass,
  Calendar,
  BellRing,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../api/client';
import { StatCard } from '../components/StatCard';
import { ResourceCard } from '../components/ResourceCard';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatUtcDate, getDueReminderMeta } from '../utils/borrowHelpers';

export function DashboardPage({
  user,
  resources,
  meta,
  activity,
  loading,
  onNavigate,
  onSelectResource,
  onRefresh,
  onOpenAuth,
}) {
  const [confirmAction, setConfirmAction] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  const availableCount =
    meta?.availableCount ?? resources.filter((item) => item.status === 'available').length;
  const totalCount = meta?.totalCount ?? resources.length;

  const activeBorrowings = activity.myBorrowings.filter((req) =>
    ['ACTIVE', 'OVERDUE', 'RETURN_REQUESTED'].includes(req.status),
  );

  const awaitingReturnConfirmation = activity.incomingRequests.filter(
    (req) => req.status === 'RETURN_REQUESTED',
  );

  const pendingRequestsCount =
    activity.myBorrowings.filter((req) => req.status === 'PENDING').length +
    activity.incomingRequests.filter((req) => req.status === 'PENDING').length;

  const recentResources = resources.slice(0, 4);
  const pendingHighlights = [
    ...activity.incomingRequests
      .filter((r) => r.status === 'PENDING')
      .map((r) => ({ ...r, direction: `Incoming from ${r.borrower?.name || 'Student'}` })),
    ...activity.myBorrowings
      .filter((r) => r.status === 'PENDING')
      .map((r) => ({ ...r, direction: `Sent to ${r.owner?.name || 'Owner'}` })),
  ];

  const firstName = user ? user.name.split(' ')[0] : 'Student';

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    setActionBusy(true);
    setActionError('');
    setActionNotice('');
    try {
      await api.updateRequestStatus(confirmAction.requestId, confirmAction.action);
      if (onRefresh) await onRefresh();
      setActionNotice(confirmAction.successMessage);
      setConfirmAction(null);
    } catch (err) {
      setActionError(err.message || 'Could not update return status.');
      setConfirmAction(null);
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Campus Overview
          </p>
          <h1
            id="main-content"
            tabIndex={-1}
            className="mt-1 text-2xl font-semibold tracking-tight text-slate-900"
          >
            {user ? `Welcome back, ${firstName}` : 'ShareCircle Campus Marketplace'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Discover and share academic gear, textbooks, and electronics across Parul University.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Compass className="h-4 w-4 text-slate-500" aria-hidden="true" />
            Browse Catalog
          </button>
          <button
            type="button"
            onClick={() => (user ? onNavigate('list-resource') : onOpenAuth())}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            List a Resource
          </button>
        </div>
      </section>

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm font-medium text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {actionNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionNotice}</span>
        </div>
      )}

      <section aria-labelledby="metrics-heading">
        <h2 id="metrics-heading" className="sr-only">
          Key campus sharing metrics
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Total Available Resources"
            value={loading ? '—' : availableCount}
            caption={`${totalCount} total listings in MongoDB`}
            icon={PackageCheck}
            tone="indigo"
          />
          <StatCard
            label="My Active Borrowings"
            value={user ? activeBorrowings.length : '—'}
            caption={user ? 'Items currently checked out to you' : 'Sign in to view your borrows'}
            icon={HandHelping}
            tone="blue"
          />
          <StatCard
            label="Pending Requests"
            value={user ? pendingRequestsCount : '—'}
            caption={user ? 'Awaiting approval or confirmation' : 'Sign in to manage requests'}
            icon={Clock3}
            tone="amber"
          />
        </div>
      </section>

      {/* Borrower Active Borrowings + Return Initiation */}
      {user && (
        <section
          aria-labelledby="active-borrowings-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 id="active-borrowings-heading" className="text-base font-semibold text-slate-900">
                My Active Borrowings &amp; Returns
              </h2>
              <p className="text-sm text-slate-500">
                Monitor return due dates and initiate returns when you hand items back.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('activity')}
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              Full Activity
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {activeBorrowings.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              You have no active borrowings right now.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {activeBorrowings.map((req) => {
                const reminder = getDueReminderMeta(req);
                return (
                  <li
                    key={req.id}
                    className="flex flex-col justify-between gap-4 py-4 first:pt-2 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {req.resource?.title}
                        </p>
                        <StatusBadge status={req.status} />
                        {reminder && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${reminder.classes}`}
                          >
                            <BellRing className="h-3 w-3" aria-hidden="true" />
                            {reminder.label}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        Owner: <strong className="font-medium">{req.owner?.name}</strong> ({req.owner?.department})
                      </p>
                      <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        Borrowed: {formatUtcDate(req.startDate)} · Due: {formatUtcDate(req.endDate)}
                      </p>
                    </div>

                    <div className="shrink-0">
                      {(req.status === 'ACTIVE' || req.status === 'OVERDUE') && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              requestId: req.id,
                              action: 'request_return',
                              title: 'Initiate item return?',
                              description: `Confirm that you are ready to return "${req.resource?.title}" to ${req.owner?.name}.`,
                              confirmLabel: 'Initiate Return',
                              busyLabel: 'Initiating...',
                              successMessage:
                                'Return initiated! The resource owner has been notified.',
                            })
                          }
                          className="min-h-10 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs hover:bg-indigo-700"
                        >
                          Initiate Return
                        </button>
                      )}
                      {req.status === 'RETURN_REQUESTED' && (
                        <span className="text-xs font-medium text-amber-700">
                          Awaiting owner confirmation
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Owner Return Confirmation Queue */}
      {user && awaitingReturnConfirmation.length > 0 && (
        <section
          aria-labelledby="owner-returns-heading"
          className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-6 shadow-xs"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 id="owner-returns-heading" className="text-base font-semibold text-slate-900">
                Items Awaiting Your Return Confirmation
              </h2>
              <p className="text-sm text-slate-600">
                Borrowers have initiated returns for these shared items. Confirm once received.
              </p>
            </div>
          </div>

          <ul className="mt-4 divide-y divide-indigo-100">
            {awaitingReturnConfirmation.map((req) => (
              <li
                key={req.id}
                className="flex flex-col justify-between gap-4 py-4 first:pt-2 last:pb-0 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {req.resource?.title}
                    </p>
                    <StatusBadge status={req.status} />
                  </div>
                  <p className="text-xs text-slate-700">
                    Borrower: <strong className="font-medium">{req.borrower?.name}</strong> (
                    {req.borrower?.email})
                  </p>
                  <p className="text-xs text-slate-500">
                    Due {formatUtcDate(req.endDate)} · Pickup spot: {req.resource?.pickupLocation}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setConfirmAction({
                      requestId: req.id,
                      action: 'confirm_return',
                      title: 'Confirm item returned?',
                      description: `Confirm that you received "${req.resource?.title}" back from ${req.borrower?.name}. This completes the borrowing and notifies the borrower.`,
                      confirmLabel: 'Confirm Return',
                      busyLabel: 'Confirming...',
                      successMessage:
                        'Return confirmed! Transaction completed and availability updated.',
                    })
                  }
                  className="min-h-10 shrink-0 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs hover:bg-emerald-700"
                >
                  Confirm Return
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="recent-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 id="recent-heading" className="text-lg font-semibold text-slate-900">
              Recently Added Resources
            </h2>
            <p className="text-sm text-slate-500">
              Freshly listed by verified students across campus blocks and hostels.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            View all
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {recentResources.map((resource) => (
            <ResourceCard
              key={resource.id}
              resource={resource}
              currentUserId={user?.id}
              onSelect={onSelectResource}
            />
          ))}
        </div>
      </section>

      <section
        aria-labelledby="pending-heading"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 id="pending-heading" className="text-base font-semibold text-slate-900">
              Pending Request Queue
            </h2>
            <p className="text-sm text-slate-500">
              Live incoming and outgoing requests for your account.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('activity')}
            className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            Open Activity
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {!user ? (
          <p className="mt-4 text-sm text-slate-500">
            Sign in with a <code className="font-mono text-xs">@paruluniversity.ac.in</code> account to view pending requests.
          </p>
        ) : pendingHighlights.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No pending requests right now.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {pendingHighlights.map((item) => (
              <li
                key={item.id}
                className="flex flex-col justify-between gap-3 py-3.5 first:pt-1 last:pb-0 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {item.resource?.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {item.direction} · {item.resource?.pickupLocation}
                  </p>
                </div>
                <div className="shrink-0">
                  <StatusBadge status={item.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title || ''}
        description={confirmAction?.description || ''}
        confirmLabel={confirmAction?.confirmLabel || 'Confirm'}
        busyLabel={confirmAction?.busyLabel || 'Updating...'}
        tone="primary"
        busy={actionBusy}
        onCancel={() => {
          if (!actionBusy) setConfirmAction(null);
        }}
        onConfirm={executeConfirmedAction}
      />
    </div>
  );
}
