import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, User, Mail, Phone, Lock, AlertCircle, Eye, EyeOff, UserPlus, CheckCircle2 } from 'lucide-react';

const Register = () => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!name.trim()) {
      setError('Please enter your candidate full name');
      return;
    }

    if (!phone.trim()) {
      setError('Please enter your mobile / phone number');
      return;
    }

    if (!email.trim()) {
      setError('Please enter a valid candidate email address');
      return;
    }

    if (password.length < 4) {
      setError('Password must be at least 4 characters long');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);

    try {
      const registeredUser = await register(name.trim(), phone.trim(), email.trim(), password);
      setSuccessMsg('Candidate registration saved to backend database! You can now sign in.');

      setTimeout(() => {
        const pendingToken = sessionStorage.getItem('pending_exam_token');
        if (pendingToken && registeredUser.role === 'student') {
          sessionStorage.removeItem('pending_exam_token');
          navigate(`/exam/share/${pendingToken}`);
        } else {
          navigate('/student/dashboard');
        }
      }, 1200);
    } catch (err) {
      setError(err.message || 'Candidate registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen" style={{ position: 'relative', overflow: 'hidden' }}>
      <div className="ambient-bg-orb" style={{ top: '-10%', right: '-10%', width: '380px', height: '380px', background: '#10b981' }} />
      <div className="ambient-bg-orb" style={{ bottom: '-10%', left: '-10%', width: '350px', height: '350px', background: '#4f46e5', animationDelay: '-4s' }} />
      <div className="login-card" style={{ maxWidth: '450px', zIndex: 2, position: 'relative' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div className="brand-icon" style={{ width: '56px', height: '56px', margin: '0 auto 1rem', fontSize: '1.5rem', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }}>
            <UserPlus size={30} color="#ffffff" />
          </div>
          <h1 style={{ fontSize: '1.65rem', fontWeight: 800 }}>Candidate Registration</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.25rem' }}>
            First step: Register your candidate account to unlock assessment access
          </p>
        </div>

        {successMsg && (
          <div style={{
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid #10b981',
            color: '#059669',
            padding: '0.75rem 1rem',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.9rem',
            fontWeight: 600
          }}>
            <CheckCircle2 size={20} className="animate-checkmark-pop" color="#059669" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && (
          <div style={{
            background: 'var(--accent-danger-bg)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#ef4444',
            padding: '0.75rem 1rem',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.9rem'
          }}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleRegister}>
          <div className="form-group">
            <label className="form-label">Candidate Full Name</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Rahul Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Mobile / Phone Number</label>
            <input
              type="tel"
              className="form-input"
              placeholder="e.g. 9876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Candidate Email Address</label>
            <input
              type="email"
              className="form-input"
              placeholder="candidate@gmail.com"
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
                placeholder="At least 4 characters"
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

          <div className="form-group">
            <label className="form-label">Confirm Password</label>
            <input
              type={showPassword ? 'text' : 'password'}
              className="form-input"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.75rem', padding: '0.85rem' }} disabled={loading}>
            {loading ? 'Saving Candidate Registration...' : 'Register Candidate Account'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-color)' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Already registered your candidate account?{' '}
            <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'none' }}>
              Sign In Here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Register;
