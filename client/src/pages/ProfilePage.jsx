import {
  Mail,
  Building2,
  GraduationCap,
  ShieldCheck,
  Package,
  Handshake,
  Clock3,
  LogIn,
} from 'lucide-react';
import { COLLEGE_DOMAIN } from '../data/demoData';

export function ProfilePage({ user, stats, onOpenAuth }) {
  if (!user) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <h1
          id="main-content"
          tabIndex={-1}
          className="text-xl font-semibold text-slate-900"
        >
          Student Profile
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in with your verified <code className="font-mono text-xs">{COLLEGE_DOMAIN}</code> email to view your campus profile.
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

  const initials = user.name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1
          id="main-content"
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight text-slate-900"
        >
          Student Profile
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Your verified Parul University identity and live community activity.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-semibold text-white shadow-xs">
              {initials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold text-slate-900">{user.name}</h2>
                {user.verifiedCampusMember && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Verified Student
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-slate-600">{user.department}</p>
              {user.enrollmentId && (
                <p className="text-xs text-slate-500">Enrollment #{user.enrollmentId}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAuth}
            className="min-h-10 shrink-0 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Switch Account
          </button>
        </div>

        <dl className="mt-8 grid grid-cols-1 gap-4 border-t border-slate-100 pt-6 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <dt className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Package className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              Resources Shared
            </dt>
            <dd className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
              {stats?.itemsSharedCount ?? 0}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <dt className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Handshake className="h-4 w-4 text-blue-600" aria-hidden="true" />
              Active Borrows
            </dt>
            <dd className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
              {stats?.activeBorrowingsCount ?? 0}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <dt className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Clock3 className="h-4 w-4 text-amber-600" aria-hidden="true" />
              Pending Requests
            </dt>
            <dd className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
              {stats?.pendingRequestsCount ?? 0}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h2 className="text-base font-semibold text-slate-900">Campus Account Details</h2>
        <p className="mt-1 text-sm text-slate-500">
          Access is restricted exclusively to students with a{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
            {COLLEGE_DOMAIN}
          </code>{' '}
          email address.
        </p>

        <dl className="mt-5 divide-y divide-slate-100 text-sm">
          <div className="flex flex-col justify-between gap-1 py-3.5 sm:flex-row sm:items-center">
            <dt className="flex items-center gap-2 font-medium text-slate-500">
              <Mail className="h-4 w-4 text-slate-400" aria-hidden="true" />
              University Email
            </dt>
            <dd className="font-medium text-slate-900">{user.email}</dd>
          </div>
          <div className="flex flex-col justify-between gap-1 py-3.5 sm:flex-row sm:items-center">
            <dt className="flex items-center gap-2 font-medium text-slate-500">
              <GraduationCap className="h-4 w-4 text-slate-400" aria-hidden="true" />
              Academic Program
            </dt>
            <dd className="font-medium text-slate-900">
              {user.department} · {user.semester}
            </dd>
          </div>
          <div className="flex flex-col justify-between gap-1 py-3.5 sm:flex-row sm:items-center">
            <dt className="flex items-center gap-2 font-medium text-slate-500">
              <Building2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
              Default Campus Zone
            </dt>
            <dd className="font-medium text-slate-900">{user.campusZone}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
