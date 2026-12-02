import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || 'production';

// Supabase configuration - Kept 100% private on server
const SUPABASE_URL = (
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  ''
).replace(/\/+$/, '');

const SUPABASE_KEY = (
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  ''
).trim();

const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

if (!isSupabaseConfigured) {
  console.warn('⚠️ WARNING: SUPABASE_URL or SUPABASE_KEY is not set in environment variables! Sync operations will fail gracefully.');
}

// Initialize Supabase Client only when configured
const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } })
  : null;

const ALLOWED_TABLES = new Set([
  'groups',
  'members',
  'meetings',
  'attendance',
  'savings',
  'loans',
  'repayments',
  'audit_log'
]);

const app = express();

// Security Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// CORS Middleware
const defaultAllowedOrigins = [
  'https://sakhinidhi.app',
  'https://sakhi-nidhi.vercel.app',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:4173',
  'capacitor://localhost',
  'http://localhost',
  'https://localhost'
];

const extraOrigins = (process.env.CORS_ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const allowedOriginSet = new Set([...defaultAllowedOrigins, ...extraOrigins]);

app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser / native mobile requests without an Origin header
    if (!origin) return callback(null, true);
    if (process.env.CORS_ALLOW_ALL === 'true') {
      return callback(null, true);
    }

    let normalizedOrigin = origin;
    try {
      normalizedOrigin = new URL(origin).origin;
    } catch {
      return callback(new Error('CORS: Invalid origin'), false);
    }

    if (allowedOriginSet.has(normalizedOrigin) || allowedOriginSet.has(origin)) {
      return callback(null, true);
    }

    if (NODE_ENV === 'development' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalizedOrigin)) {
      return callback(null, true);
    }

    return callback(new Error(`CORS: Origin ${origin} not allowed`), false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
}));

// Request Logging
app.use(morgan(NODE_ENV === 'development' ? 'dev' : 'combined'));

// Rate Limiter: 120 requests per minute per IP
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too Many Requests',
    message: 'Rate limit exceeded (120 requests/minute). Please wait before making more requests.'
  }
});
app.use('/api/', limiter);

// Body Parsing Middleware (10MB limit for offline batched sync payloads)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 1. Healthcheck Endpoint
app.get('/health', async (req, res) => {
  let dbStatus = 'healthy';
  let latencyMs = 0;
  const start = Date.now();

  if (!supabase) {
    dbStatus = 'unconfigured';
  } else {
    try {
      const { error } = await supabase.from('groups').select('id').limit(1);
      latencyMs = Date.now() - start;
      if (error) dbStatus = `degraded (${error.message})`;
    } catch (err) {
      dbStatus = `unreachable (${err.message})`;
    }
  }

  res.status(200).json({
    status: 'online',
    service: 'SakhiNidhi Core Backend & Sync API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      status: dbStatus,
      latencyMs
    },
    environment: NODE_ENV
  });
});

app.get('/', (req, res) => {
  res.status(200).json({
    name: 'SakhiNidhi Standalone Backend',
    description: 'Rural SHG Micro-Accounting & CKYC Cloud Sync Engine',
    health: '/health',
    endpoints: {
      sync: 'POST /api/sync',
      groups: 'GET /api/groups',
      stats: 'GET /api/stats'
    }
  });
});

// 2. Groups API (Public / App Listing)
app.get('/api/groups', async (req, res) => {
  if (!supabase) {
    return res.status(503).json({ error: 'Service Unavailable', message: 'Supabase credentials are not configured on the server.' });
  }
  try {
    const { data, error } = await supabase
      .from('groups')
      .select('*')
      .order('id', { ascending: true });

    if (error) {
      return res.status(500).json({ error: 'Database query failed', message: error.message });
    }

    res.status(200).json(data || []);
  } catch (err) {
    res.status(500).json({ error: 'Server error', message: err.message });
  }
});

// 3. Platform Stats API
app.get('/api/stats', async (req, res) => {
  if (!supabase) {
    return res.status(503).json({ error: 'Service Unavailable', message: 'Supabase credentials are not configured on the server.' });
  }
  try {
    const [groupsRes, membersRes, loansRes, savingsRes] = await Promise.all([
      supabase.from('groups').select('id', { count: 'exact', head: true }),
      supabase.from('members').select('id', { count: 'exact', head: true }),
      supabase.from('loans').select('id', { count: 'exact', head: true }),
      supabase.from('savings').select('amount')
    ]);

    const totalSavingsSum = (savingsRes.data || []).reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

    res.status(200).json({
      totalGroups: groupsRes.count || 0,
      totalMembers: membersRes.count || 0,
      totalLoansDisbursed: loansRes.count || 0,
      totalSavingsVolume: totalSavingsSum,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to compute stats', message: err.message });
  }
});

// 4. Core Offline-to-Cloud Bi-Directional Sync Endpoint
app.post('/api/sync', async (req, res) => {
  if (!supabase) {
    return res.status(503).json({ error: 'Service Unavailable', message: 'Supabase credentials are not configured on the server.' });
  }
  try {
    const { action, table, payload } = req.body;

    // Action A: PUSH (Client sending unsynced local records to Cloud)
    if (action === 'push') {
      if (!table || !ALLOWED_TABLES.has(table)) {
        return res.status(400).json({ error: `Invalid or disallowed table: ${table}` });
      }

      if (!payload || !Array.isArray(payload) || payload.length === 0) {
        return res.status(200).json({ success: true, count: 0 });
      }

      const { error } = await supabase
        .from(table)
        .upsert(payload, { onConflict: 'id' });

      if (error) {
        return res.status(500).json({ error: `Supabase push failed for ${table}`, message: error.message });
      }

      return res.status(200).json({
        success: true,
        action: 'push',
        table,
        count: payload.length
      });
    }

    // Action B: PULL (Client requesting remote updates for a specific table)
    if (action === 'pull') {
      if (!table || !ALLOWED_TABLES.has(table)) {
        return res.status(400).json({ error: `Invalid or disallowed table: ${table}` });
      }

      const { data, error } = await supabase
        .from(table)
        .select('*');

      if (error) {
        return res.status(500).json({ error: `Supabase pull failed for ${table}`, message: error.message });
      }

      return res.status(200).json({
        success: true,
        action: 'pull',
        table,
        rows: data || []
      });
    }

    // Action C: PULL_ALL (Complete synchronization download for newly initialized device)
    if (action === 'pull_all') {
      const results = {};
      for (const tbl of ALLOWED_TABLES) {
        try {
          const { data, error } = await supabase.from(tbl).select('*');
          results[tbl] = error ? [] : (data || []);
        } catch {
          results[tbl] = [];
        }
      }

      return res.status(200).json({
        success: true,
        action: 'pull_all',
        data: results
      });
    }

    return res.status(400).json({ error: 'Unknown sync action. Expected "push", "pull", or "pull_all".' });
  } catch (err) {
    console.error('Sync Error:', err);
    res.status(500).json({ error: 'Internal sync server error', message: err.message });
  }
});

// Fallback 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found', path: req.originalUrl });
});

// Start Server
const server = app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`SakhiNidhi Standalone Backend Service`);
  console.log(`Server listening on port: ${PORT}`);
  console.log(`Environment: ${NODE_ENV}`);
  console.log(`Supabase URL: ${SUPABASE_URL}`);
  console.log(`Health Check: http://localhost:${PORT}/health`);
  console.log(`====================================================`);

  // Auto Keep-Alive / Anti-Sleep Pinger for Render Free Tier
  // Render spins down free web services after 15 minutes of inactivity.
  // Pinging the public /health URL every 12 minutes keeps the container warm 24/7.
  const externalUrl = process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL || 'https://sakhinidhi-backend.onrender.com';
  if (NODE_ENV === 'production' && externalUrl) {
    const PING_INTERVAL_MS = 12 * 60 * 1000; // 12 minutes
    console.log(`[Keep-Alive] Initialized self-ping every 12 mins targeting: ${externalUrl}/health`);

    setInterval(async () => {
      try {
        const pingRes = await fetch(`${externalUrl.replace(/\/+$/, '')}/health`);
        const status = pingRes.status;
        console.log(`[Keep-Alive] Inbound self-ping sent at ${new Date().toISOString()} -> Status: ${status} (Render stayed awake)`);
      } catch (err) {
        console.warn(`[Keep-Alive] Self-ping notice:`, err.message);
      }
    }, PING_INTERVAL_MS);
  }
});

// Graceful Shutdown
function handleShutdown(signal) {
  console.log(`Received ${signal}. Gracefully closing HTTP server...`);
  server.close(() => {
    console.log('HTTP server closed. Exiting process.');
    process.exit(0);
  });
}

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));

