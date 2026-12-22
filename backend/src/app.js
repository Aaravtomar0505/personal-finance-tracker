const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');

const swaggerSpec = require('./config/swagger');
const { getDbMode } = require('./config/db');
const { getCacheMode } = require('./config/redis');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const userRoutes = require('./routes/userRoutes');

const app = express();

// Security headers (CSP disabled only so Swagger UI assets render cleanly locally)
app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
    exposedHeaders: ['X-Cache', 'X-Cache-Mode', 'X-Response-Time-Ms'],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

// Swagger / OpenAPI Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/api-docs.json', (req, res) => res.json(swaggerSpec));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    dbMode: getDbMode(),
    cacheMode: getCacheMode(),
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/users', userRoutes);

// 404 handler for unknown API routes
app.use('/api', notFoundHandler);

// Serve built React frontend in single-origin mode (e.g. demo / tunnel / VPS)
const frontendDist = path.join(__dirname, '..', '..', '..', 'frontend', 'dist');
if (process.env.SERVE_STATIC !== 'false' && fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

// Fallback Error Handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
