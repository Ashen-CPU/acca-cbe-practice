'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/stores/app-store'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  ArrowLeft, BookOpen, Clock, Play, PenTool, FolderOpen,
  ChevronRight, GraduationCap
} from 'lucide-react'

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

interface Subject {
  id: string
  name: string
  description: string | null
  color: string
  icon: string | null
  chapters: Chapter[]
}

export function SubjectView({ subjectId }: { subjectId: string }) {
  const { navigate, goBack } = useAppStore()
  const [subject, setSubject] = useState<Subject | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch('/api/dashboard')
        const data = await res.json()
        const found = data.subjects?.find((s: Subject) => s.id === subjectId)
        setSubject(found || null)
      } catch (error) {
        console.error('Failed to fetch subject:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [subjectId])

  if (loading || !subject) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-pulse text-slate-400">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={goBack} className="text-slate-500">
              <ArrowLeft className="w-4 h-4 mr-1" /> Back
            </Button>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: `${subject.color}15`, color: subject.color }}
            >
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">{subject.name}</h1>
              <p className="text-sm text-slate-500">{subject.description}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {subject.chapters.map((chapter) => (
          <div key={chapter.id} className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <FolderOpen className="w-5 h-5 text-slate-400" />
              <h2 className="text-lg font-semibold text-slate-800">{chapter.name}</h2>
              <Badge variant="outline" className="text-xs">{chapter.workspaces.length} workspaces</Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {chapter.workspaces.map((ws) => (
                <Card
                  key={ws.id}
                  className="border-slate-200 hover:shadow-md transition-all duration-200 cursor-pointer group"
                  onClick={() => navigate({
                    type: 'workspace',
                    subjectId: subject.id,
                    chapterId: chapter.id,
                    workspaceId: ws.id,
                  })}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          ws.type === 'PRACTICE'
                            ? 'bg-amber-50 text-amber-600'
                            : 'bg-blue-50 text-blue-600'
                        }`}>
                          {ws.type === 'PRACTICE'
                            ? <Play className="w-5 h-5" />
                            : <PenTool className="w-5 h-5" />
                          }
                        </div>
                        <div>
                          <h3 className="font-medium text-slate-900 text-sm">{ws.name}</h3>
                          <p className="text-xs text-slate-500 mt-0.5">{ws.description}</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition-colors" />
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Badge variant="secondary" className="text-xs">
                        {ws.type === 'PRACTICE' ? (
                          <><Clock className="w-3 h-3 mr-1" /> Practice Mode</>
                        ) : (
                          <><BookOpen className="w-3 h-3 mr-1" /> Notebook Mode</>
                        )}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
