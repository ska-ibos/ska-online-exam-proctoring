import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, AlertCircle, Eye, EyeOff, ShieldAlert } from 'lucide-react';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [securityNotice, setSecurityNotice] = useState(null);

  const { login, user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    try {
      const storedNotice = sessionStorage.getItem('security_violation_notice');
      if (storedNotice) {
        setSecurityNotice(JSON.parse(storedNotice));
      }
    } catch (e) {}
  }, []);

  const handleLoginSuccess = (loggedUser) => {
    sessionStorage.removeItem('security_violation_notice');
    const pendingToken = sessionStorage.getItem('pending_exam_token');
    if (pendingToken && loggedUser.role === 'student') {
      sessionStorage.removeItem('pending_exam_token');
      navigate(`/exam/share/${pendingToken}`);
    } else if (loggedUser.role === 'admin') {
      navigate('/admin/dashboard');
    } else {
      navigate('/student/dashboard');
    }
  };

  const handleLogin = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const loggedUser = await login(email.trim(), password);
      handleLoginSuccess(loggedUser);
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen" style={{ position: 'relative', overflow: 'hidden' }}>
      <div className="ambient-bg-orb" style={{ top: '-10%', left: '-10%', width: '350px', height: '350px', background: '#4f46e5' }} />
      <div className="ambient-bg-orb" style={{ bottom: '-10%', right: '-10%', width: '380px', height: '380px', background: '#0284c7', animationDelay: '-4s' }} />
      <div className="login-card" style={{ zIndex: 2, position: 'relative' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div className="brand-icon" style={{ width: '56px', height: '56px', margin: '0 auto 1rem', fontSize: '1.5rem' }}>
            <ShieldCheck size={32} />
          </div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>SmartTest</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
            Proctored Online Examination System
          </p>
        </div>

        {/* Active Session Status Bar if already logged in */}
        {user && (
          <div style={{
            background: 'rgba(79, 70, 229, 0.08)',
            border: '1px solid rgba(79, 70, 229, 0.25)',
            padding: '0.85rem 1rem',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '1.25rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.85rem'
          }}>
            <div>
              Signed in as: <strong>{user.email}</strong> ({user.role})
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-primary" style={{ padding: '0.25rem 0.65rem', fontSize: '0.785rem' }} onClick={() => navigate(user.role === 'admin' ? '/admin/dashboard' : '/student/dashboard')}>
                Go to Dashboard
              </button>
              <button className="btn btn-secondary" style={{ padding: '0.25rem 0.65rem', fontSize: '0.785rem' }} onClick={logout}>
                Sign Out
              </button>
            </div>
          </div>
        )}

        {/* Security Violation Alert Banner */}
        {securityNotice && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.12)',
            border: '1.5px solid #dc2626',
            color: '#dc2626',
            padding: '1rem 1.15rem',
            borderRadius: 'var(--radius-md)',
            marginBottom: '1.5rem',
            fontSize: '0.875rem',
            lineHeight: '1.5'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 800, fontSize: '0.95rem', marginBottom: '0.35rem' }}>
              <ShieldAlert size={20} color="#dc2626" />
              <span>SECURITY STRIKE DETECTED!</span>
            </div>
            <p style={{ margin: 0 }}>
              {securityNotice.terminated
                ? `🚨 You attempted to switch windows or exit full-screen (${securityNotice.violationsCount}/${securityNotice.maxViolations} Strikes). Your exam has been TERMINATED for cheating!`
                : `⚠️ STRIKE ${securityNotice.violationsCount} of ${securityNotice.maxViolations} Recorded! You exited full-screen or switched windows. You have been logged out as a security measure. Please sign in again to continue.`}
            </p>
          </div>
        )}

        {error && (
          <div style={{
            background: 'var(--accent-danger-bg)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#ef4444',
            padding: '0.85rem 1rem',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '1.25rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
            fontSize: '0.9rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
            {error.toLowerCase().includes('register') && (
              <button
                className="btn btn-primary"
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', alignSelf: 'flex-start', background: '#dc2626' }}
                onClick={() => navigate('/register')}
              >
                Go to Registration Page →
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label className="form-label">Candidate Email Address or Mobile Number</label>
            <input
              type="text"
              className="form-input"
              placeholder="candidate@gmail.com or 9876543210"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                className="form-input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                style={{ paddingRight: '2.5rem' }}
              />
              <button
                type="button"
                style={{
                  position: 'absolute',
                  right: '0.75rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer'
                }}
                onClick={() => setShowPassword(!showPassword)}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }} disabled={loading}>
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>

        {/* 1-Click Instant Login Buttons */}
        <div style={{ marginTop: '1.25rem', display: 'flex', gap: '0.6rem' }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 1, fontSize: '0.825rem', padding: '0.65rem 0.5rem', justifyContent: 'center', background: 'var(--primary)' }}
            disabled={loading}
            onClick={async () => {
              setEmail('student@exam.com');
              setPassword('student123');
              setError('');
              setLoading(true);
              try {
                const loggedUser = await login('student@exam.com', 'student123');
                handleLoginSuccess(loggedUser);
              } catch (err) {
                setError(err.message || 'Login failed');
              } finally {
                setLoading(false);
              }
            }}
          >
            Instant Candidate Login
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ flex: 1, fontSize: '0.825rem', padding: '0.65rem 0.5rem', justifyContent: 'center' }}
            disabled={loading}
            onClick={async () => {
              setEmail('admin@exam.com');
              setPassword('admin123');
              setError('');
              setLoading(true);
              try {
                const loggedUser = await login('admin@exam.com', 'admin123');
                handleLoginSuccess(loggedUser);
              } catch (err) {
                setError(err.message || 'Login failed');
              } finally {
                setLoading(false);
              }
            }}
          >
            Instant Admin HR Login
          </button>
        </div>

        <div style={{ textAlign: 'center', marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-color)' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            New Candidate / Applicant?{' '}
            <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}>
              Register Candidate Account First
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;

