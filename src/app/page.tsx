'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/stores/app-store'
import { LoginView } from '@/components/dashboard/login-view'
import { DashboardView } from '@/components/dashboard/dashboard-view'
import { SubjectView } from '@/components/dashboard/subject-view'
import { PracticeView } from '@/components/workspace/practice-view'
import { NotebookView } from '@/components/workspace/notebook-view'
import { HistoryView } from '@/components/workspace/history-view'
import { ImportView } from '@/components/workspace/import-view'
import { HashtagView } from '@/components/workspace/hashtag-view'

export default function Home() {
  const { currentView } = useAppStore()

  switch (currentView.type) {
    case 'login':
      return <LoginView />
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
      return <LoginView />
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
