# 🚀 SakhiNidhi Backend Service

Standalone Cloud API & Bi-Directional Offline Sync Engine for **SakhiNidhi (सखीनिधि)** — India's Rural SHG Micro-Accounting and CKYC Platform.

---

## 🌟 Features

- **Bi-Directional Sync**: Connects Dexie/IndexedDB on web and SQLite/MMKV on React Native with Supabase PostgreSQL.
- **Enterprise Security**: Powered by Helmet, IP rate limiting (120 req/min), CORS protection, and sanitized 10MB payload thresholds.
- **Health & Monitoring**: Real-time `/health` check with database latency tracking and `/api/stats` metrics.
- **Universal Deployment**: Ready to deploy in 1-click on **Render**, **Railway**, **Fly.io**, **Vercel**, or any **Docker / VPS** host.

---

## 🛠️ Local Development

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure your `.env` (optional, defaults provided):
   ```bash
   cp .env.example .env
   ```

4. Start the development server (with hot reload):
   ```bash
   npm run dev
   ```

5. Check health:
   ```bash
   curl http://localhost:5000/health
   ```

---

## 🌐 1-Click Deployment Options

### Option 1: Deploy on Render.com (Recommended Free Tier)
1. Push your repository to GitHub.
2. Log into [Render Dashboard](https://dashboard.render.com).
3. Click **New +** -> **Web Service**.
4. Connect your repo and set:
   - **Root Directory**: `backend`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
5. Add Environment Variables:
   - `SUPABASE_URL`: Your Supabase Project URL
   - `SUPABASE_KEY`: Your Supabase Anon or Service Role Key
6. Click **Deploy Web Service**!

### Option 2: Deploy on Railway.app
1. Go to [Railway](https://railway.app) and create a new project.
2. Select **Deploy from GitHub repo**.
3. In settings, set **Root Directory** to `/backend`.
4. Railway will automatically detect the Dockerfile or Node.js runtime and deploy instantly.

### Option 3: Deploy with Docker (Any VPS / Cloud Server)
```bash
docker build -t sakhinidhi-backend .
docker run -d -p 5000:5000 --env-file .env sakhinidhi-backend
```

---

## 📡 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | System health status, latency, and uptime |
| `GET` | `/api/groups` | List all available SHGs |
| `GET` | `/api/stats` | Aggregated statistics (total members, loans, savings) |
| `POST` | `/api/sync` | Bi-directional offline sync (`push`, `pull`, `pull_all`) |

