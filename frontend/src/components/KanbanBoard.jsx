import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Icon } from './Icons';

const STAGES = [
  { id: 'new', label: 'New Lead', color: '#6366f1', border: 'rgba(99, 102, 241, 0.2)' },
  { id: 'contacted', label: 'Contacted', color: '#0ea5e9', border: 'rgba(14, 165, 233, 0.2)' },
  { id: 'proposal', label: 'Proposal Sent', color: '#eab308', border: 'rgba(234, 179, 8, 0.2)' },
  { id: 'negotiation', label: 'Negotiation', color: '#f97316', border: 'rgba(249, 115, 22, 0.2)' },
  { id: 'won', label: 'Closed Won', color: '#10b981', border: 'rgba(16, 185, 129, 0.2)' },
  { id: 'lost', label: 'Closed Lost', color: '#ef4444', border: 'rgba(239, 68, 68, 0.2)' }
];

export const KanbanBoard = ({ setSelectedLeadId, onLeadUpdated }) => {
  const { apiFetch, user } = useAuth();
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchLeads = async () => {
    try {
      setLoading(true);
      const data = await apiFetch('/leads');
      setLeads(data);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to fetch leads list');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, []);

  const moveStage = async (leadId, currentStage, direction) => {
    const currentIdx = STAGES.findIndex(s => s.id === currentStage);
    const newIdx = currentIdx + direction;
    if (newIdx < 0 || newIdx >= STAGES.length) return;

    const newStage = STAGES[newIdx].id;

    try {
      // Optimistically update local state
      setLeads(prev => prev.map(l => l.id === leadId || l._id === leadId ? { ...l, stage: newStage } : l));

      // Make API Call
      await apiFetch(`/leads/${leadId}`, {
        method: 'PUT',
        body: JSON.stringify({ stage: newStage })
      });

      if (onLeadUpdated) onLeadUpdated();
    } catch (err) {
      console.error(err);
      // Revert on error
      fetchLeads();
    }
  };

  // Helper to format currency
  const formatCurrency = (val) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(val);
  };

  if (loading && leads.length === 0) {
    return (
      <div className="dashboard-loading">
        <div className="spinner"></div>
        <p>Loading Kanban sales pipeline...</p>
      </div>
    );
  }

  return (
    <div className="kanban-view">
      <div className="kanban-header">
        <div>
          <h1>Sales Pipeline</h1>
          <p className="subtitle">Visual tracking of deal stages & values</p>
        </div>
      </div>

      {error && (
        <div className="auth-error">
          <span>{error}</span>
        </div>
      )}

      <div className="kanban-grid">
        {STAGES.map((column) => {
          const columnLeads = leads.filter(l => l.stage === column.id);
          const totalValue = columnLeads.reduce((sum, l) => sum + (l.value || 0), 0);

          return (
            <div key={column.id} className="kanban-column glass-panel" style={{ borderTop: `4px solid ${column.color}` }}>
              <div className="column-header">
                <div className="column-title-wrap">
                  <span className="column-dot" style={{ backgroundColor: column.color }}></span>
                  <h3>{column.label}</h3>
                  <span className="column-count">{columnLeads.length}</span>
                </div>
                <div className="column-value">{formatCurrency(totalValue)}</div>
              </div>

              <div className="column-cards-list">
                {columnLeads.length === 0 ? (
                  <div className="column-empty">
                    <span>No Deals</span>
                  </div>
                ) : (
                  columnLeads.map((lead) => {
                    const leadId = lead.id || lead._id;
                    const canMoveLeft = STAGES.findIndex(s => s.id === lead.stage) > 0;
                    const canMoveRight = STAGES.findIndex(s => s.id === lead.stage) < STAGES.length - 1;

                    return (
                      <div key={leadId} className="kanban-card glass-panel">
                        <div className="card-header" onClick={() => setSelectedLeadId(leadId)}>
                          <h4 className="card-lead-name">{lead.name}</h4>
                          <span className="card-lead-company">{lead.company}</span>
                        </div>

                        <div className="card-body" onClick={() => setSelectedLeadId(leadId)}>
                          <div className="card-value">{formatCurrency(lead.value)}</div>
                          <div className="card-assigned">
                            <Icon name="user" size={14} className="assigned-icon" />
                            <span>{lead.assignedTo?.name || 'Unassigned'}</span>
                          </div>
                        </div>

                        <div className="card-footer">
                          <button
                            type="button"
                            className="card-arrow-btn"
                            disabled={!canMoveLeft}
                            onClick={() => moveStage(leadId, lead.stage, -1)}
                            title="Move to previous stage"
                          >
                            <Icon name="chevronLeft" size={16} />
                          </button>
                          
                          <span className="card-stage-name">{column.label}</span>
                          
                          <button
                            type="button"
                            className="card-arrow-btn"
                            disabled={!canMoveRight}
                            onClick={() => moveStage(leadId, lead.stage, 1)}
                            title="Move to next stage"
                          >
                            <Icon name="chevronRight" size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
