const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authMiddleware } = require('../middleware/auth');

// Helper to populate user details for JSON-based DB or Mongo
async function populateLead(lead) {
  if (!lead) return null;
  const leadObj = lead.toObject ? lead.toObject() : { ...lead };
  
  // Resolve assignedTo user
  if (leadObj.assignedTo) {
    const user = await db.User.findById(leadObj.assignedTo);
    if (user) {
      leadObj.assignedTo = {
        id: user._id || user.id,
        name: user.name,
        email: user.email,
        role: user.role
      };
    } else {
      leadObj.assignedTo = null;
    }
  }

  // Resolve createdBy user
  if (leadObj.createdBy) {
    const user = await db.User.findById(leadObj.createdBy);
    if (user) {
      leadObj.createdBy = {
        id: user._id || user.id,
        name: user.name,
        email: user.email,
        role: user.role
      };
    } else {
      leadObj.createdBy = null;
    }
  }
  
  // Convert _id to id if JSON fallback
  leadObj.id = leadObj._id || leadObj.id;
  return leadObj;
}

// Get all leads
router.get('/', authMiddleware, async (req, res) => {
  try {
    let query = {};
    
    // Reps can only view their assigned leads
    if (req.user.role === 'rep') {
      query.assignedTo = req.user.id;
    }
    
    let leads = [];
    if (db.isMongo) {
      leads = await db.Lead.find(query).populate('assignedTo', 'name email role').populate('createdBy', 'name email role');
      // Convert mongoose docs to JSON-friendly format
      leads = leads.map(l => {
        const obj = l.toObject();
        obj.id = obj._id;
        return obj;
      });
    } else {
      const rawLeads = await db.Lead.find(query);
      leads = await Promise.all(rawLeads.map(populateLead));
    }
    
    res.json(leads);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching leads' });
  }
});

// Get a single lead by ID (includes activities)
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    let lead;
    if (db.isMongo) {
      lead = await db.Lead.findById(req.params.id)
        .populate('assignedTo', 'name email role')
        .populate('createdBy', 'name email role');
    } else {
      lead = await db.Lead.findById(req.params.id);
    }

    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    const formattedLead = db.isMongo ? { ...lead.toObject(), id: lead._id } : await populateLead(lead);

    // Authorization check: reps can only view their own leads
    const assignedId = formattedLead.assignedTo?.id || formattedLead.assignedTo;
    if (req.user.role === 'rep' && assignedId !== req.user.id) {
      return res.status(403).json({ message: 'Access denied: This lead is not assigned to you' });
    }

    // Get activities
    let activities = [];
    if (db.isMongo) {
      activities = await db.Activity.find({ leadId: req.params.id })
        .populate('createdBy', 'name email role')
        .sort({ createdAt: -1 });
      activities = activities.map(a => ({ ...a.toObject(), id: a._id }));
    } else {
      const rawActivities = await db.Activity.find({ leadId: req.params.id });
      activities = await Promise.all(rawActivities.map(async (act) => {
        const actObj = { ...act, id: act._id };
        if (act.createdBy) {
          const user = await db.User.findById(act.createdBy);
          if (user) {
            actObj.createdBy = { id: user._id || user.id, name: user.name, role: user.role };
          }
        }
        return actObj;
      }));
      // Sort activities new to old
      activities.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    formattedLead.activities = activities;
    res.json(formattedLead);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching lead details' });
  }
});

// Create lead
router.post('/', authMiddleware, async (req, res) => {
  const { name, company, email, phone, value, stage, assignedTo } = req.body;

  try {
    if (!name || !company) {
      return res.status(400).json({ message: 'Name and Company are required' });
    }

    const leadData = {
      name,
      company,
      email: email || '',
      phone: phone || '',
      value: Number(value) || 0,
      stage: stage || 'new',
      assignedTo: assignedTo || req.user.id, // defaults to current user
      createdBy: req.user.id
    };

    const newLead = await db.Lead.create(leadData);
    const formatted = db.isMongo ? { ...newLead.toObject(), id: newLead._id } : await populateLead(newLead);
    
    // Log initial activity
    await db.Activity.create({
      leadId: formatted.id,
      type: 'note',
      description: 'Lead created in CRM system',
      createdBy: req.user.id
    });

    res.status(201).json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error creating lead' });
  }
});

// Update lead
router.put('/:id', authMiddleware, async (req, res) => {
  const { name, company, email, phone, value, stage, assignedTo } = req.body;

  try {
    const lead = await db.Lead.findById(req.params.id);
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    const currentAssignedTo = lead.assignedTo?.toString() || lead.assignedTo;
    
    // Authorization check: reps can only edit their own leads
    if (req.user.role === 'rep' && currentAssignedTo !== req.user.id) {
      return res.status(403).json({ message: 'Access denied: This lead is not assigned to you' });
    }

    // Keep track of stage changes for activity logging
    const oldStage = lead.stage;

    const updateFields = {};
    if (name !== undefined) updateFields.name = name;
    if (company !== undefined) updateFields.company = company;
    if (email !== undefined) updateFields.email = email;
    if (phone !== undefined) updateFields.phone = phone;
    if (value !== undefined) updateFields.value = Number(value);
    if (stage !== undefined) updateFields.stage = stage;
    if (assignedTo !== undefined) updateFields.assignedTo = assignedTo;
    
    // For Mongoose, we use $set, for custom JSON fallback we handle directly
    const updatedLead = await db.Lead.findByIdAndUpdate(
      req.params.id,
      db.isMongo ? { $set: updateFields } : updateFields,
      { new: true }
    );

    const formatted = db.isMongo ? { ...updatedLead.toObject(), id: updatedLead._id } : await populateLead(updatedLead);

    // If stage has changed, log activity
    if (stage && oldStage !== stage) {
      await db.Activity.create({
        leadId: req.params.id,
        type: 'note',
        description: `Deal stage updated from "${oldStage}" to "${stage}"`,
        createdBy: req.user.id
      });
    }

    res.json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error updating lead' });
  }
});

// Delete lead
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const lead = await db.Lead.findById(req.params.id);
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    const currentAssignedTo = lead.assignedTo?.toString() || lead.assignedTo;
    
    // Reps cannot delete leads, and managers can only delete their own
    if (req.user.role === 'rep') {
      return res.status(403).json({ message: 'Access denied: Sales Reps cannot delete leads' });
    }
    
    if (req.user.role === 'manager' && currentAssignedTo !== req.user.id) {
      return res.status(403).json({ message: 'Access denied: Sales Managers can only delete leads assigned to them' });
    }

    await db.Lead.findByIdAndDelete(req.params.id);
    
    // Clean up activities
    await db.Activity.deleteMany({ leadId: req.params.id });

    res.json({ message: 'Lead deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error deleting lead' });
  }
});

// Log activity for lead
router.post('/:id/activities', authMiddleware, async (req, res) => {
  const { type, description } = req.body;

  try {
    if (!type || !description) {
      return res.status(400).json({ message: 'Activity type and description are required' });
    }

    const lead = await db.Lead.findById(req.params.id);
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    const currentAssignedTo = lead.assignedTo?.toString() || lead.assignedTo;
    
    // Reps can only log activity for their own leads
    if (req.user.role === 'rep' && currentAssignedTo !== req.user.id) {
      return res.status(403).json({ message: 'Access denied: You cannot log activity for this lead' });
    }

    const newActivity = await db.Activity.create({
      leadId: req.params.id,
      type,
      description,
      createdBy: req.user.id
    });

    const userObj = await db.User.findById(req.user.id);

    const formattedActivity = {
      ...newActivity,
      id: newActivity._id || newActivity.id,
      createdBy: {
        id: req.user.id,
        name: userObj ? userObj.name : req.user.name,
        role: req.user.role
      }
    };

    res.status(201).json(formattedActivity);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error creating activity' });
  }
});

module.exports = router;
