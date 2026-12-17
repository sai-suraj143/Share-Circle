import { useState } from 'react';
import { Calendar, MapPin, LogIn, AlertCircle, CheckCircle2, BellRing } from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { ResourceCard } from '../components/ResourceCard';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatUtcDate, getDueReminderMeta } from '../utils/borrowHelpers';

const TABS = [
  { id: 'borrowings', label: 'My Borrowings' },
  { id: 'incoming', label: 'Incoming Requests' },
  { id: 'listings', label: 'My Listings' },
];

export function MyActivityPage({
  user,
  resources,
  activity,
  onSelectResource,
  onRefresh,
  onOpenAuth,
}) {
  const [activeTab, setActiveTab] = useState('borrowings');
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <h1
          id="main-content"
          tabIndex={-1}
          className="text-xl font-semibold text-slate-900"
        >
          Sign in to view your activity
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Track borrowed items, approve incoming requests, confirm handovers, and manage returns.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          Campus Sign In
        </button>
      </div>
    );
  }

  const myListings = resources.filter((item) => item.owner?.id === user.id);

  const handleAction = async (requestId, action, successMessage) => {
    setBusyId(requestId);
    setActionError('');
    setActionNotice('');
    try {
      const res = await api.updateRequestStatus(requestId, action);
      await onRefresh(res.request);
      setActionNotice(successMessage);
    } catch (err) {
      setActionError(err.message || 'Could not update request status.');
    } finally {
      setBusyId(null);
      setConfirmAction(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1
          id="main-content"
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight text-slate-900"
        >
          My Activity
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Track borrowing requests, confirm item handovers, initiate returns, and manage listings.
        </p>
      </div>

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

      <div
        role="tablist"
        aria-label="Activity sections"
        className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
      >
        {TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          const count =
            tab.id === 'borrowings'
              ? activity.myBorrowings.length
              : tab.id === 'incoming'
                ? activity.incomingRequests.length
                : myListings.length;

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setActiveTab(tab.id);
                setActionError('');
                setActionNotice('');
              }}
              className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                isSelected
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                  isSelected ? 'bg-indigo-500 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {activeTab === 'borrowings' && (
        <section aria-label="My Borrowings" className="space-y-3">
          {activity.myBorrowings.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              You have not requested any campus resources yet.
            </p>
          ) : (
            activity.myBorrowings.map((req) => {
              const reminder = getDueReminderMeta(req);
              return (
                <article
                  key={req.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600">
                        {req.resource?.category}
                      </span>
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
                    <h2 className="text-base font-semibold text-slate-900">
                      {req.resource?.title}
                    </h2>
                    {req.note && <p className="text-sm text-slate-600">{req.note}</p>}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-500">
                      <span>
                        Owner: {req.owner?.name} ({req.owner?.department})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatUtcDate(req.startDate)} – Due {formatUtcDate(req.endDate)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        {req.resource?.pickupLocation}
                      </span>
                    </div>
                    {req.returnConfirmedAt && (
                      <p className="text-xs text-slate-500">
                        Return confirmed on {formatUtcDate(req.returnConfirmedAt)}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {req.status === 'PENDING' && (
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() =>
                          handleAction(req.id, 'cancel', 'Borrowing request cancelled.')
                        }
                        className="min-h-10 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        {busyId === req.id ? 'Cancelling...' : 'Cancel Request'}
                      </button>
                    )}

                    {(req.status === 'ACTIVE' || req.status === 'OVERDUE') && (
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() =>
                          setConfirmAction({
                            requestId: req.id,
                            action: 'request_return',
                            title: 'Initiate item return?',
                            description: `Confirm that you are returning "${req.resource?.title}" to ${req.owner?.name}. The owner will need to confirm receipt to complete the transaction.`,
                            confirmLabel: 'Initiate Return',
                            busyLabel: 'Initiating...',
                            successMessage:
                              'Return initiated. Waiting for owner confirmation.',
                          })
                        }
                        className="min-h-10 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                      >
                        Initiate Return
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {activeTab === 'incoming' && (
        <section aria-label="Incoming Requests" className="space-y-3">
          {activity.incomingRequests.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              No incoming borrow requests for your listings yet.
            </p>
          ) : (
            activity.incomingRequests.map((req) => (
              <article
                key={req.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:flex-row lg:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {req.resource?.category}
                    </span>
                    <StatusBadge status={req.status} />
                  </div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {req.resource?.title}
                  </h2>
                  {req.note && <p className="text-sm text-slate-600">“{req.note}”</p>}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-500">
                    <span>
                      Requested by{' '}
                      <strong className="font-medium text-slate-700">
                        {req.borrower?.name}
                      </strong>{' '}
                      ({req.borrower?.department})
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatUtcDate(req.startDate)} – Due {formatUtcDate(req.endDate)}
                    </span>
                  </div>
                  {req.returnInitiatedAt && (
                    <p className="text-xs text-amber-700">
                      Borrower initiated return on {formatUtcDate(req.returnInitiatedAt)}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {req.status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() =>
                          handleAction(req.id, 'reject', 'Borrowing request rejected.')
                        }
                        className="min-h-10 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() =>
                          handleAction(
                            req.id,
                            'approve',
                            'Request approved! Confirm handover when you meet.',
                          )
                        }
                        className="min-h-10 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                      >
                        Approve
                      </button>
                    </>
                  )}

                  {req.status === 'APPROVED' && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() =>
                        handleAction(
                          req.id,
                          'handover',
                          'Item handover confirmed. Borrowing is now ACTIVE.',
                        )
                      }
                      className="min-h-10 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {busyId === req.id ? 'Updating...' : 'Confirm Handover'}
                    </button>
                  )}

                  {req.status === 'RETURN_REQUESTED' && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() =>
                        setConfirmAction({
                          requestId: req.id,
                          action: 'confirm_return',
                          title: 'Confirm return received?',
                          description: `Confirm that "${req.resource?.title}" has been returned by ${req.borrower?.name}. This marks the transaction COMPLETED and recalculates item availability.`,
                          confirmLabel: 'Confirm Return',
                          busyLabel: 'Confirming...',
                          successMessage:
                            'Return confirmed. Transaction completed and availability updated.',
                        })
                      }
                      className="min-h-10 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      Confirm Return
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {activeTab === 'listings' && (
        <section aria-label="My Shared Listings">
          {myListings.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              You have not listed any resources yet. Click "List Resource" to add one!
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {myListings.map((resource) => (
                <ResourceCard
                  key={resource.id}
                  resource={resource}
                  currentUserId={user.id}
                  onSelect={onSelectResource}
                />
              ))}
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title || ''}
        description={confirmAction?.description || ''}
        confirmLabel={confirmAction?.confirmLabel || 'Confirm'}
        busyLabel={confirmAction?.busyLabel || 'Updating...'}
        tone="primary"
        busy={Boolean(confirmAction && busyId === confirmAction.requestId)}
        onCancel={() => {
          if (!busyId) setConfirmAction(null);
        }}
        onConfirm={() => {
          if (confirmAction) {
            handleAction(
              confirmAction.requestId,
              confirmAction.action,
              confirmAction.successMessage,
            );
          }
        }}
      />
    </div>
  );
}
