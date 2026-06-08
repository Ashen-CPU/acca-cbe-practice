'use client'

import { useState } from 'react'
import { useAppStore } from '@/stores/app-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { GraduationCap, ArrowRight, Zap, BookOpen, ShieldCheck } from 'lucide-react'

export function LoginView() {
  const [loading, setLoading] = useState(false)
  const { setCurrentUser, navigate } = useAppStore()

  const handleLogin = async () => {
    setLoading(true)
    try {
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
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-emerald-500/5 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-blue-500/5 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-emerald-500/3 blur-3xl" />
      </div>

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-emerald-500 to-emerald-700 shadow-lg shadow-emerald-500/25 mb-5">
            <GraduationCap className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-white tracking-tight">ExamRoom</h1>
          <p className="text-slate-400 mt-2 text-lg">Your personal exam practice simulator</p>
        </div>

        <Card className="shadow-2xl border-slate-700/50 bg-slate-800/50 backdrop-blur-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-white text-xl">Welcome back</CardTitle>
            <CardDescription className="text-slate-400">Sign in to access your practice rooms</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <Button
              className="w-full h-12 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-semibold text-base shadow-lg shadow-emerald-500/25 transition-all duration-200"
              onClick={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                  Setting up your room...
                </span>
              ) : (
                <>
                  Enter ExamRoom
                  <ArrowRight className="ml-2 w-5 h-5" />
                </>
              )}
            </Button>

            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="text-center p-3 rounded-xl bg-slate-700/30 border border-slate-700/50">
                <Zap className="w-5 h-5 text-amber-400 mx-auto mb-1.5" />
                <p className="text-xs text-slate-400 font-medium">Practice Mode</p>
              </div>
              <div className="text-center p-3 rounded-xl bg-slate-700/30 border border-slate-700/50">
                <BookOpen className="w-5 h-5 text-blue-400 mx-auto mb-1.5" />
                <p className="text-xs text-slate-400 font-medium">Notebook Mode</p>
              </div>
              <div className="text-center p-3 rounded-xl bg-slate-700/30 border border-slate-700/50">
                <ShieldCheck className="w-5 h-5 text-emerald-400 mx-auto mb-1.5" />
                <p className="text-xs text-slate-400 font-medium">Full Tools</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-500 mt-4">
          Demo mode — pre-loaded with sample exam content
        </p>
      </div>
    </div>
  )
}
