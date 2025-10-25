const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs').promises;
const path = require('path');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(__dirname));

// Read data from JSON file
async function readData() {
  try {
    const data = await fs.readFile(DATA_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return { passes: [], users: {} };
  }
}

// Write data to JSON file
async function writeData(data) {
  await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
}

// API: Get all passes
app.get('/api/passes', async (req, res) => {
  try {
    const data = await readData();
    res.json(data.passes);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch passes' });
  }
});

// API: Get passes by student
app.get('/api/passes/student/:name', async (req, res) => {
  try {
    const data = await readData();
    const studentPasses = data.passes.filter(
      p => p.studentName === req.params.name
    );
    res.json(studentPasses);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch passes' });
  }
});

// API: Get pending passes (for moderator)
app.get('/api/passes/pending', async (req, res) => {
  try {
    const data = await readData();
    const pending = data.passes.filter(p => p.status === 'pending');
    res.json(pending);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch passes' });
  }
});

// API: Create new pass request (student)
app.post('/api/passes', async (req, res) => {
  try {
    const { studentName, reason } = req.body;
    
    if (!studentName || !reason) {
      return res.status(400).json({ error: 'Student name and reason required' });
    }

    const data = await readData();
    const newPass = {
      id: Date.now().toString(),
      studentName,
      reason,
      status: 'pending',
      remarks: '',
      timestamp: new Date().toISOString(),
      scanned: false
    };

    data.passes.push(newPass);
    await writeData(data);
    res.status(201).json(newPass);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create pass' });
  }
});

// API: Update pass status (moderator)
app.put('/api/passes/:id', async (req, res) => {
  try {
    const { status, remarks } = req.body;
    const data = await readData();
    
    const passIndex = data.passes.findIndex(p => p.id === req.params.id);
    if (passIndex === -1) {
      return res.status(404).json({ error: 'Pass not found' });
    }

    data.passes[passIndex].status = status;
    data.passes[passIndex].remarks = remarks || '';
    
    await writeData(data);
    res.json(data.passes[passIndex]);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update pass' });
  }
});

// API: Scan pass (gatekeeper)
app.post('/api/passes/:id/scan', async (req, res) => {
  try {
    const data = await readData();
    const passIndex = data.passes.findIndex(p => p.id === req.params.id);
    
    if (passIndex === -1) {
      return res.status(404).json({ error: 'Pass not found' });
    }

    const pass = data.passes[passIndex];
    
    if (pass.status !== 'approved') {
      return res.status(400).json({ error: 'Pass is not approved' });
    }

    if (pass.scanned) {
      return res.status(400).json({ error: 'Pass already used' });
    }

    data.passes[passIndex].scanned = true;
    await writeData(data);
    res.json({ message: 'Pass verified successfully', pass: data.passes[passIndex] });
  } catch (error) {
    res.status(500).json({ error: 'Failed to scan pass' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});