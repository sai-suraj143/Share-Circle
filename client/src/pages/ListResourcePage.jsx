import { useEffect, useState } from 'react';
import { AlertCircle, LogIn, RotateCcw } from 'lucide-react';
import { api } from '../api/client';
import {
  IMAGE_PRESETS,
  RESOURCE_CATEGORIES,
  RESOURCE_CONDITIONS,
} from '../data/demoData';

const LISTING_CATEGORIES = RESOURCE_CATEGORIES.filter((cat) => cat !== 'All');

function buildInitialForm(editingResource) {
  if (editingResource) {
    return {
      title: editingResource.title || '',
      category: editingResource.category || LISTING_CATEGORIES[0],
      condition: editingResource.condition || RESOURCE_CONDITIONS[0],
      imageUrl: editingResource.imageUrl || IMAGE_PRESETS[0].url,
      pickupLocation: editingResource.pickupLocation || '',
      maxLoanDays: String(editingResource.maxLoanDays ?? 7),
      description: editingResource.description || '',
      status: editingResource.status || 'available',
    };
  }
  return {
    title: '',
    category: LISTING_CATEGORIES[0],
    condition: RESOURCE_CONDITIONS[0],
    imageUrl: IMAGE_PRESETS[0].url,
    pickupLocation: '',
    maxLoanDays: '7',
    description: '',
    status: 'available',
  };
}

export function ListResourcePage({
  user,
  editingResource,
  onSaved,
  onCancel,
  onOpenAuth,
}) {
  const isEditing = Boolean(editingResource);
  const [form, setForm] = useState(() => buildInitialForm(editingResource));
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    setForm(buildInitialForm(editingResource));
    setTouched({});
    setApiError('');
  }, [editingResource]);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <h1
          id="main-content"
          tabIndex={-1}
          className="text-xl font-semibold text-slate-900"
        >
          Sign in to list a campus resource
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Only verified <code className="font-mono text-xs">@paruluniversity.ac.in</code> students can publish or manage listings.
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

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (apiError) setApiError('');
  };

  const handleBlur = (field) => () => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const isValidImageUrl = (value) => {
    const trimmed = value.trim();
    if (!trimmed) return false;
    if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  };

  const parsedDays = Number(form.maxLoanDays);
  const errors = {
    title:
      form.title.trim().length < 4
        ? 'Enter a descriptive title of at least 4 characters.'
        : '',
    imageUrl: !isValidImageUrl(form.imageUrl)
      ? 'Provide a valid http(s) image URL or choose a campus preset.'
      : '',
    pickupLocation:
      form.pickupLocation.trim().length < 3
        ? 'Enter a campus pickup spot (e.g., Central Library Courtyard).'
        : '',
    maxLoanDays:
      !Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 30
        ? 'Choose a whole number of days between 1 and 30.'
        : '',
    description:
      form.description.trim().length < 12
        ? 'Add at least 12 characters describing condition and included accessories.'
        : '',
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setTouched({
      title: true,
      imageUrl: true,
      pickupLocation: true,
      maxLoanDays: true,
      description: true,
    });

    const firstInvalidKey = Object.keys(errors).find((key) => errors[key]);
    if (firstInvalidKey) {
      document.getElementById(`listing-${firstInvalidKey}`)?.focus();
      return;
    }

    setSubmitting(true);
    setApiError('');
    try {
      const payload = {
        title: form.title.trim(),
        category: form.category,
        condition: form.condition,
        imageUrl: form.imageUrl.trim(),
        pickupLocation: form.pickupLocation.trim(),
        maxLoanDays: Number(form.maxLoanDays),
        description: form.description.trim(),
        ...(isEditing && editingResource.status !== 'borrowed'
          ? { status: form.status }
          : {}),
      };

      const res = isEditing
        ? await api.updateResource(editingResource.id, payload)
        : await api.createResource(payload);

      onSaved(res.resource);
    } catch (err) {
      setApiError(err.message || 'Failed to save resource listing.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setForm(buildInitialForm(editingResource));
    setTouched({});
    setApiError('');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1
          id="main-content"
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight text-slate-900"
        >
          {isEditing ? 'Edit Resource Listing' : 'List a Campus Resource'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {isEditing
            ? 'Update item details, image, pickup location, or availability.'
            : 'Share textbooks, lab tools, or electronics with verified Parul University peers.'}
        </p>
      </div>

      {apiError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{apiError}</span>
        </div>
      )}

      <form
        noValidate
        onSubmit={handleSubmit}
        aria-labelledby="main-content"
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
      >
        <div className="space-y-1.5">
          <label htmlFor="listing-title" className="block text-sm font-medium text-slate-900">
            Resource Title <span aria-hidden="true" className="text-rose-600">*</span>
          </label>
          <p id="listing-title-hint" className="text-xs text-slate-500">
            Include brand, model, or edition so classmates can find the exact item.
          </p>
          <input
            id="listing-title"
            name="title"
            type="text"
            required
            minLength={4}
            value={form.title}
            onChange={handleChange('title')}
            onBlur={handleBlur('title')}
            aria-invalid={touched.title && errors.title ? 'true' : 'false'}
            aria-describedby={
              touched.title && errors.title
                ? 'listing-title-hint listing-title-error'
                : 'listing-title-hint'
            }
            placeholder="e.g., Casio FX-991EX Scientific Calculator"
            className={`field-control min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 ${
              touched.title && errors.title
                ? 'user-invalid-fallback border-rose-500 bg-rose-50'
                : 'border-slate-300 bg-white focus:border-indigo-500'
            }`}
          />
          {touched.title && errors.title && (
            <p
              id="listing-title-error"
              className="flex items-center gap-1.5 text-xs font-medium text-rose-600"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.title}</span>
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="listing-category" className="block text-sm font-medium text-slate-900">
              Category <span aria-hidden="true" className="text-rose-600">*</span>
            </label>
            <p id="listing-category-hint" className="text-xs text-slate-500">
              Helps students filter the campus catalog.
            </p>
            <select
              id="listing-category"
              name="category"
              value={form.category}
              onChange={handleChange('category')}
              aria-describedby="listing-category-hint"
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500"
            >
              {LISTING_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="listing-maxLoanDays"
              className="block text-sm font-medium text-slate-900"
            >
              Max Borrow Duration (Days){' '}
              <span aria-hidden="true" className="text-rose-600">*</span>
            </label>
            <p id="listing-days-hint" className="text-xs text-slate-500">
              Between 1 and 30 days per borrow cycle.
            </p>
            <input
              id="listing-maxLoanDays"
              name="maxLoanDays"
              type="text"
              inputMode="numeric"
              required
              pattern="\d{1,2}"
              value={form.maxLoanDays}
              onChange={handleChange('maxLoanDays')}
              onBlur={handleBlur('maxLoanDays')}
              aria-invalid={touched.maxLoanDays && errors.maxLoanDays ? 'true' : 'false'}
              aria-describedby={
                touched.maxLoanDays && errors.maxLoanDays
                  ? 'listing-days-hint listing-days-error'
                  : 'listing-days-hint'
              }
              className={`field-control min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 tabular-nums ${
                touched.maxLoanDays && errors.maxLoanDays
                  ? 'user-invalid-fallback border-rose-500 bg-rose-50'
                  : 'border-slate-300 bg-white focus:border-indigo-500'
              }`}
            />
            {touched.maxLoanDays && errors.maxLoanDays && (
              <p
                id="listing-days-error"
                className="flex items-center gap-1.5 text-xs font-medium text-rose-600"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.maxLoanDays}</span>
              </p>
            )}
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-slate-900">
            Item Condition <span aria-hidden="true" className="text-rose-600">*</span>
          </legend>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {RESOURCE_CONDITIONS.map((condition) => {
              const id = `condition-${condition.toLowerCase().replace(/\s+/g, '-')}`;
              return (
                <div key={condition}>
                  <input
                    id={id}
                    type="radio"
                    name="condition"
                    value={condition}
                    checked={form.condition === condition}
                    onChange={handleChange('condition')}
                    className="peer sr-only"
                  />
                  <label
                    htmlFor={id}
                    className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 peer-checked:border-indigo-600 peer-checked:bg-indigo-50 peer-checked:text-indigo-700 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-600"
                  >
                    {condition}
                  </label>
                </div>
              );
            })}
          </div>
        </fieldset>

        {/* Image URL + Quick Presets + Preview */}
        <div className="space-y-2.5">
          <label htmlFor="listing-imageUrl" className="block text-sm font-medium text-slate-900">
            Resource Image <span aria-hidden="true" className="text-rose-600">*</span>
          </label>
          <p id="listing-image-hint" className="text-xs text-slate-500">
            Choose a quick campus preset below or paste an <code className="font-mono">https://</code> image URL.
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_10rem]">
            <div className="space-y-2.5">
              <input
                id="listing-imageUrl"
                name="imageUrl"
                type="text"
                required
                value={form.imageUrl}
                onChange={handleChange('imageUrl')}
                onBlur={handleBlur('imageUrl')}
                aria-invalid={touched.imageUrl && errors.imageUrl ? 'true' : 'false'}
                aria-describedby={
                  touched.imageUrl && errors.imageUrl
                    ? 'listing-image-hint listing-image-error'
                    : 'listing-image-hint'
                }
                className={`field-control min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 ${
                  touched.imageUrl && errors.imageUrl
                    ? 'user-invalid-fallback border-rose-500 bg-rose-50'
                    : 'border-slate-300 bg-white focus:border-indigo-500'
                }`}
              />
              {touched.imageUrl && errors.imageUrl && (
                <p
                  id="listing-image-error"
                  className="flex items-center gap-1.5 text-xs font-medium text-rose-600"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.imageUrl}</span>
                </p>
              )}
              <div className="flex flex-wrap gap-1.5">
                {IMAGE_PRESETS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, imageUrl: preset.url }))}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                      form.imageUrl === preset.url
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="aspect-[16/10] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              <img
                src={form.imageUrl || '/images/usbhub.svg'}
                alt="Resource preview"
                onError={(e) => {
                  e.currentTarget.src = '/images/usbhub.svg';
                }}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="listing-pickupLocation"
            className="block text-sm font-medium text-slate-900"
          >
            Campus Pickup Location <span aria-hidden="true" className="text-rose-600">*</span>
          </label>
          <p id="listing-pickup-hint" className="text-xs text-slate-500">
            Specify a safe public campus spot (building lobby, library desk, or hostel common room).
          </p>
          <input
            id="listing-pickupLocation"
            name="pickupLocation"
            type="text"
            required
            minLength={3}
            value={form.pickupLocation}
            onChange={handleChange('pickupLocation')}
            onBlur={handleBlur('pickupLocation')}
            aria-invalid={touched.pickupLocation && errors.pickupLocation ? 'true' : 'false'}
            aria-describedby={
              touched.pickupLocation && errors.pickupLocation
                ? 'listing-pickup-hint listing-pickup-error'
                : 'listing-pickup-hint'
            }
            placeholder="e.g., PIET Academic Block B Reception"
            className={`field-control min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 ${
              touched.pickupLocation && errors.pickupLocation
                ? 'user-invalid-fallback border-rose-500 bg-rose-50'
                : 'border-slate-300 bg-white focus:border-indigo-500'
            }`}
          />
          {touched.pickupLocation && errors.pickupLocation && (
            <p
              id="listing-pickup-error"
              className="flex items-center gap-1.5 text-xs font-medium text-rose-600"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.pickupLocation}</span>
            </p>
          )}
        </div>

        {isEditing && editingResource.status !== 'borrowed' && (
          <div className="space-y-1.5">
            <label htmlFor="listing-status" className="block text-sm font-medium text-slate-900">
              Availability Status
            </label>
            <select
              id="listing-status"
              value={form.status}
              onChange={handleChange('status')}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
            >
              <option value="available">Available for borrowing</option>
              <option value="unavailable">Temporarily unavailable</option>
            </select>
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="listing-description" className="block text-sm font-medium text-slate-900">
            Description & Included Accessories{' '}
            <span aria-hidden="true" className="text-rose-600">*</span>
          </label>
          <p id="listing-desc-hint" className="text-xs text-slate-500">
            Mention any cables, covers, batteries, or care instructions for borrowers.
          </p>
          <textarea
            id="listing-description"
            name="description"
            rows={4}
            required
            minLength={12}
            value={form.description}
            onChange={handleChange('description')}
            onBlur={handleBlur('description')}
            aria-invalid={touched.description && errors.description ? 'true' : 'false'}
            aria-describedby={
              touched.description && errors.description
                ? 'listing-desc-hint listing-desc-error'
                : 'listing-desc-hint'
            }
            placeholder="Describe what is included and any helpful notes for the borrower..."
            className={`field-control w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 ${
              touched.description && errors.description
                ? 'user-invalid-fallback border-rose-500 bg-rose-50'
                : 'border-slate-300 bg-white focus:border-indigo-500'
            }`}
          />
          {touched.description && errors.description && (
            <p
              id="listing-desc-error"
              className="flex items-center gap-1.5 text-xs font-medium text-rose-600"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.description}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-10 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-10 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting
                ? 'Saving...'
                : isEditing
                  ? 'Save Changes'
                  : 'Publish Listing'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
