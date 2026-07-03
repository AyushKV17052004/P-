import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Icon } from './Icons';

export const Dashboard = ({ setActiveTab, setSelectedLeadId }) => {
  const { apiFetch, user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        const res = await apiFetch('/analytics');
        setData(res);
      } catch (err) {
        console.error(err);
        setError(err.message || 'Failed to load analytics dashboard');
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="spinner"></div>
        <p>Analyzing pipelines and aggregating metrics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard-error glass-panel">
        <Icon name="close" size={48} className="error-icon" />
        <h3>Dashboard Error</h3>
        <p>{error}</p>
      </div>
    );
  }

  const { summary, stageDistribution, repPerformance, recentActivities } = data;

  // Format currency
  const formatCurrency = (val) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(val);
  };

  // Stage labeling and coloring mapping
  const stageMeta = {
    new: { label: 'New', color: '#6366f1', gradient: 'linear-gradient(135deg, #818cf8, #6366f1)' },
    contacted: { label: 'Contacted', color: '#0ea5e9', gradient: 'linear-gradient(135deg, #38bdf8, #0ea5e9)' },
    proposal: { label: 'Proposal', color: '#eab308', gradient: 'linear-gradient(135deg, #fef08a, #eab308)' },
    negotiation: { label: 'Negotiating', color: '#f97316', gradient: 'linear-gradient(135deg, #ffedd5, #f97316)' },
    won: { label: 'Closed Won', color: '#10b981', gradient: 'linear-gradient(135deg, #34d399, #10b981)' },
    lost: { label: 'Closed Lost', color: '#ef4444', gradient: 'linear-gradient(135deg, #fca5a5, #ef4444)' }
  };

  // Find max lead count in stages to scale bars
  const maxStageCount = Math.max(...Object.values(stageDistribution), 1);

  // Activity type icon mapping
  const activityIconMeta = {
    call: { name: 'call', class: 'act-call' },
    email: { name: 'email', class: 'act-email' },
    meeting: { name: 'meeting', class: 'act-meeting' },
    note: { name: 'note', class: 'act-note' }
  };

  return (
    <div className="dashboard-view">
      <div className="dashboard-header">
        <div>
          <h1>Sales Dashboard</h1>
          <p className="subtitle">Real-time performance analytics for {user.name} ({user.role})</p>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="kpi-grid">
        <div className="kpi-card glass-panel">
          <div className="kpi-icon-wrap won">
            <Icon name="dollar" size={24} />
          </div>
          <div className="kpi-content">
            <span className="kpi-title">Closed Won Revenue</span>
            <span className="kpi-value">{formatCurrency(summary.totalSales)}</span>
            <span className="kpi-trend positive">
              <Icon name="check" size={14} /> {summary.wonLeadsCount} deals won
            </span>
          </div>
        </div>

        <div className="kpi-card glass-panel">
          <div className="kpi-icon-wrap pipeline">
            <Icon name="pipeline" size={24} />
          </div>
          <div className="kpi-content">
            <span className="kpi-title">Active Pipeline</span>
            <span className="kpi-value">{formatCurrency(summary.pipelineValue)}</span>
            <span className="kpi-trend active">
              {summary.activeLeadsCount} deals in progress
            </span>
          </div>
        </div>

        <div className="kpi-card glass-panel">
          <div className="kpi-icon-wrap leads">
            <Icon name="leads" size={24} />
          </div>
          <div className="kpi-content">
            <span className="kpi-title">Total Managed Leads</span>
            <span className="kpi-value">{summary.totalLeadsCount}</span>
            <span className="kpi-trend">
              Active, Won & Lost deals
            </span>
          </div>
        </div>

        <div className="kpi-card glass-panel">
          <div className="kpi-icon-wrap win-rate">
            <Icon name="check" size={24} />
          </div>
          <div className="kpi-content">
            <span className="kpi-title">Conversion Win Rate</span>
            <span className="kpi-value">{summary.conversionRate}%</span>
            <div className="kpi-progress-bar">
              <div 
                className="kpi-progress-fill" 
                style={{ width: `${summary.conversionRate}%` }}
              ></div>
            </div>
          </div>
        </div>
      </div>

      {/* Dashboard Analytics Content */}
      <div className="dashboard-charts-layout">
        
        {/* Stage Distribution Chart */}
        <div className="chart-card glass-panel">
          <h3>Lead Stages Distribution</h3>
          <p className="chart-subtitle">Volume of deals across sales cycles</p>
          
          <div className="stage-chart-list">
            {Object.entries(stageDistribution).map(([stage, count]) => {
              const meta = stageMeta[stage];
              const pct = Math.round((count / maxStageCount) * 100);
              return (
                <div key={stage} className="stage-chart-row">
                  <div className="stage-row-label">
                    <span>{meta.label}</span>
                    <strong className="count-tag">{count}</strong>
                  </div>
                  <div className="stage-row-track">
                    <div 
                      className="stage-row-fill" 
                      style={{ 
                        width: `${pct || 4}%`,
                        backgroundColor: meta.color,
                        background: meta.gradient,
                        boxShadow: `0 0 10px ${meta.color}33`
                      }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Rep Leaderboard (Only shown for Admin & Manager) */}
        {user.role !== 'rep' && (
          <div className="chart-card glass-panel">
            <h3>Sales Leaderboard</h3>
            <p className="chart-subtitle">Revenue and active pipelines by representative</p>
            
            <div className="leaderboard-list">
              {repPerformance.length === 0 ? (
                <p className="empty-state">No representative performance logs recorded.</p>
              ) : (
                repPerformance.map((rep, idx) => (
                  <div key={rep.id} className="leaderboard-row">
                    <div className="leaderboard-rank">
                      <span>#{idx + 1}</span>
                    </div>
                    <div className="leaderboard-details">
                      <div className="leaderboard-user">
                        <strong>{rep.name}</strong>
                        <span className="rep-role">{rep.role}</span>
                      </div>
                      <div className="leaderboard-stats">
                        <div className="stat-group">
                          <span className="stat-label">Won Sales</span>
                          <strong className="text-won">{formatCurrency(rep.totalSales)}</strong>
                        </div>
                        <div className="stat-group">
                          <span className="stat-label">Active Deals</span>
                          <strong>{rep.activeDealsCount}</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Recent Activities Section */}
      <div className="recent-activities-section glass-panel">
        <div className="section-title-bar">
          <h3>Recent CRM Activities Feed</h3>
          <p className="chart-subtitle">Real-time updates across leads and timelines</p>
        </div>

        <div className="activities-timeline">
          {recentActivities.length === 0 ? (
            <div className="empty-state">
              <Icon name="activity" size={32} />
              <p>No activity logs found. Start editing leads or posting activity logs.</p>
            </div>
          ) : (
            recentActivities.map((act) => {
              const meta = activityIconMeta[act.type] || activityIconMeta.note;
              const date = new Date(act.createdAt).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              });
              
              return (
                <div key={act.id} className="activity-timeline-item">
                  <div className={`activity-icon-bubble ${meta.class}`}>
                    <Icon name={meta.name} size={16} />
                  </div>
                  <div className="activity-timeline-content">
                    <div className="activity-item-header">
                      <span 
                        className="activity-lead-link" 
                        onClick={() => {
                          setSelectedLeadId(act.leadId);
                          setActiveTab('leads');
                        }}
                      >
                        {act.leadName}
                      </span>
                      <span className="activity-time">{date}</span>
                    </div>
                    <p className="activity-desc">{act.description}</p>
                    <span className="activity-author">
                      logged by <strong>{act.createdBy?.name || 'System'}</strong> ({act.createdBy?.role || 'user'})
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
