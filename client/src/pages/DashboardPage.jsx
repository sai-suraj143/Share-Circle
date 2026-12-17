import {
  PackageCheck,
  HandHelping,
  Clock3,
  Plus,
  ArrowRight,
  Compass,
} from 'lucide-react';
import { StatCard } from '../components/StatCard';
import { ResourceCard } from '../components/ResourceCard';
import { StatusBadge } from '../components/StatusBadge';

export function DashboardPage({
  user,
  resources,
  meta,
  activity,
  loading,
  onNavigate,
  onSelectResource,
  onOpenAuth,
}) {
  const availableCount =
    meta?.availableCount ?? resources.filter((item) => item.status === 'available').length;
  const totalCount = meta?.totalCount ?? resources.length;

  const activeBorrowingsCount = activity.myBorrowings.filter((req) =>
    ['ACTIVE', 'OVERDUE', 'RETURN_REQUESTED'].includes(req.status),
  ).length;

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
            value={user ? activeBorrowingsCount : '—'}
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
    </div>
  );
}
