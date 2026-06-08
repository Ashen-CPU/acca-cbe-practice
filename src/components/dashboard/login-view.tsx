'use client'

import { useState } from 'react'
import { useAppStore } from '@/stores/app-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { GraduationCap, ArrowRight } from 'lucide-react'

export function LoginView() {
  const [email, setEmail] = useState('student@examroom.com')
  const [name, setName] = useState('Alex Johnson')
  const [loading, setLoading] = useState(false)
  const { setCurrentUser, navigate } = useAppStore()

  const handleLogin = async () => {
    setLoading(true)
    try {
      // Seed the database if needed
      await fetch('/api/seed')
      
      const res = await fetch('/api/dashboard')
      const data = await res.json()

      if (data.user) {
        setCurrentUser(data.user)
        navigate({ type: 'dashboard' })
      }
    } catch (error) {
      console.error('Login error:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-emerald-600 mb-4">
            <GraduationCap className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900">ExamRoom</h1>
          <p className="text-slate-500 mt-2">Your personal exam practice simulator</p>
        </div>

        <Card className="shadow-lg border-slate-200">
          <CardHeader>
            <CardTitle>Welcome back</CardTitle>
            <CardDescription>Sign in to access your practice rooms</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@examroom.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
              />
            </div>
            <Button
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleLogin}
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Enter ExamRoom'}
              <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
            <p className="text-xs text-center text-slate-400 mt-2">
              Demo mode — click Enter to get started with sample exam data
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
