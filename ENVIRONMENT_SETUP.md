# SakhiNidhi environment setup

The current source uses a Node/Express backend (`backend/server.js`) and Supabase as its cloud data service. The browser and Android clients call the backend; they must not contain the Supabase service-role/secret key.

## Which database should be used?

Use **Supabase PostgreSQL** for the shared cloud database. It fits the existing Supabase client and SQL schema in this repository. Keep SQLite on Android and IndexedDB/Dexie in the browser for offline/local operation; synchronize through the backend when connectivity returns.

Do not create a second unrelated database (such as a separate hosted MySQL instance) for this codebase unless the backend is deliberately migrated.

## Local setup

1. Copy the root `.env.example` to `.env.local` for Vite.
2. Copy `backend/.env.example` to `backend/.env` and set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from the Supabase project.
3. Copy `mobile/.env.example` to `mobile/.env`. For a physical phone, set `EXPO_PUBLIC_BACKEND_URL` to the development computer's LAN IP and backend port, for example `http://192.168.1.10:5000`.
4. Start the backend from the `backend` directory with `npm install` then `npm run dev`.
5. Start the browser from the repository root, or the Expo app from `mobile`, using the project's existing scripts.

## Security

- Never commit `.env`, `.env.local`, or actual credentials.
- Never put `SUPABASE_SERVICE_ROLE_KEY` in browser or Expo variables.
- The public/publishable Supabase key is not a substitute for backend authorization; if a client SDK is added later, enable and test Row Level Security for every exposed table.
- The backend currently accepts the legacy variable names `SUPABASE_KEY` and `SUPABASE_ANON_KEY` as fallbacks, but the template intentionally uses the server-only service-role/secret key for privileged sync operations. Review table policies and backend authorization before production use.
