# Contact QR Maker with Admin Login

Single-user, admin-gated app to generate vCard QR codes with an optional center logo.

## Quick Start (Dev)

1. Install deps: `npm install`
2. Run both servers: `npm run dev`
   - Web (Vite): http://localhost:5173
   - API (Express): http://localhost:5174

The Vite dev server proxies `/api/*` to the API.

Tip: If `/api/*` returns 404 from the frontend, the app will automatically fall back to calling the API at `http://localhost:5174` (CORS is enabled in dev). Make sure the API is running.

## Production

1. Build frontend: `npm run build`
2. Set environment variables (recommended):
   - `NODE_ENV=production`
   - `PORT=5174` (or your choice)
   - `ADMIN_USERNAME=admin`
   - `ADMIN_PASSWORD=<strong unique password>`
   - `COOKIE_DOMAIN=qr.maninfini.com` (your real domain)
3. Start API (serves built frontend from `dist/`): `npm start`

Serve behind nginx/Caddy with HTTPS. Example nginx (snippet):

```
server {
  server_name qr.maninfini.com;
  listen 443 ssl http2;
  # ssl config ...

  location / {
    proxy_pass http://127.0.0.1:5174;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

## Security Notes

- Passwords are hashed with Argon2id and never stored in plaintext.
- Sessions use httpOnly, sameSite=Lax cookies; `secure` is on in production.
- Brute-force protection: rate-limiting + request slowdown on `/api/login`.
- Express `helmet` adds hardening headers; adjust CSP for stricter policies.
- Set `ADMIN_PASSWORD` and do not rely on the default.
- Ensure HTTPS on your VPS and set `COOKIE_DOMAIN` to your domain.

## Project Structure

- `server/` — Express API + SQLite (better-sqlite3)
- `src/` — React app (Tailwind CSS, simple UI components)
- `dist/` — production build (served by the API)
