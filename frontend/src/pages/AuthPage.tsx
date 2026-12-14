import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, ShieldCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

export const AuthPage: React.FC = () => {
  const [mode, setMode] = useState<AuthMode>('login');
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Lahore');
  const [role, setRole] = useState<'user' | 'agent'>('user');
  const [agencyName, setAgencyName] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const u = await login(email, password);
        navigate(u.role === 'admin' ? '/admin' : '/dashboard');
      } else if (mode === 'register') {
        await register({
          full_name: fullName,
          email,
          password,
          phone,
          city,
          role,
          agency_name: role === 'agent' ? agencyName : undefined,
        });
        navigate('/dashboard');
      } else if (mode === 'forgot') {
        const res = await apiRequest<{ message: string; dev_reset_token?: string }>(
          '/api/auth/forgot-password',
          { method: 'POST', body: JSON.stringify({ email }) }
        );
        setInfo(
          res.dev_reset_token
            ? `${res.message} Dev reset token: ${res.dev_reset_token}`
            : res.message
        );
        if (res.dev_reset_token) {
          setResetToken(res.dev_reset_token);
          setMode('reset');
        }
      } else {
        const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ token: resetToken, new_password: newPassword }),
        });
        setInfo(res.message);
        setMode('login');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex gap-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`flex-1 rounded-lg py-2 text-xs font-bold ${
              mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`flex-1 rounded-lg py-2 text-xs font-bold ${
              mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Register
          </button>
        </div>

        <h1 className="mt-6 text-xl font-extrabold text-slate-900">
          {mode === 'login' && 'Sign in to Pakistan Property AI'}
          {mode === 'register' && 'Create Your Account'}
          {mode === 'forgot' && 'Forgot Password'}
          {mode === 'reset' && 'Set New Password'}
        </h1>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {mode === 'register' && (
            <>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone (+92...)"
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                />
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                />
              </div>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'user' | 'agent')}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              >
                <option value="user">Buyer / Seller / Owner</option>
                <option value="agent">Real Estate Agent / Dealer</option>
              </select>
              {role === 'agent' && (
                <input
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                  placeholder="Real Estate Agency Name"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              )}
            </>
          )}

          {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          )}

          {(mode === 'login' || mode === 'register') && (
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 characters)"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          )}

          {mode === 'reset' && (
            <>
              <input
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Reset Token"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New Password"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </>
          )}

          {error && <p className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700">{error}</p>}
          {info && <p className="rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">{info}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-brand-700 py-3 text-sm font-bold text-white shadow hover:bg-brand-800 disabled:opacity-50"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Login'
              : mode === 'register'
              ? 'Create Account'
              : mode === 'forgot'
              ? 'Send Reset Link'
              : 'Reset Password'}
          </button>
        </form>

        <div className="mt-4 flex justify-between text-xs font-semibold text-brand-700">
          {mode === 'login' && (
            <button type="button" onClick={() => setMode('forgot')} className="hover:underline">
              Forgot password?
            </button>
          )}
          {(mode === 'forgot' || mode === 'reset') && (
            <button type="button" onClick={() => setMode('login')} className="hover:underline">
              Back to Login
            </button>
          )}
        </div>

        {/* Demo Test Accounts Helper */}
        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
          <p className="font-bold text-slate-700">Demo Accounts (Local Testing):</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setEmail('user@pakistanpropertyai.pk');
                setPassword('User@12345');
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 font-semibold text-slate-700 shadow-sm hover:bg-brand-50"
            >
              <UserPlus className="h-3.5 w-3.5 text-brand-700" /> Fill Demo User
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setEmail('admin@pakistanpropertyai.pk');
                setPassword('Admin@12345');
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 font-semibold text-amber-800 shadow-sm hover:bg-amber-50"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-amber-600" /> Fill Demo Admin
            </button>
            <button
              type="button"
              onClick={() => setMode('forgot')}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 font-semibold text-slate-600 shadow-sm"
            >
              <KeyRound className="h-3.5 w-3.5" /> Test Reset
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
