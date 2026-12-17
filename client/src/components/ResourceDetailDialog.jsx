import { useEffect, useRef } from 'react';
import { X, MapPin, Clock, ShieldCheck, Info } from 'lucide-react';
import { StatusBadge } from './StatusBadge';

export function ResourceDetailDialog({ resource, currentUserId, onClose }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (resource && !dialog.open) {
      dialog.showModal();
    } else if (!resource && dialog.open) {
      dialog.close();
    }
  }, [resource]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      onClose();
    };

    // Light-dismiss fallback for browsers without native closedby="any"
    let pressedOutside = false;
    const isOutside = (e) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    const handlePointerDown = (e) => {
      pressedOutside = isOutside(e);
    };

    const handlePointerUp = (e) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('close', handleClose);
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      dialog.addEventListener('pointerdown', handlePointerDown);
      dialog.addEventListener('pointerup', handlePointerUp);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [onClose]);

  const isOwnListing = resource?.owner?.id === currentUserId;

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="resource-dialog-title"
      className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl"
    >
      {resource && (
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                  {resource.category}
                </span>
                <StatusBadge status={resource.status} />
              </div>
              <h1 id="resource-dialog-title" className="text-xl font-semibold text-slate-900">
                {resource.title}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close resource details"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-600">{resource.description}</p>

          <dl className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
              <div>
                <dt className="text-xs font-medium text-slate-500">Campus Pickup</dt>
                <dd className="font-medium text-slate-900">{resource.pickupLocation}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
              <div>
                <dt className="text-xs font-medium text-slate-500">Loan Terms</dt>
                <dd className="font-medium text-slate-900">
                  Max {resource.maxLoanDays} days · {resource.condition}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5 sm:col-span-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              <div>
                <dt className="text-xs font-medium text-slate-500">Campus Owner</dt>
                <dd className="font-medium text-slate-900">
                  {resource.owner.name} ({resource.owner.department})
                </dd>
                <dd className="text-xs text-slate-500">{resource.owner.email}</dd>
              </div>
            </div>
          </dl>

          <div
            role="note"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-900"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
            <p>
              {isOwnListing
                ? 'This is your own campus listing. Managing availability and incoming requests will be enabled once the Express + MongoDB API is connected.'
                : 'Borrow request submission is currently disabled in this UI preview and will go live once the Express + MongoDB API is connected.'}
            </p>
          </div>

          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="min-h-10 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
            {!isOwnListing && (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="min-h-10 cursor-not-allowed rounded-lg bg-indigo-600/50 px-4 py-2 text-sm font-medium text-white"
              >
                {resource.status === 'available'
                  ? 'Request Borrow (API Pending)'
                  : 'Currently Borrowed'}
              </button>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
