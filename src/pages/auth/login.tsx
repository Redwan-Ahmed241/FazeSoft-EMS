import { usePageTitle } from '../../utils/usePageTitle';
import { useState, FormEvent, ChangeEvent, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { Eye, EyeOff } from 'lucide-react';
import { BrandMark } from '../../components/common/BrandMark';
import { useAuth } from '../../context/AuthContext';

// ── Animation variants ────────────────────────────────────────

const heroContainer = {
  hidden: { opacity: 0 },
  show:   { opacity: 1, transition: { staggerChildren: 0.15, delayChildren: 0.2 } },
};
const heroItem = {
  hidden: { opacity: 0, y: 10 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
};

// ── Main Component ────────────────────────────────────────────

export default function Login() {
  usePageTitle('Sign in');
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isAuthenticated } = useAuth();

  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [form, setForm]       = useState({ email: '', password: '' });

  // Only follow in-app paths, so a crafted link cannot send people to another site.
  const requested = (location.state as { from?: string } | null)?.from;
  const destination = requested && requested.startsWith('/') && !requested.startsWith('//') ? requested : '/dashboard';

  useEffect(() => {
    if (isAuthenticated) navigate(destination, { replace: true });
  }, [isAuthenticated, navigate, destination]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setForm(p => ({ ...p, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.email || !form.password) {
      setError('Email and password are required'); return;
    }
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate(destination, { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', boxSizing: 'border-box',
    padding: '0 16px', height: '44px',
    background: 'var(--input-background)', border: '1px solid var(--border)', borderRadius: '12px',
    color: 'var(--foreground)', fontSize: '14px', outline: 'none',
  };

  return (
    <main className="auth-page">

      {/* ── Left: Hero + Video ── */}
      <div className="auth-hero">

        {/* Brand logo at the top */}
        <div style={{ position: 'relative', zIndex: 10, display: 'flex', alignItems: 'center', gap: '10px' }}>
          <BrandMark onHero />
        </div>

        {/* Hero content — staggered motion */}
        <motion.div
          variants={heroContainer} initial="hidden" animate="show"
          style={{ position: 'relative', zIndex: 10, maxWidth: '340px', display: 'flex', flexDirection: 'column', gap: '28px', margin: 'auto 0' }}
        >
          <motion.div variants={heroItem}>
            <h1 style={{ color: '#fff', fontSize: '36px', fontWeight: 500, letterSpacing: '-0.03em', margin: '0 0 12px', lineHeight: 1.1 }}>
              Every candidate,<br />one place.
            </h1>
            <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '14px', lineHeight: 1.6, margin: 0, maxWidth: '300px' }}>
              Post a job, review applicants, book interviews and keep employee records without switching tools.
            </p>
          </motion.div>

          {/* The stats and testimonial have been removed from here. */}
        </motion.div>
      </div>

      {/* ── Right: Login Form ── */}
      <div className="auth-form-panel">
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut', delay: 0.1 }}
          className="auth-form-inner"
        >
          {/* Mobile brand (visible only on small screens) */}
          <div className="auth-mobile-brand">
            <BrandMark />
          </div>

          {/* Header */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <h2 style={{ fontSize: '28px', fontWeight: 500, letterSpacing: '-0.03em', margin: 0, color: 'var(--foreground)' }}>
              Welcome back
            </h2>
            <p style={{ fontSize: '14px', color: 'var(--muted-foreground)', margin: 0 }}>
              Sign in to your workspace.
            </p>
          </div>

          {/* Error */}
          {error && (
            <div role="alert" style={{
              background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.30)',
              borderRadius: '12px', padding: '12px 16px', fontSize: '14px', color: 'var(--destructive)',
            }}>
              {error}
            </div>
          )}



          {/* Form */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

            {/* Email */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label htmlFor="email" style={{ fontSize: '13px', fontWeight: 500, color: 'var(--foreground)' }}>Email address</label>
              <input
                id="email" name="email" type="email" autoComplete="email" placeholder="you@company.com"
                value={form.email} onChange={handleChange} required
                style={inputStyle}
                onFocus={e => (e.target.style.boxShadow = '0 0 0 2px var(--background), 0 0 0 4px var(--foreground)')}
                onBlur={e => (e.target.style.boxShadow = 'none')}
              />
            </div>

            {/* Password */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label htmlFor="password" style={{ fontSize: '13px', fontWeight: 500, color: 'var(--foreground)' }}>Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="password" name="password" autoComplete="current-password" type={showPwd ? 'text' : 'password'} placeholder="Enter your password"
                  value={form.password} onChange={handleChange} required
                  style={{ ...inputStyle, paddingRight: '44px' }}
                  onFocus={e => (e.target.style.boxShadow = '0 0 0 2px var(--background), 0 0 0 4px var(--foreground)')}
                  onBlur={e => (e.target.style.boxShadow = 'none')}
                />
                <button type="button" onClick={() => setShowPwd(p => !p)} style={{
                  position: 'absolute', right: 0, top: 0, width: '44px', height: '44px',
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--muted-foreground)', padding: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
                  aria-label={showPwd ? 'Hide password' : 'Show password'} aria-pressed={showPwd}>
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>


            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%', height: '52px', marginTop: '8px',
                background: 'var(--primary)',
                color: 'var(--primary-foreground)', opacity: loading ? 0.7 : 1, border: 'none', borderRadius: '12px',
                fontSize: '15px', fontWeight: 600,
                cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'opacity 0.2s, transform 0.1s',
              }}
              onMouseEnter={e => { if (!loading) e.currentTarget.style.opacity = '0.9'; }}
              onMouseLeave={e => { e.currentTarget.style.opacity = '1'; }}
              onMouseDown={e => { e.currentTarget.style.transform = 'scale(0.98)'; }}
              onMouseUp={e => { e.currentTarget.style.transform = 'scale(1)'; }}
            >
              {loading ? 'Signing in…' : 'Sign In →'}
            </button>
          </form>

          {/* Footer */}
          <p style={{ textAlign: 'center', fontSize: '14px', color: 'var(--muted-foreground)', margin: 0 }}>
            Don't have an account?{' '}
            <Link to="/signup" style={{ color: 'var(--foreground)', fontWeight: 600, textDecoration: 'none' }}
              onMouseEnter={e => (e.currentTarget.style.opacity = '0.7')}
              onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
            >
              Create one free →
            </Link>
          </p>
        </motion.div>
      </div>
    </main>
  );
}