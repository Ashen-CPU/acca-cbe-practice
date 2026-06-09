'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/stores/app-store'
import { DashboardView } from '@/components/dashboard/dashboard-view'
import { SubjectView } from '@/components/dashboard/subject-view'
import { PracticeView } from '@/components/workspace/practice-view'
import { NotebookView } from '@/components/workspace/notebook-view'
import { HistoryView } from '@/components/workspace/history-view'
import { ImportView } from '@/components/workspace/import-view'
import { HashtagView } from '@/components/workspace/hashtag-view'

export default function Home() {
  const { currentView, currentUser, setCurrentUser, navigate } = useAppStore()
  const [booting, setBooting] = useState(true)
  const [bootError, setBootError] = useState<string | null>(null)

  // Auto-seed & boot — bulletproof with retries
  useEffect(() => {
    const boot = async () => {
      try {
        // Step 1: Seed (idempotent — skips if already seeded)
        const seedRes = await fetch('/api/seed')
        if (!seedRes.ok) {
          const errText = await seedRes.text().catch(() => 'Unknown error')
          console.error('Seed failed:', seedRes.status, errText)
          throw new Error(`Seed failed: ${seedRes.status}`)
        }

        // Step 2: Get user
        const dashRes = await fetch('/api/dashboard')
        if (!dashRes.ok) {
          const errText = await dashRes.text().catch(() => 'Unknown error')
          console.error('Dashboard fetch failed:', dashRes.status, errText)
          throw new Error(`Dashboard failed: ${dashRes.status}`)
        }
        const dashData = await dashRes.json()

        if (dashData.user && !currentUser) {
          setCurrentUser(dashData.user)
        }

        setBootError(null)
      } catch (e) {
        console.error('Boot error:', e)
        setBootError(e instanceof Error ? e.message : 'Failed to boot')
      } finally {
        setBooting(false)
      }
    }
    boot()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Show splash while booting
  if (booting) {
    return (
      <div className="min-h-screen bg-[#0a0f1a] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-pulse w-10 h-10 rounded-xl bg-emerald-500/20" />
          <span className="text-slate-500 text-sm">Loading ExamRoom...</span>
        </div>
      </div>
    )
  }

  // Show boot error with retry
  if (bootError) {
    return (
      <div className="min-h-screen bg-[#0a0f1a] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center px-4">
          <div className="w-12 h-12 rounded-xl bg-red-500/20 flex items-center justify-center">
            <span className="text-red-400 text-xl">!</span>
          </div>
          <div>
            <h2 className="text-white text-lg font-semibold mb-1">Something went wrong</h2>
            <p className="text-slate-400 text-sm">{bootError}</p>
          </div>
          <button
            onClick={() => { setBooting(true); setBootError(null); window.location.reload() }}
            className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  // If still on login view (stale persist), redirect to dashboard
  if (currentView.type === 'login') {
    navigate({ type: 'dashboard' })
  }

  switch (currentView.type) {
    case 'dashboard':
      return <DashboardView />
    case 'subject':
      return <SubjectView subjectId={currentView.subjectId} />
    case 'workspace':
      return <WorkspaceLoader workspaceId={currentView.workspaceId} />
    case 'history':
      return <HistoryView workspaceId={currentView.workspaceId} />
    case 'hashtag':
      return <HashtagView tagName={currentView.tagName} />
    default:
      return <DashboardView />
  }
}

function WorkspaceLoader({ workspaceId }: { workspaceId: string }) {
  const [workspaceType, setWorkspaceType] = useState<string | null>(null)
  const [questionCount, setQuestionCount] = useState<number>(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchType = async () => {
      try {
        const res = await fetch(`/api/workspace?workspaceId=${workspaceId}`)
        const data = await res.json()
        setWorkspaceType(data.type)
        setQuestionCount(data.questions?.length || 0)
      } catch (error) {
        console.error('Failed to determine workspace type:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchType()
  }, [workspaceId])

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0f1a] flex items-center justify-center">
        <div className="animate-pulse text-slate-500">Loading workspace...</div>
      </div>
    )
  }

  if (workspaceType === 'PRACTICE') {
    if (questionCount === 0) {
      return (
        <ImportView
          workspaceId={workspaceId}
          workspaceName="Practice Exam"
          onImportComplete={() => window.location.reload()}
          onBack={() => useAppStore.getState().goBack()}
        />
      )
    }
    return <PracticeView workspaceId={workspaceId} />
  }
  return <NotebookView workspaceId={workspaceId} />
}
