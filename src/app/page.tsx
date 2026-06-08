'use client'

import { useAppStore } from '@/stores/app-store'
import { LoginView } from '@/components/dashboard/login-view'
import { DashboardView } from '@/components/dashboard/dashboard-view'
import { SubjectView } from '@/components/dashboard/subject-view'
import { PracticeView } from '@/components/workspace/practice-view'
import { NotebookView } from '@/components/workspace/notebook-view'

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
      // We need to determine the workspace type, so we use a wrapper
      return <WorkspaceRouter workspaceId={currentView.workspaceId} />

    default:
      return <LoginView />
  }
}

function WorkspaceRouter({ workspaceId }: { workspaceId: string }) {
  // We'll read workspace type from the API and render the appropriate view
  // For simplicity, we'll use a client-side approach
  const { currentView } = useAppStore()
  // We'll render based on a state that gets populated after fetch
  return <WorkspaceLoader workspaceId={workspaceId} />
}

import { useEffect, useState } from 'react'

function WorkspaceLoader({ workspaceId }: { workspaceId: string }) {
  const [workspaceType, setWorkspaceType] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchType = async () => {
      try {
        const res = await fetch(`/api/workspace?workspaceId=${workspaceId}`)
        const data = await res.json()
        setWorkspaceType(data.type)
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
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-pulse text-slate-400">Loading workspace...</div>
      </div>
    )
  }

  if (workspaceType === 'PRACTICE') {
    return <PracticeView workspaceId={workspaceId} />
  }

  return <NotebookView workspaceId={workspaceId} />
}
