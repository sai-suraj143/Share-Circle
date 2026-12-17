import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  MapPin,
  Clock,
  ShieldCheck,
  Mail,
  Building2,
  Pencil,
  Trash2,
  AlertCircle,
  CheckCircle2,
  LogIn,
  Calendar,
} from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(days) {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

function formatShortDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function ResourceDetailPage({
  resource,
  currentUser,
  onBack,
  onEdit,
  onDeleted,
  onRequestCreated,
  onOpenAuth,
  onViewActivity,
}) {
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(() => addDaysIso(2));
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [createdRequest, setCreatedRequest] = useState(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    setRequestError('');
    setCreatedRequest(null);
    setDeleteError('');
    setNote('');
  }, [resource?.id]);

  if (!resource) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-base font-semibold text-slate-900">Resource not found</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Discover
        </button>
      </div>
    );
  }

  const isOwner = Boolean(currentUser && resource.owner?.id === currentUser.id);
  const isOwnerPaused = resource.status === 'unavailable';
  const bookedPeriods = resource.bookedPeriods || [];

  const handleBorrowSubmit = async (e) => {
    e.preventDefault();
    setRequestError('');
    setCreatedRequest(null);

    if (startDate < todayIso()) {
      setRequestError('Borrowing dates cannot be in the past.');
      return;
    }
    if (startDate >= endDate) {
      setRequestError('Start date must be before end date.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createBorrowRequest({
        resourceId: resource.id,
        startDate,
        endDate,
        note,
      });
      setCreatedRequest(res.request);
      setNote('');
      if (onRequestCreated) await onRequestCreated();
    } catch (err) {
      setRequestError(err.message || 'Could not submit borrow request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setDeleteError('');
    setDeleting(true);
    try {
      await api.deleteResource(resource.id);
      setConfirmOpen(false);
      onDeleted(resource.id);
    } catch (err) {
      setDeleteError(err.message || 'Could not remove listing.');
      setConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Marketplace
        </button>

        {isOwner && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onEdit(resource)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit Listing
            </button>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Remove
            </button>
          </div>
        )}
      </div>

      {deleteError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm font-medium text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{deleteError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="aspect-[16/10] w-full overflow-hidden border-b border-slate-100 bg-slate-100">
              <img
                src={resource.imageUrl || '/images/usbhub.svg'}
                alt={resource.title}
                onError={(e) => {
                  e.currentTarget.src = '/images/usbhub.svg';
                }}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                  {resource.category}
                </span>
                <StatusBadge status={resource.status} />
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  Condition: {resource.condition}
                </span>
              </div>

              <h1
                id="main-content"
                tabIndex={-1}
                className="mt-4 text-2xl font-semibold tracking-tight text-slate-900"
              >
                {resource.title}
              </h1>

              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {resource.description}
              </p>

              <dl className="mt-6 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Pickup Location</dt>
                    <dd className="font-medium text-slate-900">{resource.pickupLocation}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Maximum Borrow Limit</dt>
                    <dd className="font-medium text-slate-900">
                      Up to {resource.maxLoanDays} days
                    </dd>
                  </div>
                </div>
              </dl>

              {bookedPeriods.length > 0 && (
                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <Calendar className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                    Reserved Borrowing Periods
                  </h2>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700">
                    {bookedPeriods.map((period) => (
                      <li key={period.id} className="flex items-center justify-between gap-2">
                        <span>
                          {formatShortDate(period.startDate)} – {formatShortDate(period.endDate)}
                        </span>
                        <StatusBadge status={period.status} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </article>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <section
            aria-labelledby="owner-heading"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="owner-heading" className="text-sm font-semibold text-slate-900">
                  Resource Owner
                </h2>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {resource.owner?.name}
                </p>
                <p className="text-xs text-slate-500">{resource.owner?.department}</p>
              </div>
              {resource.owner?.verifiedCampusMember && (
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Verified Student
                </span>
              )}
            </div>

            <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <dt className="sr-only">Campus email</dt>
                <dd className="truncate">{resource.owner?.email}</dd>
              </div>
              <div className="flex items-center gap-2">
                <Building2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <dt className="sr-only">Campus zone</dt>
                <dd>{resource.owner?.campusZone || 'Parul University Campus'}</dd>
              </div>
            </dl>
          </section>

          <section
            aria-labelledby="borrow-heading"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <h2 id="borrow-heading" className="text-base font-semibold text-slate-900">
              Borrow This Resource
            </h2>

            {isOwner ? (
              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                You own this listing. Owners cannot request to borrow their own resources—use{' '}
                <strong className="font-medium text-slate-900">Edit Listing</strong> above to update details or availability.
              </div>
            ) : isOwnerPaused ? (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                This resource is currently marked <strong className="font-semibold">unavailable</strong> by its owner and is not accepting requests.
              </div>
            ) : !currentUser ? (
              <div className="mt-3 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
                <p className="text-sm text-indigo-950">
                  Sign in with your verified <code className="font-mono text-xs">@paruluniversity.ac.in</code> account to request this item.
                </p>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Sign In to Request
                </button>
              </div>
            ) : (
              <form onSubmit={handleBorrowSubmit} className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="borrow-start"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Start Date
                    </label>
                    <input
                      id="borrow-start"
                      type="date"
                      required
                      min={todayIso()}
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="borrow-end"
                      className="block text-xs font-medium text-slate-700"
                    >
                      End Date
                    </label>
                    <input
                      id="borrow-end"
                      type="date"
                      required
                      min={startDate}
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="borrow-note" className="block text-xs font-medium text-slate-700">
                    Message to {resource.owner?.name}
                  </label>
                  <textarea
                    id="borrow-note"
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Share when and where on campus you can meet for pickup..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                {requestError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{requestError}</span>
                  </div>
                )}

                {createdRequest && (
                  <div
                    role="status"
                    className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                        Borrow request submitted
                      </span>
                      <StatusBadge status={createdRequest.status} />
                    </div>
                    {onViewActivity && (
                      <button
                        type="button"
                        onClick={onViewActivity}
                        className="font-semibold text-indigo-700 underline underline-offset-2 hover:text-indigo-800"
                      >
                        View status in My Activity
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-11 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-60"
                >
                  {submitting ? 'Sending Request...' : 'Submit Borrow Request'}
                </button>
              </form>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Remove this listing?"
        description={`"${resource.title}" and its pending borrow requests will be permanently removed from ShareCircle.`}
        confirmLabel="Remove Listing"
        busy={deleting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
