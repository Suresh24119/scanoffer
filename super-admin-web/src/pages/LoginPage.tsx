import { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, QrCode, User, X } from 'lucide-react';
import { useAdminLogin, useAdminSetup } from '../hooks/useAdmin';
import type { AdminUser } from '../types/admin';

interface LoginPageProps {
  needsSetup: boolean;
  onSuccess: (admin: AdminUser) => void;
}

export default function LoginPage({ needsSetup, onSuccess }: LoginPageProps) {
  const [setupMode, setSetupMode] = useState(needsSetup);
  const [fullName, setFullName] = useState('Super Admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const loginMutation = useAdminLogin();
  const setupMutation = useAdminSetup();

  const isSetup = needsSetup && setupMode;
  const submitting = loginMutation.isPending || setupMutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = isSetup
        ? await setupMutation.mutateAsync({ full_name: fullName, email, password })
        : await loginMutation.mutateAsync({ email, password });
      onSuccess(res.admin);
    } catch (err: any) {
      setError(err?.message || 'Authentication failed');
    }
  };

  return (
    <div className="login-page">
      <div className="login-split-card">
        {/* Left Visual Hero Panel */}
        <div className="login-visual-panel">
          <div className="login-visual-content">
            <div className="login-visual-badge">
              <QrCode size={18} />
              <span>Platform Control</span>
            </div>
            <h2 className="login-visual-title">ScanOffer Admin</h2>
            <p className="login-visual-subtitle">
              Real-time merchant oversight, dynamic QR analytics, and secure platform governance in one place.
            </p>
          </div>

          <svg
            className="login-visual-scene"
            viewBox="0 0 520 320"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="hillBack" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#162d4a" stopOpacity="0.7" />
                <stop offset="1" stopColor="#0f172a" stopOpacity="0.92" />
              </linearGradient>
              <linearGradient id="hillFront" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#10b981" stopOpacity="0.88" />
                <stop offset="1" stopColor="#065f46" stopOpacity="0.98" />
              </linearGradient>
            </defs>
            <circle cx="400" cy="72" r="46" fill="#ffffff" fillOpacity="0.14" />
            <circle cx="400" cy="72" r="28" fill="#ffffff" fillOpacity="0.22" />
            <path d="M0 240L125 145L245 220L375 130L520 235V320H0V240Z" fill="url(#hillBack)" />
            <path d="M0 265L160 190L295 250L420 185L520 250V320H0V265Z" fill="url(#hillFront)" />
            <rect x="208" y="138" width="104" height="104" rx="18" fill="#ffffff" fillOpacity="0.16" stroke="#ffffff" strokeOpacity="0.35" />
            <rect x="228" y="158" width="24" height="24" rx="5" fill="#ffffff" fillOpacity="0.9" />
            <rect x="268" y="158" width="24" height="24" rx="5" fill="#ffffff" fillOpacity="0.9" />
            <rect x="228" y="198" width="24" height="24" rx="5" fill="#ffffff" fillOpacity="0.9" />
            <rect x="268" y="198" width="10" height="10" rx="2" fill="#6ee7b7" />
            <rect x="282" y="212" width="10" height="10" rx="2" fill="#ffffff" fillOpacity="0.9" />
          </svg>
        </div>

        {/* Right White Form Panel */}
        <div className="login-form-panel">
          <div className="login-sky-accent" aria-hidden="true">
            <svg width="110" height="52" viewBox="0 0 110 52" fill="none">
              <path
                d="M12 34C38 14 72 10 106 24"
                stroke="#34d399"
                strokeWidth="2"
                strokeDasharray="4 4"
              />
              <path
                d="M14 29L26 24L20 36L18 31L14 29Z"
                fill="#059669"
              />
            </svg>
          </div>

          <form className="login-form-inner" onSubmit={handleSubmit}>
            <div className="login-welcome-header">
              <h1 className="login-welcome-title">{isSetup ? 'Setup Admin' : 'Welcome'}</h1>
              <p className="login-welcome-sub">
                {isSetup ? 'Create initial Super Admin account' : 'Login with Email or Username'}
              </p>
            </div>

            {isSetup ? (
              <div className="outlined-field">
                <label className="outlined-label" htmlFor="login-fullname">Full Name</label>
                <div className="outlined-box">
                  <User size={16} className="outlined-icon" />
                  <input
                    id="login-fullname"
                    className="outlined-input"
                    placeholder="Super Admin"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
              </div>
            ) : null}

            <div className="outlined-field">
              <label className="outlined-label" htmlFor="login-email">
                {isSetup ? 'Email Id' : 'Email Id / Username'}
              </label>
              <div className="outlined-box">
                <Mail size={16} className="outlined-icon" />
                <input
                  id="login-email"
                  className="outlined-input"
                  type={isSetup ? 'email' : 'text'}
                  placeholder="admin@scanoffer.app"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                {email ? (
                  <button
                    type="button"
                    className="outlined-action"
                    onClick={() => setEmail('')}
                    aria-label="Clear input"
                  >
                    <X size={14} />
                  </button>
                ) : null}
              </div>
            </div>

            <div className="outlined-field">
              <label className="outlined-label" htmlFor="login-password">Password</label>
              <div className="outlined-box">
                <Lock size={16} className="outlined-icon" />
                <input
                  id="login-password"
                  className="outlined-input"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="outlined-action"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {needsSetup ? (
              <div className="login-helper-row">
                <button
                  type="button"
                  className="login-link-btn"
                  onClick={() => {
                    setSetupMode((v) => !v);
                    setError('');
                  }}
                >
                  {isSetup ? 'Already initialized? Sign In' : 'Need initial setup?'}
                </button>
              </div>
            ) : null}

            {error ? <div className="login-error-box">{error}</div> : null}

            <button type="submit" className="login-primary-cta" disabled={submitting}>
              {submitting ? 'SIGNING IN...' : isSetup ? 'CREATE ADMIN' : 'LOGIN'}
            </button>
          </form>

          {/* Bottom skyline / QR silhouette accent */}
          <svg
            className="login-bottom-skyline"
            viewBox="0 0 460 56"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M12 56V32H26V22H40V32H54V56H12ZM68 56V26H82V14H92V26H104V56H68ZM364 56V20H384V10H398V20H412V56H364ZM420 56V28H448V56H420Z"
              fill="#059669"
              fillOpacity="0.86"
            />
            <rect x="20" y="38" width="6" height="8" fill="#ffffff" />
            <rect x="38" y="38" width="6" height="8" fill="#ffffff" />
            <rect x="78" y="32" width="6" height="8" fill="#ffffff" />
            <rect x="376" y="28" width="8" height="10" fill="#ffffff" />
            <rect x="392" y="28" width="8" height="10" fill="#ffffff" />
          </svg>
        </div>
      </div>
    </div>
  );
}
