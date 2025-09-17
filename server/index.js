import express from 'express'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import slowDown from 'express-slow-down'
import { randomBytes } from 'node:crypto'
import argon2 from 'argon2'
import path from 'node:path'
import fs from 'node:fs'
import { db, upsertAdmin, getUserByUsername, createSession, getSession, deleteSession, deleteExpiredSessions } from './db.js'

const app = express()
const PORT = Number(process.env.PORT || 5174)
const NODE_ENV = process.env.NODE_ENV || 'development'
const isProd = NODE_ENV === 'production'
const COOKIE_NAME = 'sid'
const COOKIE_DOMAIN = process.env.COOKIE_DOMAIN || undefined // e.g. 'qr.maninfini.com'

// Behind reverse proxy like Nginx
app.set('trust proxy', 1)

// Security headers + content security policy (strict in production)
const cspDirectives = {
  defaultSrc: ["'self'"],
  baseUri: ["'self'"],
  objectSrc: ["'none'"],
  frameAncestors: ["'none'"],
  styleSrc: ["'self'", "'unsafe-inline'"], // allow Tailwind + small inline styles
  imgSrc: ["'self'", 'data:'],
  fontSrc: ["'self'", 'data:'],
  scriptSrc: ["'self'"],
  connectSrc: ["'self'"],
  upgradeInsecureRequests: [],
}
app.use(
  helmet({
    contentSecurityPolicy: isProd ? { directives: cspDirectives } : false,
  })
)
app.use(express.json({ limit: '32kb' }))
app.use(cookieParser())

// In development, allow the Vite dev server origin so direct calls to :5174 work
if (!isProd) {
  const corsOptions = {
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  }
  app.use(cors(corsOptions))
  app.options('*', cors(corsOptions))
}

// Background task: purge expired sessions hourly
setInterval(deleteExpiredSessions, 60 * 60 * 1000).unref()

// Ensure admin exists (hash from env with fallback to given password)
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin'
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'asdnawirnqwodnaos124124188$#$#!#'
const adminHash = await argon2.hash(ADMIN_PASSWORD, { type: argon2.argon2id })
upsertAdmin(ADMIN_USERNAME, adminHash)

// Login protections
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
})
const loginSlowdown = slowDown({
  windowMs: 15 * 60 * 1000,
  delayAfter: 5,
  delayMs: () => 300,
})

function issueCookie(res, sid) {
  res.cookie(COOKIE_NAME, sid, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    domain: COOKIE_DOMAIN,
    maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
  })
}

function clearCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    domain: COOKIE_DOMAIN,
  })
}

app.post('/api/login', loginLimiter, loginSlowdown, async (req, res) => {
  try {
    const { username, password } = req.body || {}
    if (typeof username !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Invalid payload' })
    }
    const user = getUserByUsername(username)
    if (!user) return res.status(401).json({ error: 'Invalid credentials' })
    const ok = await argon2.verify(user.password_hash, password)
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' })

    const sid = randomBytes(32).toString('hex')
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .replace('T', ' ')
      .replace('Z', '')
    createSession({
      id: sid,
      user_id: user.id,
      expires_at: expiresAt,
      ip: req.ip,
      user_agent: String(req.headers['user-agent'] || ''),
    })
    issueCookie(res, sid)
    return res.json({ ok: true, username: user.username })
  } catch (e) {
    console.error(e)
    return res.status(500).json({ error: 'Server error' })
  }
})

app.post('/api/logout', (req, res) => {
  const sid = req.cookies?.[COOKIE_NAME]
  if (sid) deleteSession(sid)
  clearCookie(res)
  return res.json({ ok: true })
})

app.get('/api/health', (req, res) => {
  return res.json({ ok: true, env: NODE_ENV })
})

app.get('/api/me', (req, res) => {
  const sid = req.cookies?.[COOKIE_NAME]
  if (!sid) return res.status(401).json({ authenticated: false })
  const s = getSession(sid)
  if (!s) {
    clearCookie(res)
    return res.status(401).json({ authenticated: false })
  }
  // Optionally extend session on activity
  return res.json({ authenticated: true, username: ADMIN_USERNAME })
})

// Serve production build
const distPath = path.resolve(process.cwd(), 'dist')
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath))
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next()
    res.sendFile(path.join(distPath, 'index.html'))
  })
}

app.listen(PORT, () => {
  console.log(`[api] listening on http://localhost:${PORT} (${NODE_ENV})`)
})
