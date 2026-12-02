/**
 * SakhiNidhi Secure Cloud Sync API Proxy (Serverless Function)
 * Runs exclusively on the backend server (Vercel Node.js runtime).
 * Database keys & Supabase credentials are NEVER exposed to client browsers or dev tools.
 */

// Supabase backend credentials from server environment variables
const SUPABASE_URL = (
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  ''
).replace(/\/+$/, '');

const SUPABASE_KEY = (
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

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

// In-Memory Rate Limiter (Sliding Window per IP)
// Protects against API flooding, DDoS & brute force scrapers (Max 60 requests / 60 seconds per IP)
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 60;
const ipRequests = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const userTimestamps = ipRequests.get(ip) || [];

  const activeTimestamps = userTimestamps.filter(t => t > windowStart);
  if (activeTimestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    ipRequests.set(ip, activeTimestamps);
    return true;
  }

  activeTimestamps.push(now);
  ipRequests.set(ip, activeTimestamps);

  // Periodic pruning if cache exceeds 3,000 entries
  if (ipRequests.size > 3000) {
    for (const [k, v] of ipRequests.entries()) {
      if (!v.length || v[v.length - 1] < windowStart) {
        ipRequests.delete(k);
      }
    }
  }

  return false;
}

const ALLOWED_ORIGINS = new Set([
  'https://sakhinidhi.app',
  'https://sakhi-nidhi.vercel.app',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:4173',
  'capacitor://localhost',
  'http://localhost',
  'https://localhost',
  ...(process.env.CORS_ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)
]);

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    return ALLOWED_ORIGINS.has(new URL(origin).origin);
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  // Strict CORS Configuration
  const requestOrigin = req.headers?.origin;
  res.setHeader('Vary', 'Origin');
  if (requestOrigin) {
    if (!isOriginAllowed(requestOrigin)) {
      return res.status(403).json({ error: 'Forbidden', message: 'Origin not allowed by CORS policy.' });
    }
    res.setHeader('Access-Control-Allow-Origin', requestOrigin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // 1. Rate Limiting Check
  const clientIp = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown';
  if (isRateLimited(clientIp)) {
    res.setHeader('Retry-After', '60');
    return res.status(429).json({
      error: 'Too Many Requests',
      message: 'Rate limit exceeded (60 requests/minute). Please wait before making more requests.'
    });
  }

  // 2. Maximum Payload Size Guard (10 MB max - safe upper limit for SHG accounts & records)
  const contentLength = parseInt(req.headers['content-length'] || '0', 10);
  if (contentLength > 10 * 1024 * 1024) {
    return res.status(413).json({
      error: 'Payload Too Large',
      message: 'Request payload exceeds the 10 MB limit.'
    });
  }

  // Handle GET requests (e.g., list groups, status check)
  if (req.method === 'GET') {
    const action = req.query?.action || 'status';

    if (action === 'groups') {
      if (!SUPABASE_URL || !SUPABASE_KEY) {
        return res.status(503).json({
          error: 'Service Unavailable',
          message: 'Supabase credentials are not configured on the server.'
        });
      }
      try {
        const resp = await fetch(`${SUPABASE_URL}/rest/v1/groups?select=*`, {
          headers: {
            'apikey': SUPABASE_KEY,
            'Authorization': `Bearer ${SUPABASE_KEY}`
          }
        });
        const data = await resp.json();
        return res.status(resp.status).json(data);
      } catch (err) {
        return res.status(500).json({ error: 'Failed to fetch groups', message: err.message });
      }
    }

    return res.status(200).json({
      status: 'active',
      service: 'SakhiNidhi Secure Backend Sync',
      configured: Boolean(SUPABASE_URL && SUPABASE_KEY)
    });
  }

  // Handle POST requests
  if (req.method === 'POST') {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      return res.status(503).json({
        error: 'Service Unavailable',
        message: 'Supabase credentials are not configured on the server.'
      });
    }
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const { action, table, payload } = body;

      // 1. PUSH: Upsert rows to a table
      if (action === 'push') {
        if (!table || !ALLOWED_TABLES.has(table)) {
          return res.status(400).json({ error: 'Invalid or missing table name' });
        }
        if (!payload || !Array.isArray(payload) || payload.length === 0) {
          return res.status(200).json({ success: true, count: 0 });
        }

        const resp = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
          method: 'POST',
          headers: {
            'apikey': SUPABASE_KEY,
            'Authorization': `Bearer ${SUPABASE_KEY}`,
            'Content-Type': 'application/json',
            'Prefer': 'resolution=merge-duplicates'
          },
          body: JSON.stringify(payload)
        });

        if (!resp.ok) {
          const errText = await resp.text();
          return res.status(resp.status).json({ error: `Supabase error on ${table}`, details: errText });
        }

        return res.status(200).json({ success: true, count: payload.length });
      }

      // 2. PULL: Fetch rows for a table
      if (action === 'pull') {
        if (!table || !ALLOWED_TABLES.has(table)) {
          return res.status(400).json({ error: 'Invalid or missing table name' });
        }

        const resp = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*`, {
          headers: {
            'apikey': SUPABASE_KEY,
            'Authorization': `Bearer ${SUPABASE_KEY}`
          }
        });

        if (!resp.ok) {
          const errText = await resp.text();
          return res.status(resp.status).json({ error: `Supabase error pulling ${table}`, details: errText });
        }

        const rows = await resp.json();
        return res.status(200).json({ success: true, table, rows });
      }

      // 3. PULL_ALL: Fetch all tables for complete sync
      if (action === 'pull_all') {
        const results = {};
        for (const tbl of ALLOWED_TABLES) {
          try {
            const resp = await fetch(`${SUPABASE_URL}/rest/v1/${tbl}?select=*`, {
              headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
              }
            });
            if (resp.ok) {
              results[tbl] = await resp.json();
            } else {
              results[tbl] = [];
            }
          } catch {
            results[tbl] = [];
          }
        }
        return res.status(200).json({ success: true, data: results });
      }

      return res.status(400).json({ error: 'Unknown action specified' });
    } catch (err) {
      return res.status(500).json({ error: 'Internal sync error', message: err.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

