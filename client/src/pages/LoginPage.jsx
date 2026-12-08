
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { api, TOKEN_STORAGE_KEY, USE_MOCKS } from '../services/api';

export default function LoginPage() {
  const navigate = useNavigate();

  const [role, setRole] = useState('ADMIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin(event) {
    event.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setLoading(true);

    try {
      const data = await api.post('/api/auth/login', {
        email: email.trim(),
        password,
      });

      if (!data.token || !data.user) {
        throw new Error('Invalid login response from server.');
      }

      // Check that the authenticated role matches the selected workspace.
      if (data.user.role !== role) {
        throw new Error(
          `This account is not registered as ${role === 'ADMIN' ? 'an Admin' : 'a Teacher'}.`
        );
      }

      // Save the JWT using the existing project storage key.
      localStorage.setItem(TOKEN_STORAGE_KEY, data.token);

      // Navigate to the correct workspace.
      if (data.user.role === 'ADMIN') {
        navigate('/dashboard', { replace: true });
      } else if (data.user.role === 'TEACHER') {
        navigate('/teacher/today', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md">

        {/* Logo and heading */}
        <div className="text-center mb-8">
          <img
            src="/logo.svg"
            alt="SmartRelief SL"
            className="h-20 w-20 mx-auto object-contain"
          />

          <h1 className="mt-4 text-3xl font-bold text-slate-900">
            SmartRelief SL
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Teacher Relief & Timetable Management System
          </p>
        </div>

        {/* Login card */}
        <div className="bg-white rounded-2xl shadow-lg border border-slate-100 p-6 sm:p-8">

          <div className="mb-6">
            <h2 className="text-xl font-bold text-slate-900">
              Welcome Back
            </h2>

            <p className="text-sm text-slate-500 mt-1">
              Sign in to access your workspace.
            </p>
          </div>

          {/* Admin / Teacher selector */}
          <div className="mb-6">
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Select your workspace
            </label>

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setRole('ADMIN');
                  setError('');
                }}
                className={`rounded-lg py-3 text-sm font-semibold transition ${
                  role === 'ADMIN'
                    ? 'bg-primary-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white'
                }`}
                aria-pressed={role === 'ADMIN'}
              >
                Admin
              </button>

              <button
                type="button"
                onClick={() => {
                  setRole('TEACHER');
                  setError('');
                }}
                className={`rounded-lg py-3 text-sm font-semibold transition ${
                  role === 'TEACHER'
                    ? 'bg-primary-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white'
                }`}
                aria-pressed={role === 'TEACHER'}
              >
                Teacher
              </button>
            </div>
          </div>

          {/* Sample-data demo (no backend) */}
          {USE_MOCKS && (
            <Link
              to="/dashboard"
              className="mb-5 block rounded-xl bg-primary-600 px-4 py-3 text-center text-sm font-bold text-white hover:bg-primary-700"
            >
              Open demo dashboard
            </Link>
          )}

          {/* Login form */}
          <form onSubmit={handleLogin} className="space-y-5">

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-semibold text-slate-700 mb-2"
              >
                Email Address
              </label>

              <div className="relative">
                <Mail
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Enter your email address"
                  autoComplete="username"
                  required
                  className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-primary-600 focus:ring-2 focus:ring-primary-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-semibold text-slate-700 mb-2"
              >
                Password
              </label>

              <div className="relative">
                <LockKeyhole
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-12 text-sm outline-none transition focus:border-primary-600 focus:ring-2 focus:ring-primary-100"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Error message */}
            {error && (
              <div
                role="alert"
                className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {/* Submit button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-primary-600 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Security information */}
          <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500">
            <ShieldCheck size={16} className="text-green-600" />
            Secure access for authorized school users
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          © 2026 SmartRelief SL. All rights reserved.
        </p>

      </div>
    </div>
  );
}
