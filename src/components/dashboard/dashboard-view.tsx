'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/stores/app-store'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  Briefcase, Receipt, BarChart3, ShieldCheck,
  BookOpen, Clock, CheckCircle2, ArrowRight, FolderOpen, Plus
} from 'lucide-react'

interface Subject {
  id: string
  name: string
  description: string | null
  color: string
  icon: string | null
  chapters: Chapter[]
}

interface Chapter {
  id: string
  name: string
  workspaces: Workspace[]
}

interface Workspace {
  id: string
  name: string
  type: string
  description: string | null
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Briefcase, Receipt, BarChart3, ShieldCheck,
}

export function DashboardView() {
  const { currentUser, navigate } = useAppStore()
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch('/api/dashboard')
        const data = await res.json()
        setSubjects(data.subjects || [])
      } catch (error) {
        console.error('Failed to fetch dashboard:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  const getTotalWorkspaces = () => {
    return subjects.reduce((acc, s) =>
      acc + s.chapters.reduce((a, c) => a + c.workspaces.length, 0), 0)
  }

  const getPracticeWorkspaces = () => {
    return subjects.reduce((acc, s) =>
      acc + s.chapters.reduce((a, c) => a + c.workspaces.filter(w => w.type === 'PRACTICE').length, 0), 0)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-pulse text-slate-400">Loading your exam room...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">ExamRoom</h1>
                <p className="text-sm text-slate-500">Welcome back, {currentUser?.name || 'Student'}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-4 text-sm text-slate-500">
                <span className="flex items-center gap-1"><FolderOpen className="w-4 h-4" /> {subjects.length} Subjects</span>
                <span className="flex items-center gap-1"><BookOpen className="w-4 h-4" /> {getTotalWorkspaces()} Workspaces</span>
                <span className="flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> {getPracticeWorkspaces()} Practice</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-slate-900">Your Study Bookshelf</h2>
          <p className="text-slate-500 mt-1">Organize your study material by subject, chapter, and workspace</p>
        </div>

        {/* Subject Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {subjects.map((subject) => {
            const IconComp = iconMap[subject.icon || 'Briefcase'] || Briefcase
            const totalWorkspaces = subject.chapters.reduce((a, c) => a + c.workspaces.length, 0)
            const practiceCount = subject.chapters.reduce((a, c) => a + c.workspaces.filter(w => w.type === 'PRACTICE').length, 0)
            const notebookCount = subject.chapters.reduce((a, c) => a + c.workspaces.filter(w => w.type === 'NOTEBOOK').length, 0)

            return (
              <Card
                key={subject.id}
                className="border-slate-200 hover:shadow-lg transition-all duration-200 cursor-pointer group overflow-hidden"
                onClick={() => navigate({ type: 'subject', subjectId: subject.id })}
              >
                <div className="h-1.5" style={{ backgroundColor: subject.color }} />
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center"
                        style={{ backgroundColor: `${subject.color}15`, color: subject.color }}
                      >
                        <IconComp className="w-6 h-6" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">{subject.name}</CardTitle>
                        <CardDescription className="mt-0.5">{subject.description}</CardDescription>
                      </div>
                    </div>
                    <ArrowRight className="w-5 h-5 text-slate-300 group-hover:text-slate-500 transition-colors mt-1" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 text-sm">
                    <span className="text-slate-500">{subject.chapters.length} chapters</span>
                    <Badge variant="secondary" className="text-xs">
                      <Clock className="w-3 h-3 mr-1" /> {practiceCount} Practice
                    </Badge>
                    <Badge variant="secondary" className="text-xs">
                      <BookOpen className="w-3 h-3 mr-1" /> {notebookCount} Notebook
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>
    </div>
  )
}
