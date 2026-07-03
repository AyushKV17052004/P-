const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authMiddleware } = require('../middleware/auth');

router.get('/', authMiddleware, async (req, res) => {
  try {
    let query = {};
    
    // Reps only see analytics based on their own leads
    if (req.user.role === 'rep') {
      query.assignedTo = req.user.id;
    }

    // Fetch all relevant leads
    let leads = [];
    if (db.isMongo) {
      leads = await db.Lead.find(query).populate('assignedTo', 'name email role');
      leads = leads.map(l => l.toObject());
    } else {
      const rawLeads = await db.Lead.find(query);
      leads = await Promise.all(rawLeads.map(async (l) => {
        const leadObj = { ...l };
        if (l.assignedTo) {
          const user = await db.User.findById(l.assignedTo);
          leadObj.assignedTo = user ? { id: user._id || user.id, name: user.name, role: user.role } : null;
        }
        return leadObj;
      }));
    }

    // 1. KPI Metrics
    const activeStages = ['new', 'contacted', 'proposal', 'negotiation'];
    const totalLeadsCount = leads.length;
    
    const wonLeads = leads.filter(l => l.stage === 'won');
    const lostLeads = leads.filter(l => l.stage === 'lost');
    const activeLeads = leads.filter(l => activeStages.includes(l.stage));

    const totalSales = wonLeads.reduce((sum, l) => sum + (l.value || 0), 0);
    const pipelineValue = activeLeads.reduce((sum, l) => sum + (l.value || 0), 0);

    const closedCount = wonLeads.length + lostLeads.length;
    const conversionRate = closedCount > 0 ? Math.round((wonLeads.length / closedCount) * 100) : 0;

    // 2. Leads by Stage distribution
    const stageDistribution = {
      new: 0,
      contacted: 0,
      proposal: 0,
      negotiation: 0,
      won: 0,
      lost: 0
    };
    leads.forEach(l => {
      if (stageDistribution[l.stage] !== undefined) {
        stageDistribution[l.stage]++;
      }
    });

    // 3. Performance by Sales Rep (Only useful/visible fully for managers & admins)
    let repPerformance = [];
    if (req.user.role !== 'rep') {
      const users = await db.User.find();
      const reps = users.filter(u => u.role === 'rep' || u.role === 'manager');
      
      repPerformance = reps.map(rep => {
        const repId = (rep._id || rep.id).toString();
        const repLeads = leads.filter(l => {
          const assignedId = l.assignedTo?.id || l.assignedTo;
          return assignedId && assignedId.toString() === repId;
        });

        const repWon = repLeads.filter(l => l.stage === 'won');
        const repActive = repLeads.filter(l => activeStages.includes(l.stage));
        
        return {
          id: repId,
          name: rep.name,
          role: rep.role,
          totalSales: repWon.reduce((sum, l) => sum + (l.value || 0), 0),
          activeDealsCount: repActive.length,
          wonDealsCount: repWon.length,
          totalDealsCount: repLeads.length
        };
      });
      // Sort reps by total sales revenue descending
      repPerformance.sort((a, b) => b.totalSales - a.totalSales);
    }

    // 4. Recent activities feed
    let recentActivities = [];
    if (db.isMongo) {
      if (req.user.role === 'rep') {
        // Rep: only activities on leads assigned to this rep
        const repLeads = await db.Lead.find({ assignedTo: req.user.id });
        const leadIds = repLeads.map(l => l._id);
        recentActivities = await db.Activity.find({ leadId: { $in: leadIds } })
          .populate('createdBy', 'name role')
          .sort({ createdAt: -1 })
          .limit(8);
      } else {
        // Admin/Manager: all activities
        recentActivities = await db.Activity.find()
          .populate('createdBy', 'name role')
          .sort({ createdAt: -1 })
          .limit(8);
      }
      
      // Populate corresponding Lead names for display
      recentActivities = await Promise.all(recentActivities.map(async (act) => {
        const actObj = act.toObject();
        const lead = await db.Lead.findById(act.leadId);
        actObj.leadName = lead ? lead.name : 'Unknown Lead';
        actObj.id = actObj._id;
        return actObj;
      }));
    } else {
      // JSON Fallback
      let allActivities = await db.Activity.find();
      
      // Filter activities
      if (req.user.role === 'rep') {
        const myLeads = leads.map(l => l.id || l._id);
        allActivities = allActivities.filter(act => myLeads.includes(act.leadId));
      }

      // Sort & Limit
      allActivities.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const limited = allActivities.slice(0, 8);

      recentActivities = await Promise.all(limited.map(async (act) => {
        const actObj = { ...act, id: act._id };
        
        // Populate lead name
        const lead = await db.Lead.findById(act.leadId);
        actObj.leadName = lead ? lead.name : 'Unknown Lead';

        // Populate user name
        if (act.createdBy) {
          const user = await db.User.findById(act.createdBy);
          actObj.createdBy = user ? { name: user.name, role: user.role } : null;
        }
        
        return actObj;
      }));
    }

    res.json({
      summary: {
        totalLeadsCount,
        activeLeadsCount: activeLeads.length,
        wonLeadsCount: wonLeads.length,
        lostLeadsCount: lostLeads.length,
        totalSales,
        pipelineValue,
        conversionRate
      },
      stageDistribution,
      repPerformance,
      recentActivities
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error generating analytics' });
  }
});

module.exports = router;
