import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Icon } from './Icons';

export const Login = () => {
  const { login, error: authError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) return;
    
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = async (quickEmail, quickPassword) => {
    setError(null);
    setLoading(true);
    try {
      await login(quickEmail, quickPassword);
    } catch (err) {
      setError(err.message || 'Quick login failed');
    } finally {
      setLoading(false);
    }
  };

  const demoUsers = [
    {
      name: 'Sarah Connor',
      role: 'Admin',
      email: 'admin@crm.com',
      password: 'admin123',
      color: 'var(--accent-admin)',
      icon: 'user'
    },
    {
      name: 'Michael Scott',
      role: 'Manager',
      email: 'manager@crm.com',
      password: 'manager123',
      color: 'var(--accent-manager)',
      icon: 'user'
    },
    {
      name: 'Alice Johnson',
      role: 'Sales Rep',
      email: 'alice@crm.com',
      password: 'rep123',
      color: 'var(--accent-rep)',
      icon: 'user'
    },
    {
      name: 'Bob Smith',
      role: 'Sales Rep',
      email: 'bob@crm.com',
      password: 'rep123',
      color: 'var(--accent-rep)',
      icon: 'user'
    }
  ];

  return (
    <div className="login-container">
      <div className="login-card glass-panel">
        <div className="login-header">
          <div className="login-logo">
            <Icon name="pipeline" size={32} className="logo-icon" />
            <h2>Enterprise CRM</h2>
          </div>
          <p className="login-subtitle">Sales pipeline & relationship platform</p>
        </div>

        {error && (
          <div className="auth-error">
            <Icon name="close" size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="email">Work Email</label>
            <div className="input-with-icon">
              <Icon name="email" size={18} className="input-icon" />
              <input
                id="email"
                type="email"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <div className="input-with-icon">
              <Icon name="note" size={18} className="input-icon" />
              <input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <button type="submit" className="login-btn btn-primary" disabled={loading}>
            {loading ? 'Signing In...' : 'Sign In'}
            <Icon name="chevronRight" size={18} />
          </button>
        </form>

        <div className="divider">
          <span>Quick Access for Evaluation</span>
        </div>

        <div className="demo-accounts-grid">
          {demoUsers.map((u, i) => (
            <button
              key={i}
              type="button"
              className="demo-card"
              onClick={() => handleQuickLogin(u.email, u.password)}
              style={{ '--role-color': u.color }}
            >
              <div className="demo-card-header">
                <span className="demo-role" style={{ backgroundColor: u.color }}>{u.role}</span>
                <span className="demo-name">{u.name}</span>
              </div>
              <div className="demo-card-email">{u.email}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
