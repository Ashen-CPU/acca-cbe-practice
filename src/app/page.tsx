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

  // Auto-seed & boot on first visit — no login gate
  useEffect(() => {
    const boot = async () => {
      try {
        await fetch('/api/seed')
        if (!currentUser) {
          const res = await fetch('/api/dashboard')
          const data = await res.json()
          if (data.user) {
            setCurrentUser(data.user)
          }
        }
      } catch (e) {
        console.error('Boot error:', e)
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
