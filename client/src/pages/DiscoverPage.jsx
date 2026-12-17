import { useEffect, useState } from 'react';
import { Search, SlidersHorizontal, RotateCcw, AlertCircle } from 'lucide-react';
import { api } from '../api/client';
import { RESOURCE_CATEGORIES } from '../data/demoData';
import { ResourceCard } from '../components/ResourceCard';

export function DiscoverPage({ currentUserId, onSelectResource }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [availableOnly, setAvailableOnly] = useState(false);

  const [resources, setResources] = useState([]);
  const [meta, setMeta] = useState({ filteredCount: 0, totalCount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    api
      .getResources({
        category: selectedCategory,
        search: debouncedSearch,
        status: availableOnly ? 'available' : 'all',
      })
      .then((res) => {
        if (!active) return;
        setResources(res.resources || []);
        setMeta(res.meta || { filteredCount: 0, totalCount: 0 });
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Failed to load resources.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedCategory, debouncedSearch, availableOnly]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || selectedCategory !== 'All' || availableOnly;

  const resetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setSelectedCategory('All');
    setAvailableOnly(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1
            id="main-content"
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight text-slate-900"
          >
            Discover Campus Resources
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Search and filter live listings shared by verified Parul University students.
          </p>
        </div>
        <p className="text-xs font-medium text-slate-500 tabular-nums" aria-live="polite">
          {loading
            ? 'Loading catalog...'
            : `Showing ${meta.filteredCount} of ${meta.totalCount} items`}
        </p>
      </div>

      <search className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <form
          onSubmit={(e) => e.preventDefault()}
          className="space-y-4"
          aria-label="Filter campus resources"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <label htmlFor="resource-search" className="sr-only">
                Search resources by keyword
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="resource-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="Search calculators, Arduino kits, textbooks, or pickup block..."
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white py-2 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500"
              />
            </div>

            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-700 select-none hover:bg-slate-100">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
              />
              <span>Available now</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 pr-1 text-xs font-medium text-slate-500">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Category:
            </span>
            {RESOURCE_CATEGORIES.map((category) => {
              const isSelected = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedCategory(category)}
                  className={`min-h-9 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  {category}
                </button>
              );
            })}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>
        </form>
      </search>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : resources.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {resources.map((resource) => (
            <ResourceCard
              key={resource.id}
              resource={resource}
              currentUserId={currentUserId}
              onSelect={onSelectResource}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-base font-semibold text-slate-900">
            No matching campus resources found
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your search term or switching back to all categories.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
