import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../services/api';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');

  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { register } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMsg('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const u = await login(email, password);
        navigate(['super_admin', 'admin', 'production_manager', 'sales_manager'].includes(u.role) ? '/admin' : '/shop/account');
      } else if (mode === 'register') {
        await register({ full_name: fullName, email, password, phone: phone || undefined, company_name: companyName || undefined });
        navigate('/shop/account');
      } else {
        const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setMsg(res.message);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="border border-neutral-200 rounded-3xl p-8 bg-white space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-neutral-950">
            {mode === 'login' ? 'Sign in to EVA Store' : mode === 'register' ? 'Create EVA Account' : 'Reset Password'}
          </h1>
          <p className="text-xs text-neutral-500 mt-1">
            Manage corporate orders, saved custom designs, artwork approvals, and UAE tax invoices.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Full Name *</label>
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Company Name (Optional)</label>
                <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">UAE Phone (+971 5X...)</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+971 50 123 4567" className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Email Address *</label>
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
          </div>

          {mode !== 'forgot' && (
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Password *</label>
              <input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
            </div>
          )}

          {error && <div className="p-3 rounded-xl bg-red-50 text-xs text-red-800">{error}</div>}
          {msg && <div className="p-3 rounded-xl bg-emerald-50 text-xs text-emerald-800">{msg}</div>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-neutral-950 text-white text-sm font-semibold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : 'Send Reset Instructions'}
          </button>
        </form>

        <div className="text-xs text-center text-neutral-500 space-y-2 pt-2 border-t border-neutral-100">
          {mode === 'login' ? (
            <>
              <div>
                New to EVA Store?{' '}
                <button type="button" onClick={() => setMode('register')} className="text-neutral-950 font-semibold underline cursor-pointer">
                  Register Account
                </button>
              </div>
              <div>
                <button type="button" onClick={() => setMode('forgot')} className="hover:underline cursor-pointer">
                  Forgot password?
                </button>
              </div>
            </>
          ) : (
            <button type="button" onClick={() => setMode('login')} className="text-neutral-950 font-semibold underline cursor-pointer">
              Back to Sign In
            </button>
          )}
        </div>

        <div className="text-[11px] text-neutral-400 text-center">
          <Link to="/shop" className="hover:underline">Continue as Guest →</Link>
        </div>
      </div>
    </div>
  );
};
