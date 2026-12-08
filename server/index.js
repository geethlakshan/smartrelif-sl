require('dotenv').config();
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
<<<<<<< HEAD
const scheduleRoutes = require('./routes/scheduleRoutes');
=======
const reliefRoutes = require('./routes/reliefRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const masterDataRoutes = require('./routes/masterDataRoutes');
const teacherRoutes = require('./routes/teacherRoutes');
const reportRoutes = require('./routes/reportRoutes');
const { errorHandler } = require('./lib/request');
>>>>>>> origin

const app = express();
const PORT = process.env.PORT || 5000;

<<<<<<< HEAD
app.use('/api/schedule', scheduleRoutes);
app.use(cors());
=======
const clientOrigins = (process.env.CLIENT_ORIGINS ?? '').split(',').map((origin) => origin.trim()).filter(Boolean);
app.use(cors(clientOrigins.length ? { origin: clientOrigins } : {}));
>>>>>>> origin
app.use(express.json());

// Health-check endpoint (NFR-05 cold-start wake-up)
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'SmartRelief SL Backend API',
    timestamp: new Date().toISOString()
  });
});

// Mount API Routes
app.use('/api/auth', authRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/teacher', teacherRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api', masterDataRoutes, reliefRoutes);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`SmartRelief SL Server running on http://localhost:${PORT}`);
});
