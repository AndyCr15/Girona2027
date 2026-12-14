import { useEffect, useRef, useState } from 'react';
import { Lock, Mail, KeyRound, ShieldCheck, User } from 'lucide-react';
import { api, getIsDemoMode } from '../api';

export default function AuthModal({ googleClientId, inviteRequired, onAuthenticated }) {
  const googleBtnRef = useRef(null);
  const [inviteCode, setInviteCode] = useState('');
  const [needsInvite, setNeedsInvite] = useState(inviteRequired);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const demo = getIsDemoMode();

  useEffect(() => {
    if (!googleClientId || !window.google?.accounts?.id || !googleBtnRef.current) return;
    window.google.accounts.id.initialize({
      client_id: googleClientId,
      callback: async (response) => {
        setError('');
        setLoading(true);
        try {
          const res = await api.loginGoogle(response.credential, inviteCode);
          onAuthenticated(res.user);
        } catch (e) {
          if (e.code === 'INVITE_REQUIRED') setNeedsInvite(true);
          setError(e.message);
        } finally {
          setLoading(false);
        }
      },
    });
    const btnWidth = Math.min(320, Math.max(240, window.innerWidth - 88));
    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: 'outline',
      size: 'large',
      width: btnWidth,
      text: 'continue_with',
    });
  }, [googleClientId, inviteCode, onAuthenticated]);

  async function handleRequestOtp(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await api.requestOtp(email, inviteCode);
      setOtpSent(true);
      setInfo(res.message || 'Check your email for the 6-digit code.');
    } catch (err) {
      if (err.code === 'INVITE_REQUIRED') setNeedsInvite(true);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.verifyOtp(email, code, name);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(asAdmin) {
    setLoading(true);
    try {
      const res = await api.demoSignIn(asAdmin);
      onAuthenticated(res.user);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-saffron-100/80 via-villa-bg to-maroon-50 p-4">
      <div className="w-full max-w-md bg-villa-surface rounded-2xl shadow-lg border border-villa-border p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-1.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-saffron-100 text-saffron-900">
            Aug 4 – Sept 1, 2027
          </span>
          <h1 className="text-2xl font-bold text-villa-ink">Girona 2027 Planner</h1>
          <p className="text-sm text-villa-muted">
            Sign in to view bed availability, book your stay, and share your flight times.
          </p>
        </div>

        {demo && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-3">
            <p className="text-xs font-medium text-amber-900">
              Local Preview Mode (no PHP server detected). Choose a role to test:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin(false)}
                className="flex items-center justify-center gap-1.5 px-3 min-h-11 rounded-xl bg-white border border-stone-300 text-sm font-medium text-villa-ink hover:bg-stone-50 cursor-pointer"
              >
                <User className="w-4 h-4" aria-hidden="true" /> Regular User
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin(true)}
                className="flex items-center justify-center gap-1.5 px-3 min-h-11 rounded-xl bg-stone-900 text-sm font-medium text-white hover:bg-stone-800 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" /> Host Admin
              </button>
            </div>
          </div>
        )}

        {!demo && (
          <>
            {needsInvite && (
              <div>
                <label className="block text-xs font-medium text-villa-ink mb-1">
                  Trip Invite Code (first-time sign-in)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-villa-muted absolute left-3 top-3.5" aria-hidden="true" />
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="Enter invite code"
                    className="w-full min-h-11 pl-9 pr-3 py-2 rounded-xl border border-stone-300 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-maroon-600"
                  />
                </div>
              </div>
            )}

            {googleClientId && (
              <div className="flex flex-col items-center gap-2 overflow-hidden">
                <div ref={googleBtnRef} />
              </div>
            )}

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-villa-border" />
              <span className="flex-shrink mx-3 text-xs text-villa-muted uppercase tracking-wider">
                or email code
              </span>
              <div className="flex-grow border-t border-villa-border" />
            </div>

            {!otpSent ? (
              <form onSubmit={handleRequestOtp} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-villa-ink mb-1">Email address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-villa-muted absolute left-3 top-3.5" aria-hidden="true" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-h-11 pl-9 pr-3 py-2 rounded-xl border border-stone-300 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-maroon-600"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-11 py-2.5 rounded-xl bg-stone-900 text-white text-sm font-medium hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
                >
                  {loading ? 'Sending...' : 'Send 6-Digit Login Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-villa-ink mb-1">Your Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Jamie"
                    className="w-full min-h-11 px-3 py-2 rounded-xl border border-stone-300 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-maroon-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-villa-ink mb-1">6-Digit Code</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-villa-muted absolute left-3 top-3.5" aria-hidden="true" />
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="123456"
                      className="w-full min-h-11 pl-9 pr-3 py-2 rounded-xl border border-stone-300 text-base sm:text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-maroon-600"
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setOtpSent(false)}
                    className="px-4 min-h-11 rounded-xl border border-stone-300 text-sm text-villa-ink hover:bg-villa-subtle cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 min-h-11 py-2.5 rounded-xl bg-maroon-600 text-white text-sm font-medium hover:bg-maroon-700 disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? 'Verifying...' : 'Verify & Sign In'}
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {info && <p className="text-xs text-emerald-800 bg-emerald-50 p-2.5 rounded-xl">{info}</p>}
        {error && <p className="text-xs text-red-700 bg-red-50 p-2.5 rounded-xl">{error}</p>}
      </div>
    </div>
  );
}
