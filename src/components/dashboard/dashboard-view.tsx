'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAppStore } from '@/stores/app-store'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  Briefcase, Receipt, BarChart3, ShieldCheck, BookOpen, Clock,
  CheckCircle2, ArrowRight, FolderOpen, Plus, TrendingUp, Target,
  Trophy, Flame, ChevronRight, PenTool, Play, Zap, Star, Hash, Loader2
} from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { motion } from 'framer-motion'
import { useToast } from '@/hooks/use-toast'

interface Chapter { id: string; name: string; workspaces: Workspace[] }
interface Workspace { id: string; name: string; type: string; description: string | null }
interface Subject {
  id: string; name: string; description: string | null; color: string; icon: string | null; chapters: Chapter[]
}

interface ExamAttemptSummary {
  id: string; workspaceId: string; score: number; totalPoints: number; percentage: number;
  correctCount: number; wrongCount: number; skippedCount: number; timeTakenSeconds: number;
  completedAt: string; workspace?: { name: string; chapter?: { name: string; subject?: { name: string; color: string } } }
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Briefcase, Receipt, BarChart3, ShieldCheck,
}

const COLORS = [
  { name: 'Emerald', value: '#059669' },
  { name: 'Red', value: '#dc2626' },
  { name: 'Blue', value: '#2563eb' },
  { name: 'Purple', value: '#7c3aed' },
  { name: 'Amber', value: '#d97706' },
  { name: 'Pink', value: '#db2777' },
  { name: 'Teal', value: '#0d9488' },
  { name: 'Indigo', value: '#4f46e5' },
]

const ICONS = ['Briefcase', 'Receipt', 'BarChart3', 'ShieldCheck']

export function DashboardView() {
  const { currentUser, setCurrentUser, navigate, setExamAttempts, xp, level, streak, longestStreak, badges, recentTags } = useAppStore()
  const { toast } = useToast()
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [attempts, setAttempts] = useState<ExamAttemptSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newSubject, setNewSubject] = useState({ name: '', description: '', color: '#059669', icon: 'Briefcase' })

  // Fetch current user ID — tries multiple strategies to resolve the user
  const ensureUserId = async (): Promise<string | null> => {
    // Strategy 1: Check Zustand store (may be hydrated from localStorage)
    if (currentUser?.id) {
      console.log('[ensureUserId] Found in Zustand store:', currentUser.id)
      return currentUser.id
    }

    // Strategy 2: Fetch from dashboard API
    try {
      console.log('[ensureUserId] Fetching from /api/dashboard...')
      const res = await fetch('/api/dashboard')
      if (!res.ok) {
        const errText = await res.text().catch(() => '')
        console.error('[ensureUserId] Dashboard API returned:', res.status, errText)
        return null
      }
      const data = await res.json()
      if (data.user) {
        console.log('[ensureUserId] Got user from API:', data.user.id)
        setCurrentUser(data.user)
        return data.user.id
      }
    } catch (e) {
      console.error('[ensureUserId] Failed to fetch user:', e)
    }
    return null
  }

  const refreshSubjects = async () => {
    try {
      const dashRes = await fetch('/api/dashboard')
      if (dashRes.ok) {
        const dashData = await dashRes.json()
        setSubjects(dashData.subjects || [])
      }
    } catch (e) {
      console.error('Failed to refresh subjects:', e)
    }
  }

  // Fetch dashboard data — runs ONCE on mount (no dependency on currentUser to avoid re-runs)
  useEffect(() => {
    let cancelled = false
    const fetchData = async () => {
      try {
        const dashRes = await fetch('/api/dashboard')
        if (!dashRes.ok) {
          const errText = await dashRes.text().catch(() => '')
          console.error('[Dashboard] /api/dashboard returned:', dashRes.status, errText)
          throw new Error(`Dashboard API error: ${dashRes.status}`)
        }
        const dashData = await dashRes.json()
        if (cancelled) return

        setSubjects(dashData.subjects || [])

        // Always set currentUser from API response (fresh from DB)
        if (dashData.user) {
          setCurrentUser(dashData.user)
        }

        // Fetch attempts with the user ID from the API response
        const userId = dashData.user?.id
        if (userId) {
          const attemptRes = await fetch(`/api/exam-attempt?userId=${userId}`)
          if (attemptRes.ok && !cancelled) {
            const attemptData = await attemptRes.json()
            setAttempts(attemptData)
            setExamAttempts(attemptData)
          }
        }
      } catch (error) {
        if (cancelled) return
        console.error('[Dashboard] Failed to fetch:', error)
        toast({ title: 'Error', description: 'Failed to load dashboard data', variant: 'destructive' })
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchData()
    return () => { cancelled = true }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleCreateSubject = async () => {
    if (!newSubject.name.trim()) {
      toast({ title: 'Name required', description: 'Please enter a subject name', variant: 'destructive' })
      return
    }

    setCreating(true)
    try {
      // Step 1: Resolve user ID with detailed logging
      const userId = await ensureUserId()
      if (!userId) {
        console.error('[CreateSubject] No user ID available — DB may be down')
        toast({
          title: 'Connection failed',
          description: 'Could not connect to the database. Please check your internet connection and refresh the page.',
          variant: 'destructive',
        })
        return
      }

      console.log('[CreateSubject] Creating with userId:', userId, 'name:', newSubject.name)

      // Step 2: Call the API
      const res = await fetch('/api/crud', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createSubject',
          data: {
            userId,
            name: newSubject.name.trim(),
            description: newSubject.description.trim() || null,
            color: newSubject.color,
            icon: newSubject.icon,
          },
        }),
      })

      const resData = await res.json().catch(() => ({ raw: 'non-json response' }))
      console.log('[CreateSubject] API response:', res.status, resData)

      if (res.ok) {
        // Success — close dialog, reset form, refresh list
        const createdName = newSubject.name.trim()
        setCreateOpen(false)
        setNewSubject({ name: '', description: '', color: '#059669', icon: 'Briefcase' })
        await refreshSubjects()
        toast({ title: 'Subject created!', description: `${createdName} has been added to your bookshelf` })
      } else {
        console.error('[CreateSubject] API error:', res.status, resData)
        toast({
          title: 'Failed to create subject',
          description: resData.error || `Server error (${res.status}). Please try again.`,
          variant: 'destructive',
        })
      }
    } catch (error) {
      console.error('[CreateSubject] Network error:', error)
      toast({
        title: 'Network error',
        description: 'Could not reach the server. Please check your internet connection.',
        variant: 'destructive',
      })
    } finally {
      setCreating(false)
    }
  }

  const getTotalWorkspaces = () => subjects.reduce((a, s) => a + s.chapters.reduce((b, c) => b + c.workspaces.length, 0), 0)
  const getPracticeCount = () => subjects.reduce((a, s) => a + s.chapters.reduce((b, c) => b + c.workspaces.filter(w => w.type === 'PRACTICE').length, 0), 0)
  const getNotebookCount = () => subjects.reduce((a, s) => a + s.chapters.reduce((b, c) => b + c.workspaces.filter(w => w.type === 'NOTEBOOK').length, 0), 0)

  const avgScore = attempts.length > 0
    ? Math.round(attempts.reduce((a, t) => a + t.percentage, 0) / attempts.length)
    : 0

  const bestScore = attempts.length > 0
    ? Math.round(Math.max(...attempts.map(a => a.percentage)))
    : 0

  const totalTimeMin = Math.round(attempts.reduce((a, t) => a + t.timeTakenSeconds, 0) / 60)

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="animate-pulse text-slate-500">Loading your exam room...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-950">
      {/* Header */}
      <div className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <BookOpen className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white tracking-tight">ExamRoom</h1>
                <p className="text-sm text-slate-500">Welcome, {currentUser?.name || 'Student'}</p>
              </div>
            </div>
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger asChild>
                <Button className="bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/20">
                  <Plus className="w-4 h-4 mr-2" /> New Subject
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-slate-900 border-slate-700">
                <DialogHeader>
                  <DialogTitle className="text-white">Create New Subject</DialogTitle>
                  <DialogDescription className="text-slate-400">Add a new subject to your study bookshelf</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 pt-2">
                  <div className="space-y-2">
                    <Label className="text-slate-300">Subject Name</Label>
                    <Input
                      value={newSubject.name}
                      onChange={(e) => setNewSubject(p => ({ ...p, name: e.target.value }))}
                      placeholder="e.g., Management Accounting"
                      className="bg-slate-800 border-slate-700 text-white"
                      autoFocus
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-slate-300">Description</Label>
                    <Input
                      value={newSubject.description}
                      onChange={(e) => setNewSubject(p => ({ ...p, description: e.target.value }))}
                      placeholder="Brief description"
                      className="bg-slate-800 border-slate-700 text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-slate-300">Color</Label>
                    <div className="flex flex-wrap gap-2">
                      {COLORS.map(c => (
                        <button
                          key={c.value}
                          onClick={() => setNewSubject(p => ({ ...p, color: c.value }))}
                          className={`w-8 h-8 rounded-lg transition-all ${
                            newSubject.color === c.value ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900 scale-110' : 'hover:scale-105'
                          }`}
                          style={{ backgroundColor: c.value }}
                          title={c.name}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-slate-300">Icon</Label>
                    <div className="flex gap-2">
                      {ICONS.map(ic => {
                        const Ic = iconMap[ic] || Briefcase
                        return (
                          <button
                            key={ic}
                            onClick={() => setNewSubject(p => ({ ...p, icon: ic }))}
                            className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all ${
                              newSubject.icon === ic ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            <Ic className="w-5 h-5" />
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  <Button
                    onClick={handleCreateSubject}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white"
                    disabled={!newSubject.name.trim() || creating}
                  >
                    {creating ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Creating...</>
                    ) : (
                      'Create Subject'
                    )}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Stats Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Subjects', value: subjects.length, icon: FolderOpen, color: 'text-blue-400', bg: 'bg-blue-400/10' },
            { label: 'Practice Tests', value: getPracticeCount(), icon: Play, color: 'text-amber-400', bg: 'bg-amber-400/10' },
            { label: 'Avg Score', value: attempts.length > 0 ? `${avgScore}%` : '—', icon: Target, color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
            { label: 'Practice Time', value: totalTimeMin > 0 ? `${totalTimeMin}m` : '—', icon: Clock, color: 'text-purple-400', bg: 'bg-purple-400/10' },
          ].map((stat) => (
            <div key={stat.label} className="bg-slate-900/50 border border-slate-800 rounded-xl p-4">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg ${stat.bg} flex items-center justify-center`}>
                  <stat.icon className={`w-5 h-5 ${stat.color}`} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">{stat.value}</p>
                  <p className="text-xs text-slate-500">{stat.label}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* XP / Level / Streak Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          {/* Level Card */}
          <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                <Star className="w-6 h-6 text-emerald-400" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-white">Level {level}</p>
                  <p className="text-xs text-slate-500">{xp} XP</p>
                </div>
                <p className="text-xs text-emerald-400 font-medium mb-1.5">
                  {level <= 4 ? 'Trainee' : level <= 9 ? 'Associate' : level <= 14 ? 'Qualified' : 'Fellow'}
                </p>
                <div className="w-full bg-slate-800 rounded-full h-1.5">
                  <div className="bg-emerald-500 h-1.5 rounded-full transition-all" style={{ width: `${Math.min(100, ((xp % 300) / 300) * 100)}%` }} />
                </div>
              </div>
            </div>
          </div>

          {/* Streak Card */}
          <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center">
                <Flame className={`w-6 h-6 text-amber-400 ${streak > 0 ? 'flame-icon' : ''}`} />
              </div>
              <div>
                <p className="text-3xl font-bold text-white">{streak}</p>
                <p className="text-xs text-slate-500">Day streak {streak >= 7 ? '🔥' : ''}</p>
                <p className="text-[10px] text-slate-600">Best: {longestStreak} days</p>
              </div>
            </div>
          </div>

          {/* Badges Card */}
          <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center">
                <Trophy className="w-6 h-6 text-purple-400" />
              </div>
              <div>
                <p className="text-3xl font-bold text-white">{badges.length}</p>
                <p className="text-xs text-slate-500">Badges earned</p>
                {badges.length > 0 && (
                  <div className="flex gap-1 mt-1">
                    {badges.slice(0, 3).map(b => (
                      <span key={b.type} className="text-[10px] px-1.5 py-0.5 rounded-full bg-purple-500/10 text-purple-400">{b.name}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Hashtags */}
        {recentTags.length > 0 && (
          <div className="mb-6">
            <h2 className="text-sm font-medium text-slate-400 mb-2 flex items-center gap-1.5">
              <Hash className="w-4 h-4" /> Recent Tags
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {recentTags.map(tag => (
                <button key={tag} onClick={() => navigate({ type: 'hashtag', tagName: tag })}
                  className="hashtag hashtag-blue text-xs">
                  #{tag}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Recent Performance */}
        {attempts.length > 0 && (
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-400" /> Recent Performance
            </h2>
            <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-5">
              <div className="flex items-center gap-8 mb-4">
                <div className="text-center">
                  <p className="text-3xl font-bold text-emerald-400">{bestScore}%</p>
                  <p className="text-xs text-slate-500">Best Score</p>
                </div>
                <div className="text-center">
                  <p className="text-3xl font-bold text-blue-400">{avgScore}%</p>
                  <p className="text-xs text-slate-500">Average</p>
                </div>
                <div className="text-center">
                  <p className="text-3xl font-bold text-amber-400">{attempts.length}</p>
                  <p className="text-xs text-slate-500">Attempts</p>
                </div>
              </div>
              <div className="flex gap-1 items-end h-16">
                {attempts.slice(-10).map((a, i) => (
                  <div key={a.id} className="flex-1 flex flex-col items-center gap-1">
                    <div
                      className="w-full rounded-t transition-all"
                      style={{
                        height: `${Math.max(4, a.percentage * 0.6)}px`,
                        backgroundColor: a.percentage >= 50 ? '#10b981' : '#ef4444',
                        opacity: 0.5 + (i / 10) * 0.5,
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-between text-xs text-slate-600 mt-1">
                <span>Oldest</span>
                <span>Latest</span>
              </div>
            </div>
          </div>
        )}

        {/* Subject Cards */}
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Your Study Bookshelf</h2>
          <p className="text-sm text-slate-500">{getNotebookCount()} notebooks, {getPracticeCount()} practice tests</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {subjects.map((subject, idx) => {
            const IconComp = iconMap[subject.icon || 'Briefcase'] || Briefcase
            const practiceCount = subject.chapters.reduce((a, c) => a + c.workspaces.filter(w => w.type === 'PRACTICE').length, 0)
            const notebookCount = subject.chapters.reduce((a, c) => a + c.workspaces.filter(w => w.type === 'NOTEBOOK').length, 0)
            const subjectAttempts = attempts.filter(a => a.workspace?.chapter?.subject?.name === subject.name)
            const subjectAvg = subjectAttempts.length > 0
              ? Math.round(subjectAttempts.reduce((a, t) => a + t.percentage, 0) / subjectAttempts.length)
              : null

            return (
              <motion.div
                key={subject.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
              >
                <Card
                  className="bg-slate-900/50 border-slate-800 hover:border-slate-700 transition-all duration-300 cursor-pointer group overflow-hidden hover:shadow-lg hover:shadow-black/20"
                  onClick={() => navigate({ type: 'subject', subjectId: subject.id })}
                >
                  <div className="h-1" style={{ backgroundColor: subject.color }} />
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-12 h-12 rounded-xl flex items-center justify-center shadow-lg"
                          style={{ backgroundColor: `${subject.color}20`, color: subject.color }}
                        >
                          <IconComp className="w-6 h-6" />
                        </div>
                        <div>
                          <CardTitle className="text-white text-base">{subject.name}</CardTitle>
                          <CardDescription className="text-slate-500 text-xs mt-0.5">{subject.description}</CardDescription>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-slate-700 group-hover:text-slate-500 transition-colors mt-1" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-slate-500">{subject.chapters.length} chapters</span>
                      <Badge variant="secondary" className="bg-amber-500/10 text-amber-400 border-0 text-[10px]">
                        <Play className="w-3 h-3 mr-0.5" /> {practiceCount}
                      </Badge>
                      <Badge variant="secondary" className="bg-blue-500/10 text-blue-400 border-0 text-[10px]">
                        <PenTool className="w-3 h-3 mr-0.5" /> {notebookCount}
                      </Badge>
                      {subjectAvg !== null && (
                        <Badge variant="secondary" className={`border-0 text-[10px] ${subjectAvg >= 50 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                          <Trophy className="w-3 h-3 mr-0.5" /> {subjectAvg}%
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )
          })}

          {/* Add Subject Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: subjects.length * 0.05 }}
          >
            <Card
              className="bg-slate-900/30 border-slate-800 border-dashed hover:border-slate-600 transition-all duration-300 cursor-pointer group h-full min-h-[140px]"
              onClick={() => setCreateOpen(true)}
            >
              <CardContent className="flex flex-col items-center justify-center h-full py-8">
                <div className="w-12 h-12 rounded-xl bg-slate-800 flex items-center justify-center mb-3 group-hover:bg-emerald-500/20 transition-colors">
                  <Plus className="w-6 h-6 text-slate-500 group-hover:text-emerald-400 transition-colors" />
                </div>
                <p className="text-sm text-slate-500 group-hover:text-slate-300 transition-colors">Add New Subject</p>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
