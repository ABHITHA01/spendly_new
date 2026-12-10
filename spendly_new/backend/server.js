require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { connectDB } = require('./database');

const profileRoutes = require('./routes/profile');
const expenseRoutes = require('./routes/expenses');
const analyzeRoutes = require('./routes/analyze');
const authRoutes = require('./routes/auth');
const voiceRoutes = require('./routes/voice');
const { requireAuth } = require('./middleware/auth');

const app = express();

app.use(cors());
app.use(express.json());

// API routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);

// Everything below needs a signed-in user; each person only sees their own data.
app.use('/api/profile', requireAuth, profileRoutes);
app.use('/api/expenses', requireAuth, expenseRoutes);
app.use('/api/analyze-expense', requireAuth, analyzeRoutes);
app.use('/api/parse-voice', requireAuth, voiceRoutes);

// Unknown API paths get a JSON 404 instead of the React page
app.use('/api', (req, res) => {
  res.status(404).json({ detail: 'Not found.' });
});

// Serve React frontend
const frontendPath = path.join(__dirname, '..', 'frontend', 'build');

app.use(express.static(frontendPath));

// React fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({
    detail: 'Something went wrong on our end.'
  });
});

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  if (!process.env.JWT_SECRET) {
    console.warn('JWT_SECRET is not set. Using an insecure development secret; set it in backend/.env before deploying.');
  }
  connectDB()
    .then(() => {
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`Server running on port ${PORT}`);
      });
    })
    .catch((err) => {
      console.error('MongoDB connection error:', err.message);
      process.exit(1);
    });
}

module.exports = app;
