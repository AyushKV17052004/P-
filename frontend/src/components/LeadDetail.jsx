import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Icon } from './Icons';

export const LeadDetail = ({ selectedLeadId, setSelectedLeadId, onLeadUpdated }) => {
  const { apiFetch, user } = useAuth();
  
  // Leads List State
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Search & Filters
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');

  // Selected Lead State
  const [leadDetail, setLeadDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [users, setUsers] = useState([]);

  // Log Activity Form State
  const [actType, setActType] = useState('note');
  const [actDesc, setActDesc] = useState('');
  const [actSubmitting, setActSubmitting] = useState(false);

  // Edit Lead Form State
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editValue, setEditValue] = useState(0);
  const [editStage, setEditStage] = useState('new');
  const [editAssignedTo, setEditAssignedTo] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);

  // Add Lead Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newValue, setNewValue] = useState(0);
  const [newStage, setNewStage] = useState('new');
  const [newAssignedTo, setNewAssignedTo] = useState('');
  const [newSubmitting, setNewSubmitting] = useState(false);

  // Fetch Leads List
  const fetchLeads = async () => {
    try {
      setLoading(true);
      const data = await apiFetch('/leads');
      setLeads(data);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to fetch leads');
    } finally {
      setLoading(false);
    }
  };

  // Fetch Users (for dropdowns)
  const fetchUsers = async () => {
    try {
      const data = await apiFetch('/auth/users');
      setUsers(data);
    } catch (err) {
      console.error('Failed to load users:', err);
    }
  };

  useEffect(() => {
    fetchLeads();
    fetchUsers();
  }, []);

  // Fetch Single Lead Details (when selectedLeadId changes)
  useEffect(() => {
    const fetchDetail = async () => {
      if (!selectedLeadId) {
        setLeadDetail(null);
        return;
      }

      try {
        setDetailLoading(true);
        const data = await apiFetch(`/leads/${selectedLeadId}`);
        setLeadDetail(data);
        
        // Initialize Edit Form
        setEditName(data.name || '');
        setEditCompany(data.company || '');
        setEditEmail(data.email || '');
        setEditPhone(data.phone || '');
        setEditValue(data.value || 0);
        setEditStage(data.stage || 'new');
        setEditAssignedTo(data.assignedTo?.id || data.assignedTo || '');
        setIsEditing(false);
      } catch (err) {
        console.error(err);
        alert(err.message || 'Failed to fetch lead details');
        setSelectedLeadId(null);
      } finally {
        setDetailLoading(false);
      }
    };

    fetchDetail();
  }, [selectedLeadId]);

  // Log Activity Submission
  const handleLogActivity = async (e) => {
    e.preventDefault();
    if (!actDesc.trim() || !selectedLeadId) return;

    try {
      setActSubmitting(true);
      const newAct = await apiFetch(`/leads/${selectedLeadId}/activities`, {
        method: 'POST',
        body: JSON.stringify({ type: actType, description: actDesc })
      });

      // Update detail timeline state
      setLeadDetail(prev => ({
        ...prev,
        activities: [newAct, ...(prev.activities || [])]
      }));
      setActDesc('');
      if (onLeadUpdated) onLeadUpdated();
    } catch (err) {
      alert(err.message || 'Failed to log activity');
    } finally {
      setActSubmitting(false);
    }
  };

  // Edit Lead Submission
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editName || !editCompany || !selectedLeadId) return;

    try {
      setEditSubmitting(true);
      const updated = await apiFetch(`/leads/${selectedLeadId}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editName,
          company: editCompany,
          email: editEmail,
          phone: editPhone,
          value: Number(editValue),
          stage: editStage,
          assignedTo: editAssignedTo
        })
      });

      setLeadDetail(prev => ({
        ...prev,
        ...updated,
        activities: prev.activities // preserve activity logs
      }));

      // Update lead item in list
      setLeads(prev => prev.map(l => l.id === selectedLeadId || l._id === selectedLeadId ? { ...l, ...updated } : l));
      setIsEditing(false);
      
      // Trigger analytics refresh in dashboard
      if (onLeadUpdated) onLeadUpdated();
      
      // Refresh lead details to pull in any system-generated activities
      const refreshed = await apiFetch(`/leads/${selectedLeadId}`);
      setLeadDetail(refreshed);
    } catch (err) {
      alert(err.message || 'Failed to update lead');
    } finally {
      setEditSubmitting(false);
    }
  };

  // Create Lead Submission
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!newName || !newCompany) return;

    try {
      setNewSubmitting(true);
      const created = await apiFetch('/leads', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          company: newCompany,
          email: newEmail,
          phone: newPhone,
          value: Number(newValue),
          stage: newStage,
          assignedTo: newAssignedTo || user.id
        })
      });

      setLeads(prev => [created, ...prev]);
      setSelectedLeadId(created.id || created._id);
      
      // Clear Form & Close Modal
      setNewName('');
      setNewCompany('');
      setNewEmail('');
      setNewPhone('');
      setNewValue(0);
      setNewStage('new');
      setNewAssignedTo('');
      setShowAddModal(false);
      
      if (onLeadUpdated) onLeadUpdated();
    } catch (err) {
      alert(err.message || 'Failed to create lead');
    } finally {
      setNewSubmitting(false);
    }
  };

  // Delete Lead Handler
  const handleDeleteLead = async () => {
    if (!window.confirm('Are you sure you want to permanently delete this lead? This will also purge all activity logs.')) return;

    try {
      await apiFetch(`/leads/${selectedLeadId}`, {
        method: 'DELETE'
      });

      // Update local leads list
      setLeads(prev => prev.filter(l => l.id !== selectedLeadId && l._id !== selectedLeadId));
      setSelectedLeadId(null);
      if (onLeadUpdated) onLeadUpdated();
    } catch (err) {
      alert(err.message || 'Failed to delete lead');
    }
  };

  // Filter & Search matching logic
  const filteredLeads = leads.filter(l => {
    const matchesSearch = 
      l.name.toLowerCase().includes(search.toLowerCase()) || 
      l.company.toLowerCase().includes(search.toLowerCase()) ||
      (l.email && l.email.toLowerCase().includes(search.toLowerCase()));

    const matchesStage = stageFilter === '' || l.stage === stageFilter;
    return matchesSearch && matchesStage;
  });

  const formatCurrency = (val) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(val);
  };

  const getStageBadge = (stage) => {
    const badges = {
      new: 'badge-new',
      contacted: 'badge-contacted',
      proposal: 'badge-proposal',
      negotiation: 'badge-negotiating',
      won: 'badge-won',
      lost: 'badge-lost'
    };
    return badges[stage] || 'badge-default';
  };

  return (
    <div className="leads-view">
      
      {/* Search & Actions Bar */}
      <div className="leads-action-bar">
        <div className="search-box glass-panel">
          <Icon name="search" size={18} className="search-icon" />
          <input
            type="text"
            placeholder="Search leads name, company, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="filter-select glass-panel">
          <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
            <option value="">All Stages</option>
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="proposal">Proposal</option>
            <option value="negotiation">Negotiation</option>
            <option value="won">Closed Won</option>
            <option value="lost">Closed Lost</option>
          </select>
        </div>

        <button 
          type="button" 
          className="btn-primary add-lead-btn"
          onClick={() => setShowAddModal(true)}
        >
          <Icon name="plus" size={18} />
          <span>Add Lead</span>
        </button>
      </div>

      <div className="leads-split-layout">
        
        {/* Left Side: Leads List */}
        <div className="leads-list-column glass-panel">
          {loading && leads.length === 0 ? (
            <div className="list-loading">
              <div className="spinner"></div>
            </div>
          ) : filteredLeads.length === 0 ? (
            <div className="empty-list-state">
              <span>No leads found matching criteria.</span>
            </div>
          ) : (
            <div className="leads-list-scroll">
              {filteredLeads.map((l) => {
                const leadId = l.id || l._id;
                const isSelected = selectedLeadId === leadId;
                return (
                  <div
                    key={leadId}
                    className={`lead-list-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => setSelectedLeadId(leadId)}
                  >
                    <div className="lead-item-main">
                      <strong className="lead-item-name">{l.name}</strong>
                      <span className="lead-item-company">{l.company}</span>
                    </div>
                    <div className="lead-item-meta">
                      <span className="lead-item-val">{formatCurrency(l.value)}</span>
                      <span className={`lead-stage-badge ${getStageBadge(l.stage)}`}>
                        {l.stage}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Side: Lead Details Panel */}
        <div className="leads-detail-column">
          {detailLoading ? (
            <div className="details-loading glass-panel">
              <div className="spinner"></div>
              <p>Fetching activities and deal parameters...</p>
            </div>
          ) : !leadDetail ? (
            <div className="details-empty glass-panel">
              <Icon name="leads" size={48} className="empty-icon" />
              <h3>No Lead Selected</h3>
              <p>Select a lead from the column to manage details, view performance metrics, and post activity logs.</p>
            </div>
          ) : (
            <div className="lead-details-content scrollable">
              
              {/* Lead Details Header */}
              <div className="lead-detail-header-card glass-panel">
                <div className="lead-meta-top">
                  <div>
                    <h2>{leadDetail.name}</h2>
                    <p className="lead-company-sub">{leadDetail.company}</p>
                  </div>
                  <div className="lead-actions-group">
                    <button 
                      type="button" 
                      className={`btn-secondary ${isEditing ? 'active' : ''}`}
                      onClick={() => setIsEditing(!isEditing)}
                    >
                      <Icon name="edit" size={16} />
                      <span>{isEditing ? 'Cancel Edit' : 'Edit Lead'}</span>
                    </button>
                    {user.role !== 'rep' && (
                      <button 
                        type="button" 
                        className="btn-danger-outline"
                        onClick={handleDeleteLead}
                      >
                        <Icon name="delete" size={16} />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="lead-info-strip">
                  <div className="strip-item">
                    <span className="strip-lbl">Deal Value</span>
                    <strong className="strip-val text-won">{formatCurrency(leadDetail.value)}</strong>
                  </div>
                  <div className="strip-item">
                    <span className="strip-lbl">Stage</span>
                    <span className={`lead-stage-badge ${getStageBadge(leadDetail.stage)}`}>
                      {leadDetail.stage}
                    </span>
                  </div>
                  <div className="strip-item">
                    <span className="strip-lbl">Assigned To</span>
                    <span className="strip-assigned">
                      <Icon name="user" size={14} />
                      <span>{leadDetail.assignedTo?.name || 'Unassigned'}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Edit Form Toggle */}
              {isEditing ? (
                <div className="lead-edit-form-card glass-panel">
                  <h3>Edit Lead Fields</h3>
                  <form onSubmit={handleEditSubmit} className="edit-lead-form">
                    <div className="form-grid">
                      <div className="form-group">
                        <label>Contact Name</label>
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label>Company Name</label>
                        <input
                          type="text"
                          value={editCompany}
                          onChange={(e) => setEditCompany(e.target.value)}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label>Email Address</label>
                        <input
                          type="email"
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label>Phone Number</label>
                        <input
                          type="text"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label>Deal Value ($)</label>
                        <input
                          type="number"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label>Pipeline Stage</label>
                        <select value={editStage} onChange={(e) => setEditStage(e.target.value)}>
                          <option value="new">New Lead</option>
                          <option value="contacted">Contacted</option>
                          <option value="proposal">Proposal Sent</option>
                          <option value="negotiation">Negotiation</option>
                          <option value="won">Closed Won</option>
                          <option value="lost">Closed Lost</option>
                        </select>
                      </div>
                      
                      <div className="form-group full-width">
                        <label>Assignee (Representative)</label>
                        <select 
                          value={editAssignedTo} 
                          onChange={(e) => setEditAssignedTo(e.target.value)}
                        >
                          <option value="">Choose Representative</option>
                          {users.map(u => (
                            <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <button 
                      type="submit" 
                      className="btn-primary save-edit-btn" 
                      disabled={editSubmitting}
                    >
                      {editSubmitting ? 'Saving Fields...' : 'Save Lead'}
                    </button>
                  </form>
                </div>
              ) : (
                <div className="lead-details-grid">
                  
                  {/* Lead Info Details */}
                  <div className="info-summary-card glass-panel">
                    <h3>Contact Information</h3>
                    <div className="contact-details-list">
                      <div className="detail-line">
                        <Icon name="email" size={16} className="detail-icon" />
                        <div>
                          <span className="detail-label">Email</span>
                          <span className="detail-data">{leadDetail.email || 'N/A'}</span>
                        </div>
                      </div>
                      <div className="detail-line">
                        <Icon name="call" size={16} className="detail-icon" />
                        <div>
                          <span className="detail-label">Phone</span>
                          <span className="detail-data">{leadDetail.phone || 'N/A'}</span>
                        </div>
                      </div>
                      <div className="detail-line">
                        <Icon name="user" size={16} className="detail-icon" />
                        <div>
                          <span className="detail-label">Created By</span>
                          <span className="detail-data">{leadDetail.createdBy?.name || 'System'}</span>
                        </div>
                      </div>
                      <div className="detail-line">
                        <Icon name="activity" size={16} className="detail-icon" />
                        <div>
                          <span className="detail-label">Last Modified</span>
                          <span className="detail-data">
                            {leadDetail.updatedAt ? new Date(leadDetail.updatedAt).toLocaleDateString() : new Date(leadDetail.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Activity Logger Form */}
                  <div className="activity-logger-card glass-panel">
                    <h3>Log Activity Log</h3>
                    <form onSubmit={handleLogActivity} className="activity-form">
                      <div className="activity-type-picker">
                        <button
                          type="button"
                          className={`type-picker-btn ${actType === 'note' ? 'active' : ''}`}
                          onClick={() => setActType('note')}
                        >
                          <Icon name="note" size={14} />
                          <span>Note</span>
                        </button>
                        <button
                          type="button"
                          className={`type-picker-btn ${actType === 'call' ? 'active' : ''}`}
                          onClick={() => setActType('call')}
                        >
                          <Icon name="call" size={14} />
                          <span>Call</span>
                        </button>
                        <button
                          type="button"
                          className={`type-picker-btn ${actType === 'email' ? 'active' : ''}`}
                          onClick={() => setActType('email')}
                        >
                          <Icon name="email" size={14} />
                          <span>Email</span>
                        </button>
                        <button
                          type="button"
                          className={`type-picker-btn ${actType === 'meeting' ? 'active' : ''}`}
                          onClick={() => setActType('meeting')}
                        >
                          <Icon name="meeting" size={14} />
                          <span>Meeting</span>
                        </button>
                      </div>

                      <div className="form-group">
                        <textarea
                          placeholder="Log summary of call, meeting details or private notes..."
                          value={actDesc}
                          onChange={(e) => setActDesc(e.target.value)}
                          required
                          rows={3}
                        ></textarea>
                      </div>

                      <button 
                        type="submit" 
                        className="btn-primary log-submit-btn"
                        disabled={actSubmitting || !actDesc.trim()}
                      >
                        {actSubmitting ? 'Logging...' : 'Log Activity'}
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* Lead Timeline Section */}
              <div className="lead-timeline-card glass-panel">
                <h3>Lead Activity Timeline</h3>
                
                <div className="timeline-trail">
                  {!leadDetail.activities || leadDetail.activities.length === 0 ? (
                    <p className="empty-timeline">No activities logged for this lead yet.</p>
                  ) : (
                    leadDetail.activities.map((act) => {
                      const icons = {
                        call: { name: 'call', class: 'act-call' },
                        email: { name: 'email', class: 'act-email' },
                        meeting: { name: 'meeting', class: 'act-meeting' },
                        note: { name: 'note', class: 'act-note' }
                      };
                      const meta = icons[act.type] || icons.note;
                      
                      return (
                        <div key={act.id} className="timeline-node">
                          <div className={`timeline-node-icon ${meta.class}`}>
                            <Icon name={meta.name} size={14} />
                          </div>
                          <div className="timeline-node-content">
                            <div className="node-header">
                              <span className="node-time">
                                {new Date(act.createdAt).toLocaleString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </span>
                              <span className="node-author">
                                logged by <strong>{act.createdBy?.name || 'User'}</strong>
                              </span>
                            </div>
                            <p className="node-desc">{act.description}</p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add Lead Modal */}
      {showAddModal && (
        <div className="modal-backdrop">
          <div className="modal-content glass-panel animated">
            <div className="modal-header">
              <h2>Create New CRM Lead</h2>
              <button 
                type="button" 
                className="close-modal-btn" 
                onClick={() => setShowAddModal(false)}
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="modal-form">
              <div className="form-grid">
                <div className="form-group">
                  <label>Contact Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. John Doe"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Company Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. TechSoft Inc."
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Email Address</label>
                  <input
                    type="email"
                    placeholder="e.g. john@techsoft.com"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Phone Number</label>
                  <input
                    type="text"
                    placeholder="e.g. +1-555-0100"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Deal Value ($)</label>
                  <input
                    type="number"
                    placeholder="0"
                    value={newValue}
                    onChange={(e) => setNewValue(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Initial Stage</label>
                  <select value={newStage} onChange={(e) => setNewStage(e.target.value)}>
                    <option value="new">New Lead</option>
                    <option value="contacted">Contacted</option>
                    <option value="proposal">Proposal Sent</option>
                    <option value="negotiation">Negotiation</option>
                    <option value="won">Closed Won</option>
                    <option value="lost">Closed Lost</option>
                  </select>
                </div>
                
                <div className="form-group full-width">
                  <label>Assign to Sales Representative</label>
                  <select 
                    value={newAssignedTo} 
                    onChange={(e) => setNewAssignedTo(e.target.value)}
                  >
                    <option value="">Select Representative (default: self)</option>
                    {users.map(u => (
                      <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="modal-actions">
                <button 
                  type="button" 
                  className="btn-secondary" 
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn-primary" 
                  disabled={newSubmitting}
                >
                  {newSubmitting ? 'Creating Deal...' : 'Create Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
