'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/stores/app-store'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  ArrowLeft, BookOpen, Play, PenTool, FolderOpen,
  ChevronRight, GraduationCap, Plus, Clock, Trash2,
  MoreHorizontal, Edit3, History, Trophy
} from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { motion } from 'framer-motion'

interface Chapter { id: string; name: string; workspaces: Workspace[] }
interface Workspace { id: string; name: string; type: string; description: string | null }
interface Subject { id: string; name: string; description: string | null; color: string; icon: string | null; chapters: Chapter[] }

export function SubjectView({ subjectId }: { subjectId: string }) {
  const { navigate, goBack } = useAppStore()
  const [subject, setSubject] = useState<Subject | null>(null)
  const [loading, setLoading] = useState(true)
  const [addChapterOpen, setAddChapterOpen] = useState(false)
  const [addWorkspaceOpen, setAddWorkspaceOpen] = useState(false)
  const [newChapterName, setNewChapterName] = useState('')
  const [newWorkspace, setNewWorkspace] = useState({ name: '', type: 'PRACTICE', description: '', chapterId: '' })
  const [refreshKey, setRefreshKey] = useState(0)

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
  }, [subjectId, refreshKey])

  const refresh = () => setRefreshKey(k => k + 1)

  const handleAddChapter = async () => {
    if (!newChapterName.trim()) return
    try {
      const res = await fetch('/api/crud', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'createChapter', data: { subjectId, name: newChapterName } }),
      })
      if (res.ok) {
        setAddChapterOpen(false)
        setNewChapterName('')
        refresh()
      }
    } catch (error) {
      console.error('Add chapter error:', error)
    }
  }

  const handleAddWorkspace = async () => {
    if (!newWorkspace.name.trim() || !newWorkspace.chapterId) return
    try {
      const res = await fetch('/api/crud', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createWorkspace',
          data: {
            chapterId: newWorkspace.chapterId,
            name: newWorkspace.name,
            type: newWorkspace.type,
            description: newWorkspace.description || null,
          },
        }),
      })
      if (res.ok) {
        setAddWorkspaceOpen(false)
        setNewWorkspace({ name: '', type: 'PRACTICE', description: '', chapterId: '' })
        refresh()
      }
    } catch (error) {
      console.error('Add workspace error:', error)
    }
  }

  const handleDelete = async (action: string, id: string) => {
    try {
      await fetch('/api/crud', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, data: { id } }),
      })
      refresh()
    } catch (error) {
      console.error('Delete error:', error)
    }
  }

  if (loading || !subject) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="animate-pulse text-slate-500">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-950">
      {/* Header */}
      <div className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex items-center gap-3 mb-3">
            <Button variant="ghost" size="sm" onClick={goBack} className="text-slate-400 hover:text-white">
              <ArrowLeft className="w-4 h-4 mr-1" /> Back
            </Button>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: `${subject.color}20`, color: subject.color }}
              >
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">{subject.name}</h1>
                <p className="text-sm text-slate-500">{subject.description}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Dialog open={addChapterOpen} onOpenChange={setAddChapterOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="border-slate-700 text-slate-300 hover:bg-slate-800">
                    <Plus className="w-4 h-4 mr-1" /> Chapter
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-slate-900 border-slate-700">
                  <DialogHeader>
                    <DialogTitle className="text-white">Add Chapter</DialogTitle>
                    <DialogDescription className="text-slate-400">Create a new chapter in {subject.name}</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 pt-2">
                    <div className="space-y-2">
                      <Label className="text-slate-300">Chapter Name</Label>
                      <Input
                        value={newChapterName}
                        onChange={(e) => setNewChapterName(e.target.value)}
                        placeholder="e.g., Chapter 3 — Costing"
                        className="bg-slate-800 border-slate-700 text-white"
                      />
                    </div>
                    <Button onClick={handleAddChapter} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white" disabled={!newChapterName.trim()}>
                      Add Chapter
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>

              <Dialog open={addWorkspaceOpen} onOpenChange={setAddWorkspaceOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="bg-emerald-600 hover:bg-emerald-500 text-white">
                    <Plus className="w-4 h-4 mr-1" /> Workspace
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-slate-900 border-slate-700">
                  <DialogHeader>
                    <DialogTitle className="text-white">Add Workspace</DialogTitle>
                    <DialogDescription className="text-slate-400">Create a new practice or notebook workspace</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 pt-2">
                    <div className="space-y-2">
                      <Label className="text-slate-300">Workspace Name</Label>
                      <Input
                        value={newWorkspace.name}
                        onChange={(e) => setNewWorkspace(p => ({ ...p, name: e.target.value }))}
                        placeholder="e.g., Mock Exam 2"
                        className="bg-slate-800 border-slate-700 text-white"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-slate-300">Type</Label>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setNewWorkspace(p => ({ ...p, type: 'PRACTICE' }))}
                          className={`flex-1 p-3 rounded-lg border text-sm transition-all ${
                            newWorkspace.type === 'PRACTICE'
                              ? 'border-amber-500 bg-amber-500/10 text-amber-400'
                              : 'border-slate-700 text-slate-400 hover:border-slate-600'
                          }`}
                        >
                          <Play className="w-4 h-4 mx-auto mb-1" /> Practice
                        </button>
                        <button
                          onClick={() => setNewWorkspace(p => ({ ...p, type: 'NOTEBOOK' }))}
                          className={`flex-1 p-3 rounded-lg border text-sm transition-all ${
                            newWorkspace.type === 'NOTEBOOK'
                              ? 'border-blue-500 bg-blue-500/10 text-blue-400'
                              : 'border-slate-700 text-slate-400 hover:border-slate-600'
                          }`}
                        >
                          <PenTool className="w-4 h-4 mx-auto mb-1" /> Notebook
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-slate-300">Description</Label>
                      <Input
                        value={newWorkspace.description}
                        onChange={(e) => setNewWorkspace(p => ({ ...p, description: e.target.value }))}
                        placeholder="Brief description"
                        className="bg-slate-800 border-slate-700 text-white"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-slate-300">Chapter</Label>
                      <div className="flex flex-wrap gap-2">
                        {subject.chapters.map(ch => (
                          <button
                            key={ch.id}
                            onClick={() => setNewWorkspace(p => ({ ...p, chapterId: ch.id }))}
                            className={`px-3 py-1.5 rounded-lg text-xs border transition-all ${
                              newWorkspace.chapterId === ch.id
                                ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                                : 'border-slate-700 text-slate-400 hover:border-slate-600'
                            }`}
                          >
                            {ch.name}
                          </button>
                        ))}
                      </div>
                    </div>
                    <Button onClick={handleAddWorkspace} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white" disabled={!newWorkspace.name.trim() || !newWorkspace.chapterId}>
                      Create Workspace
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {subject.chapters.map((chapter, chIdx) => (
          <div key={chapter.id} className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-slate-500" />
                <h2 className="text-lg font-semibold text-white">{chapter.name}</h2>
                <Badge variant="secondary" className="bg-slate-800 text-slate-400 border-0 text-xs">{chapter.workspaces.length}</Badge>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="text-slate-500 hover:text-white h-8 w-8 p-0">
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="bg-slate-900 border-slate-700">
                  <DropdownMenuItem className="text-red-400 focus:bg-red-500/10 focus:text-red-400" onClick={() => handleDelete('deleteChapter', chapter.id)}>
                    <Trash2 className="w-4 h-4 mr-2" /> Delete Chapter
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {chapter.workspaces.map((ws, wsIdx) => (
                <motion.div
                  key={ws.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: chIdx * 0.05 + wsIdx * 0.03 }}
                >
                  <Card className="bg-slate-900/50 border-slate-800 hover:border-slate-700 transition-all duration-200 cursor-pointer group relative">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div
                          className="flex items-center gap-3 flex-1 min-w-0"
                          onClick={() => navigate({
                            type: 'workspace',
                            subjectId: subject.id,
                            chapterId: chapter.id,
                            workspaceId: ws.id,
                          })}
                        >
                          <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                            ws.type === 'PRACTICE' ? 'bg-amber-500/10 text-amber-400' : 'bg-blue-500/10 text-blue-400'
                          }`}>
                            {ws.type === 'PRACTICE' ? <Play className="w-5 h-5" /> : <PenTool className="w-5 h-5" />}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-medium text-white text-sm truncate">{ws.name}</h3>
                            <p className="text-xs text-slate-500 mt-0.5 truncate">{ws.description}</p>
                          </div>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="text-slate-600 hover:text-white h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity">
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent className="bg-slate-900 border-slate-700">
                            <DropdownMenuItem
                              className="text-slate-300 focus:bg-slate-800"
                              onClick={() => navigate({ type: 'history', workspaceId: ws.id })}
                            >
                              <History className="w-4 h-4 mr-2" /> View History
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-red-400 focus:bg-red-500/10 focus:text-red-400" onClick={() => handleDelete('deleteWorkspace', ws.id)}>
                              <Trash2 className="w-4 h-4 mr-2" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      <div className="mt-3 flex gap-2" onClick={() => navigate({ type: 'workspace', subjectId: subject.id, chapterId: chapter.id, workspaceId: ws.id })}>
                        <Badge variant="secondary" className={`border-0 text-[10px] ${
                          ws.type === 'PRACTICE' ? 'bg-amber-500/10 text-amber-400' : 'bg-blue-500/10 text-blue-400'
                        }`}>
                          {ws.type === 'PRACTICE' ? (
                            <><Clock className="w-3 h-3 mr-0.5" /> Practice</>
                          ) : (
                            <><BookOpen className="w-3 h-3 mr-0.5" /> Notebook</>
                          )}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}

              {/* Add workspace to this chapter */}
              <Card
                className="bg-slate-900/30 border-slate-800 border-dashed hover:border-slate-600 transition-all duration-200 cursor-pointer group min-h-[100px]"
                onClick={() => {
                  setNewWorkspace(p => ({ ...p, chapterId: chapter.id }))
                  setAddWorkspaceOpen(true)
                }}
              >
                <CardContent className="flex flex-col items-center justify-center h-full py-6">
                  <Plus className="w-5 h-5 text-slate-600 group-hover:text-emerald-400 transition-colors" />
                  <p className="text-xs text-slate-600 group-hover:text-slate-400 transition-colors mt-1">Add Workspace</p>
                </CardContent>
              </Card>
            </div>
          </div>
        ))}

        {subject.chapters.length === 0 && (
          <div className="text-center py-16">
            <FolderOpen className="w-12 h-12 text-slate-700 mx-auto mb-3" />
            <p className="text-slate-500 mb-4">No chapters yet</p>
            <Button onClick={() => setAddChapterOpen(true)} className="bg-emerald-600 hover:bg-emerald-500 text-white">
              <Plus className="w-4 h-4 mr-2" /> Add Your First Chapter
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
