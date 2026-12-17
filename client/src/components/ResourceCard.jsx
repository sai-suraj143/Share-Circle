import {
  BookOpen,
  Cpu,
  FlaskConical,
  Trophy,
  Package,
  MapPin,
  Clock,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-react';
import { StatusBadge } from './StatusBadge';

const CATEGORY_META = {
  Textbooks: { icon: BookOpen, badge: 'text-blue-700 bg-blue-50 border-blue-200/70' },
  Electronics: { icon: Cpu, badge: 'text-indigo-700 bg-indigo-50 border-indigo-200/70' },
  'Lab Gear': { icon: FlaskConical, badge: 'text-cyan-700 bg-cyan-50 border-cyan-200/70' },
  Sports: { icon: Trophy, badge: 'text-emerald-700 bg-emerald-50 border-emerald-200/70' },
  'Dorm & Studio': { icon: Package, badge: 'text-slate-700 bg-slate-100 border-slate-200' },
};

export function ResourceCard({ resource, currentUserId, onSelect }) {
  const category = CATEGORY_META[resource.category] || CATEGORY_META['Dorm & Studio'];
  const CategoryIcon = category.icon;
  const isOwnListing = Boolean(currentUserId && resource.owner?.id === currentUserId);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition-all duration-150 hover:border-indigo-200 hover:shadow-sm">
      <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-slate-100 bg-slate-100">
        <img
          src={resource.imageUrl || '/images/usbhub.svg'}
          alt={resource.title}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = '/images/usbhub.svg';
          }}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
        />
        <div className="absolute top-3 right-3">
          <StatusBadge status={resource.status} />
        </div>
        <div className="absolute top-3 left-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium backdrop-blur-xs ${category.badge}`}
          >
            <CategoryIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {resource.category}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <h3 className="text-base font-semibold leading-snug text-slate-900">
            {resource.title}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
            {resource.description}
          </p>

          <dl className="mt-4 space-y-1.5 text-xs text-slate-500">
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Pickup location</dt>
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <dd className="truncate">{resource.pickupLocation}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Loan duration and condition</dt>
              <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <dd>
                Up to {resource.maxLoanDays} days · {resource.condition} condition
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <p className="truncate text-xs font-medium text-slate-900">
                {isOwnListing ? 'Listed by you' : resource.owner?.name}
              </p>
              {resource.owner?.verifiedCampusMember && (
                <ShieldCheck
                  className="h-3.5 w-3.5 shrink-0 text-indigo-600"
                  aria-label="Verified Parul University student"
                />
              )}
            </div>
            <p className="truncate text-[11px] text-slate-500">
              {resource.owner?.department}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onSelect(resource)}
            className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
          >
            View Details
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
