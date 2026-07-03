const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../../data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Custom simple JSON-file Database Engine
class JsonCollection {
  constructor(filename) {
    this.filePath = path.join(DATA_DIR, `${filename}.json`);
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, JSON.stringify([], null, 2));
    }
  }

  read() {
    try {
      const data = fs.readFileSync(this.filePath, 'utf8');
      return JSON.parse(data);
    } catch (e) {
      return [];
    }
  }

  write(data) {
    fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2));
  }

  async find(filter = {}) {
    let items = this.read();
    return items.filter(item => {
      for (let key in filter) {
        if (filter[key] !== undefined) {
          // Handle simple object / string comparisons
          if (item[key] != filter[key]) return false;
        }
      }
      return true;
    });
  }

  async findOne(filter = {}) {
    const items = await this.find(filter);
    return items[0] || null;
  }

  async findById(id) {
    const items = this.read();
    return items.find(item => item._id === id || item.id === id) || null;
  }

  async create(doc) {
    const items = this.read();
    const newDoc = {
      _id: Math.random().toString(36).substr(2, 9),
      createdAt: new Date().toISOString(),
      ...doc
    };
    items.push(newDoc);
    this.write(items);
    return newDoc;
  }

  async findByIdAndUpdate(id, update, options = {}) {
    const items = this.read();
    const idx = items.findIndex(item => item._id === id);
    if (idx === -1) return null;
    
    // Resolve updates (handle $set or regular object merges)
    const current = items[idx];
    const newFields = update.$set ? update.$set : update;
    
    items[idx] = { ...current, ...newFields, updatedAt: new Date().toISOString() };
    this.write(items);
    return items[idx];
  }

  async findByIdAndDelete(id) {
    const items = this.read();
    const idx = items.findIndex(item => item._id === id);
    if (idx === -1) return null;
    const removed = items.splice(idx, 1);
    this.write(items);
    return removed[0];
  }

  async deleteMany(filter = {}) {
    let items = this.read();
    const originalLength = items.length;
    if (Object.keys(filter).length === 0) {
      items = [];
    } else {
      items = items.filter(item => {
        for (let key in filter) {
          if (item[key] == filter[key]) return false;
        }
        return true;
      });
    }
    this.write(items);
    return { deletedCount: originalLength - items.length };
  }
}

let db = {
  isMongo: false,
  User: null,
  Lead: null,
  Activity: null,
  connect: async () => {
    const mongoUri = process.env.MONGODB_URI;
    if (mongoUri) {
      try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(mongoUri);
        console.log('MongoDB connected successfully.');
        db.isMongo = true;
        
        // Define schemas
        const UserSchema = new mongoose.Schema({
          name: { type: String, required: true },
          email: { type: String, required: true, unique: true },
          password: { type: String, required: true },
          role: { type: String, enum: ['admin', 'manager', 'rep'], default: 'rep' },
          createdAt: { type: Date, default: Date.now }
        });

        const LeadSchema = new mongoose.Schema({
          name: { type: String, required: true },
          company: { type: String, required: true },
          email: { type: String },
          phone: { type: String },
          value: { type: Number, default: 0 },
          stage: { type: String, enum: ['new', 'contacted', 'proposal', 'negotiation', 'won', 'lost'], default: 'new' },
          assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          createdAt: { type: Date, default: Date.now },
          updatedAt: { type: Date, default: Date.now }
        });

        const ActivitySchema = new mongoose.Schema({
          leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', required: true },
          type: { type: String, enum: ['call', 'email', 'meeting', 'note'], required: true },
          description: { type: String, required: true },
          createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          createdAt: { type: Date, default: Date.now }
        });

        db.User = mongoose.model('User', UserSchema);
        db.Lead = mongoose.model('Lead', LeadSchema);
        db.Activity = mongoose.model('Activity', ActivitySchema);
        
      } catch (err) {
        console.error('MongoDB connection error. Falling back to local JSON database.', err.message);
        setupJsonDb();
      }
    } else {
      console.log('No MONGODB_URI found. Defaulting to local JSON database.');
      setupJsonDb();
    }
  }
};

function setupJsonDb() {
  db.isMongo = false;
  db.User = new JsonCollection('users');
  db.Lead = new JsonCollection('leads');
  db.Activity = new JsonCollection('activities');
}

module.exports = db;
