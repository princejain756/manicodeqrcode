import React, { useEffect, useState } from 'react'
import Login from './components/Login.jsx'

export default function AuthGate({ children }) {
  const [auth, setAuth] = useState({ loading: true, ok: false })

  async function check() {
    try {
      // Try via proxy first
      let res = await fetch('/api/me', { credentials: 'include' })
      if (!res.ok && res.status === 404) {
        // Fallback to direct API on :5174 (dev-only CORS allowed)
        res = await fetch('http://localhost:5174/api/me', { credentials: 'include' })
      }
      if (!res.ok) return setAuth({ loading: false, ok: false })
      const data = await res.json()
      setAuth({ loading: false, ok: !!data?.authenticated })
    } catch (e) {
      setAuth({ loading: false, ok: false })
    }
  }

  useEffect(() => { check() }, [])

  if (auth.loading) {
    return (
      <div className="min-h-screen grid place-items-center">
        <div className="text-sm text-muted-foreground">Loading…</div>
      </div>
    )
  }

  if (!auth.ok) return <Login onSuccess={check} />
  return children
}
