import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card.jsx'
import { Label } from './ui/label.jsx'
import { Input } from './ui/input.jsx'
import { Button } from './ui/button.jsx'
import { toast } from 'sonner'

export default function Login({ onSuccess }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    try {
      // Try via same-origin proxy first (Vite dev)
      let res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, password }),
      })
      if (!res.ok && res.status === 404) {
        // Fallback: direct API port (works if API is running and CORS is enabled in dev)
        res = await fetch('http://localhost:5174/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ username, password }),
        })
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        if (res.status === 404) {
          throw new Error('API not found. Please run "npm run dev" to start both web + API, or start the API on :5174')
        }
        throw new Error(data.error || `Login failed (HTTP ${res.status})`)
      }
      toast.success('Logged in')
      onSuccess?.()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen grid place-items-center bg-gradient-to-b from-background via-background to-background">
      <Card className="w-[92vw] max-w-md shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Admin Login</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" placeholder="admin" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="••••••••" />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign in'}
            </Button>
            <p className="text-xs text-muted-foreground text-center">Only the admin can access the app.</p>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
