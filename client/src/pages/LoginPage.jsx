import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, TOKEN_STORAGE_KEY, USE_MOCKS } from '../services/api';
import Button from '../components/ui/Button';
import { inputClass } from '../components/ui/FormField';

export default function LoginPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function signIn(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError('');
    setLoading(true);
    try {
      const { token, user } = await api.post('/api/auth/login', {
        email: form.get('email'),
        password: form.get('password'),
      });
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
      navigate(user.role === 'ADMIN' ? '/dashboard' : '/teacher/today', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-sm">
        <img src="/logo.svg" alt="SmartRelief SL" className="mx-auto h-16 w-auto" />
        <h1 className="mt-4 text-center text-xl font-semibold text-slate-900">Sign in</h1>
        {USE_MOCKS ? (
          <Link to="/dashboard" className="mt-6 block rounded-lg bg-primary-600 px-4 py-2 text-center text-sm font-semibold text-white">
            Open demo dashboard
          </Link>
        ) : (
          <form onSubmit={signIn} className="mt-6 space-y-4">
            <label className="block text-sm font-medium">
              Email
              <input name="email" type="email" autoComplete="username" className={inputClass} required />
            </label>
            <label className="block text-sm font-medium">
              Password
              <input name="password" type="password" autoComplete="current-password" className={inputClass} required />
            </label>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <Button type="submit" className="w-full justify-center" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
