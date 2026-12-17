import { useEffect, useRef, useState } from 'react';
import { X, Eye, EyeOff, ShieldCheck, AlertCircle, UserCheck } from 'lucide-react';
import { api } from '../api/client';
import { COLLEGE_DOMAIN } from '../data/demoData';

export function AuthDialog({ open, onClose, onAuthenticated }) {
  const dialogRef = useRef(null);
  const [mode, setMode] = useState('login');
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    department: '',
    campusZone: '',
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      setError('');
      api
        .getDemoAccounts()
        .then((res) => setDemoAccounts(res.accounts || []))
        .catch(() => setDemoAccounts([]));
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => onClose();
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload =
        mode === 'login'
          ? await api.login({ email: form.email, password: form.password })
          : await api.register(form);
      onAuthenticated(payload);
      dialogRef.current?.close();
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (email) => {
    setError('');
    setSubmitting(true);
    try {
      const payload = await api.login({ email, password: 'demo1234' });
      onAuthenticated(payload);
      dialogRef.current?.close();
    } catch (err) {
      setError(err.message || 'Demo sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="auth-dialog-title"
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {COLLEGE_DOMAIN} Exclusive
            </span>
            <h1 id="auth-dialog-title" className="mt-2 text-xl font-semibold text-slate-900">
              {mode === 'login' ? 'Sign in to ShareCircle' : 'Create Student Account'}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close sign in dialog"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode toggle */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`min-h-9 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'login'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`min-h-9 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'register'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {mode === 'register' && (
            <>
              <div className="space-y-1">
                <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g., Aarav Mehta"
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="auth-dept" className="block text-xs font-medium text-slate-700">
                    Department & Sem
                  </label>
                  <input
                    id="auth-dept"
                    type="text"
                    required
                    value={form.department}
                    onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                    placeholder="e.g., B.Tech CSE · Sem 6"
                    className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="auth-zone" className="block text-xs font-medium text-slate-700">
                    Campus Block / Hostel
                  </label>
                  <input
                    id="auth-zone"
                    type="text"
                    value={form.campusZone}
                    onChange={(e) => setForm((p) => ({ ...p, campusZone: e.target.value }))}
                    placeholder="e.g., PIET Block B"
                    className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </>
          )}

          <div className="space-y-1">
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700">
              University Email ({COLLEGE_DOMAIN})
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder={`student${COLLEGE_DOMAIN}`}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700">
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Minimum 6 characters"
                className="min-h-11 w-full rounded-xl border border-slate-300 py-2 pr-11 pl-3 text-sm"
              />
              <button
                type="button"
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute top-1/2 right-1.5 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-11 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting
              ? 'Authenticating...'
              : mode === 'login'
                ? 'Sign In'
                : 'Verify Email & Register'}
          </button>
        </form>

        {mode === 'login' && demoAccounts.length > 0 && (
          <div className="mt-5 border-t border-slate-200 pt-4">
            <p className="text-xs font-medium text-slate-500">
              Quick Sign-In (Seeded Campus Students · Password: <code className="font-mono">demo1234</code>)
            </p>
            <div className="mt-2.5 grid grid-cols-1 gap-2">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoLogin(acc.email)}
                  className="flex min-h-10 items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition-colors hover:border-indigo-300 hover:bg-indigo-50/70"
                >
                  <div>
                    <span className="font-semibold text-slate-900">{acc.name}</span>
                    <span className="ml-2 text-slate-500">{acc.department}</span>
                  </div>
                  <UserCheck className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
