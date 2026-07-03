import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Login } from './components/Login';
import { Dashboard } from './components/Dashboard';
import { KanbanBoard } from './components/KanbanBoard';
import { LeadDetail } from './components/LeadDetail';
import { Icon } from './components/Icons';
import './App.css';

const AppContent = () => {
  const { user, logout, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedLeadId, setSelectedLeadId] = useState(null);
  
  // Dashboard metrics refresh trigger
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const handleLeadUpdated = () => {
    setRefreshTrigger(prev => prev + 1);
  };

  if (loading) {
    return (
      <div className="app-init-loading">
        <div className="spinner"></div>
        <h2>Enterprise CRM Platform</h2>
        <p>Verifying secure session tokens...</p>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  // Role details metadata
  const roleStyles = {
    admin: { label: 'Admin', color: 'var(--accent-admin)' },
    manager: { label: 'Sales Manager', color: 'var(--accent-manager)' },
    rep: { label: 'Sales Rep', color: 'var(--accent-rep)' }
  };
  const userRoleMeta = roleStyles[user.role] || { label: user.role, color: 'var(--text-muted)' };

  return (
    <div className="app-shell">
      {/* Sidebar Navigation */}
      <aside className="app-sidebar glass-panel">
        <div className="sidebar-brand">
          <Icon name="pipeline" size={26} className="brand-logo" />
          <span>Enterprise CRM</span>
        </div>

        {/* User Card */}
        <div className="sidebar-user-card">
          <div className="user-avatar" style={{ border: `2px solid ${userRoleMeta.color}` }}>
            <Icon name="user" size={18} />
          </div>
          <div className="user-meta">
            <span className="user-name">{user.name}</span>
            <span className="user-role-badge" style={{ backgroundColor: userRoleMeta.color }}>
              {userRoleMeta.label}
            </span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <button
            type="button"
            className={`nav-link ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <Icon name="dashboard" size={20} />
            <span>Dashboard</span>
          </button>
          
          <button
            type="button"
            className={`nav-link ${activeTab === 'pipeline' ? 'active' : ''}`}
            onClick={() => setActiveTab('pipeline')}
          >
            <Icon name="pipeline" size={20} />
            <span>Sales Pipeline</span>
          </button>

          <button
            type="button"
            className={`nav-link ${activeTab === 'leads' ? 'active' : ''}`}
            onClick={() => setActiveTab('leads')}
          >
            <Icon name="leads" size={20} />
            <span>Manage Leads</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="logout-btn" onClick={logout}>
            <Icon name="logout" size={18} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="app-main-content">
        {activeTab === 'dashboard' && (
          <Dashboard 
            key={refreshTrigger} // Force re-render/re-fetch on updates
            setActiveTab={setActiveTab} 
            setSelectedLeadId={setSelectedLeadId} 
          />
        )}
        
        {activeTab === 'pipeline' && (
          <KanbanBoard 
            setSelectedLeadId={(id) => {
              setSelectedLeadId(id);
              setActiveTab('leads'); // jump to leads view showing detailed card
            }}
            onLeadUpdated={handleLeadUpdated}
          />
        )}

        {activeTab === 'leads' && (
          <LeadDetail 
            selectedLeadId={selectedLeadId} 
            setSelectedLeadId={setSelectedLeadId}
            onLeadUpdated={handleLeadUpdated}
          />
        )}
      </main>
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
