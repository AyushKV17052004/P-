const bcrypt = require('bcryptjs');
const db = require('./config/db');
require('dotenv').config();

async function seed() {
  console.log('Starting database seeding...');
  
  // Connect to DB (Mongo or Fallback)
  await db.connect();

  try {
    // 1. Clear existing database collections
    console.log('Clearing existing data...');
    await db.User.deleteMany({});
    await db.Lead.deleteMany({});
    await db.Activity.deleteMany({});
    console.log('Data cleared.');

    // 2. Create users with roles
    console.log('Creating users...');
    const salt = await bcrypt.genSalt(10);
    const hashedAdminPassword = await bcrypt.hash('admin123', salt);
    const hashedManagerPassword = await bcrypt.hash('manager123', salt);
    const hashedRepPassword = await bcrypt.hash('rep123', salt);

    const adminUser = await db.User.create({
      name: 'Sarah Connor (Admin)',
      email: 'admin@crm.com',
      password: hashedAdminPassword,
      role: 'admin'
    });

    const managerUser = await db.User.create({
      name: 'Michael Scott (Manager)',
      email: 'manager@crm.com',
      password: hashedManagerPassword,
      role: 'manager'
    });

    const repAlice = await db.User.create({
      name: 'Alice Johnson (Rep)',
      email: 'alice@crm.com',
      password: hashedRepPassword,
      role: 'rep'
    });

    const repBob = await db.User.create({
      name: 'Bob Smith (Rep)',
      email: 'bob@crm.com',
      password: hashedRepPassword,
      role: 'rep'
    });

    const adminId = adminUser._id || adminUser.id;
    const managerId = managerUser._id || managerUser.id;
    const aliceId = repAlice._id || repAlice.id;
    const bobId = repBob._id || repBob.id;

    console.log(`Users created:
    - Admin: admin@crm.com (pw: admin123)
    - Manager: manager@crm.com (pw: manager123)
    - Rep Alice: alice@crm.com (pw: rep123)
    - Rep Bob: bob@crm.com (pw: rep123)`);

    // 3. Create leads with various deal stages and values
    console.log('Seeding leads...');
    const leadsData = [
      {
        name: 'John Miller',
        company: 'Acme Corporation',
        email: 'jmiller@acme.com',
        phone: '+1-555-0199',
        value: 12000,
        stage: 'new',
        assignedTo: aliceId,
        createdBy: managerId
      },
      {
        name: 'Eleanor Vance',
        company: 'Initech Software',
        email: 'evance@initech.com',
        phone: '+1-555-0144',
        value: 25000,
        stage: 'contacted',
        assignedTo: aliceId,
        createdBy: managerId
      },
      {
        name: 'Bruce Wayne',
        company: 'Wayne Enterprises',
        email: 'bruce@waynecorp.com',
        phone: '+1-500-BATMAN',
        value: 150000,
        stage: 'proposal',
        assignedTo: aliceId,
        createdBy: adminId
      },
      {
        name: 'Diana Prince',
        company: 'Themyscira Exports',
        email: 'diana@themyscira.org',
        phone: '+1-555-0191',
        value: 75000,
        stage: 'negotiation',
        assignedTo: bobId,
        createdBy: managerId
      },
      {
        name: 'Tony Stark',
        company: 'Stark Industries',
        email: 'tony@stark.com',
        phone: '+1-555-1970',
        value: 500000,
        stage: 'won',
        assignedTo: bobId,
        createdBy: adminId
      },
      {
        name: 'Lex Luthor',
        company: 'LexCorp',
        email: 'lex@lexcorp.com',
        phone: '+1-555-0666',
        value: 80000,
        stage: 'lost',
        assignedTo: bobId,
        createdBy: managerId
      },
      {
        name: 'Peter Parker',
        company: 'Daily Bugle Media',
        email: 'pparker@bugle.com',
        phone: '+1-555-0818',
        value: 4500,
        stage: 'new',
        assignedTo: bobId,
        createdBy: managerId
      },
      {
        name: 'Clark Kent',
        company: 'Daily Planet',
        email: 'ckent@dailyplanet.com',
        phone: '+1-555-1938',
        value: 9500,
        stage: 'contacted',
        assignedTo: aliceId,
        createdBy: managerId
      },
      {
        name: 'Hal Jordan',
        company: 'Ferris Aircraft',
        email: 'hjordan@ferris.com',
        phone: '+1-555-0281',
        value: 38000,
        stage: 'proposal',
        assignedTo: managerId, // Assigned to Manager
        createdBy: managerId
      },
      {
        name: 'Barry Allen',
        company: 'Central City Labs',
        email: 'ballen@cclabs.gov',
        phone: '+1-555-0012',
        value: 18500,
        stage: 'won',
        assignedTo: aliceId,
        createdBy: managerId
      }
    ];

    const leads = [];
    for (let data of leadsData) {
      const lead = await db.Lead.create(data);
      leads.push(lead);
    }
    console.log(`Successfully seeded ${leads.length} leads.`);

    // 4. Create Activity Logs
    console.log('Seeding activity logs...');
    const activities = [
      {
        leadIndex: 0, // Acme - John Miller
        type: 'note',
        description: 'Discovered lead via company website inquiry form. Interested in our enterprise license pricing.',
        createdBy: managerId,
        offsetDays: -5
      },
      {
        leadIndex: 1, // Initech - Eleanor Vance
        type: 'call',
        description: 'Spoke with Eleanor. She explained they are currently reviewing their CRM budget. Scheduled a proposal follow-up.',
        createdBy: aliceId,
        offsetDays: -4
      },
      {
        leadIndex: 1, // Initech - Eleanor Vance
        type: 'email',
        description: 'Sent email: "CRM Capabilities Brochure & Quote Options" outlining our core deployment pricing.',
        createdBy: aliceId,
        offsetDays: -3
      },
      {
        leadIndex: 2, // Wayne Enterprises - Bruce Wayne
        type: 'meeting',
        description: 'Met Bruce at Wayne Tower. Provided hands-on demo of the role-based dashboard. He was highly impressed with security.',
        createdBy: aliceId,
        offsetDays: -2
      },
      {
        leadIndex: 3, // Themyscira Exports - Diana Prince
        type: 'call',
        description: 'Discussed custom export dashboard features. Diana wants integration with EU supply routes. Negotiating price structure.',
        createdBy: bobId,
        offsetDays: -3
      },
      {
        leadIndex: 4, // Stark Industries - Tony Stark
        type: 'meeting',
        description: 'Dinner meeting with Tony. Signed agreement. Closing deal for full workspace hosting. Payment received, marked as WON.',
        createdBy: adminId,
        offsetDays: -1
      },
      {
        leadIndex: 5, // LexCorp - Lex Luthor
        type: 'note',
        description: 'Client demanded absolute database ownership and access logs. Deal failed during contract terms negotiations. Marked LOST.',
        createdBy: managerId,
        offsetDays: -2
      },
      {
        leadIndex: 7, // Daily Planet - Clark Kent
        type: 'call',
        description: 'Introduction call with Clark Kent. Setting up follow-up proposal for Daily Planet newsroom subscription.',
        createdBy: aliceId,
        offsetDays: -1
      }
    ];

    for (let act of activities) {
      const targetLead = leads[act.leadIndex];
      const leadId = targetLead._id || targetLead.id;
      
      const createdDate = new Date();
      createdDate.setDate(createdDate.getDate() + act.offsetDays);

      await db.Activity.create({
        leadId,
        type: act.type,
        description: act.description,
        createdBy: act.createdBy,
        createdAt: createdDate.toISOString()
      });
    }

    console.log('Successfully seeded activities.');
    console.log('Database seeding completed successfully.');
    process.exit(0);
  } catch (err) {
    console.error('Error seeding database:', err);
    process.exit(1);
  }
}

seed();
