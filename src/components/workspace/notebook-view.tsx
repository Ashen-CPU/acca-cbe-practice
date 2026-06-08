'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAppStore, type ActiveTool } from '@/stores/app-store'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  ArrowLeft, Calculator, PenTool, Sheet, FileText,
  Table2, Type
} from 'lucide-react'
import { CalculatorTool } from '@/components/tools/calculator'
import { ScratchpadTool } from '@/components/tools/scratchpad'
import { SpreadsheetTool } from '@/components/tools/spreadsheet'
import { WordProcessorTool } from '@/components/tools/word-processor'

interface WorkspaceData {
  id: string
  name: string
  type: string
  workspaceState: {
    scratchpadContent: string
    spreadsheetData: string
    wordDocContent: string
  } | null
  chapter: { name: string; subject: { name: string; color: string } }
}

export function NotebookView({ workspaceId }: { workspaceId: string }) {
  const { goBack } = useAppStore()
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('spreadsheet')
  const [scratchpadContent, setScratchpadContent] = useState('')
  const [spreadsheetData, setSpreadsheetData] = useState<Record<string, string>>({})
  const [wordDocContent, setWordDocContent] = useState('')

  useEffect(() => {
    const fetchWorkspace = async () => {
      try {
        const res = await fetch(`/api/workspace?workspaceId=${workspaceId}`)
        const data = await res.json()
        setWorkspace(data)

        if (data.workspaceState) {
          setScratchpadContent(data.workspaceState.scratchpadContent || '')
          try {
            const parsed = JSON.parse(data.workspaceState.spreadsheetData || '{}')
            setSpreadsheetData(parsed.cells || parsed || {})
          } catch {
            setSpreadsheetData({})
          }
          setWordDocContent(data.workspaceState.wordDocContent || '')
        }
      } catch (error) {
        console.error('Failed to load workspace:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchWorkspace()
  }, [workspaceId])

  const saveState = useCallback(async () => {
    try {
      await fetch('/api/workspace-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          scratchpadContent,
          spreadsheetData: { rows: 30, cols: 10, cells: spreadsheetData },
          wordDocContent,
        }),
      })
    } catch (error) {
      console.error('Save state error:', error)
    }
  }, [workspaceId, scratchpadContent, spreadsheetData, wordDocContent])

  useEffect(() => {
    const interval = setInterval(saveState, 5000)
    return () => clearInterval(interval)
  }, [saveState])

  if (loading || !workspace) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-pulse text-slate-400">Loading workspace...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <div className="bg-white border-b border-slate-200 flex-shrink-0">
        <div className="px-4 py-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" onClick={goBack} className="text-slate-500">
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <div>
                <h1 className="text-sm font-semibold text-slate-800">{workspace.name}</h1>
                <p className="text-xs text-slate-400">{workspace.chapter?.subject?.name} — {workspace.chapter?.name}</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <Badge variant="secondary" className="text-xs">
                <PenTool className="w-3 h-3 mr-1" /> Notebook Mode
              </Badge>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Tool Tabs */}
        <div className="flex-1 flex flex-col">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
            <div className="bg-white border-b border-slate-200 px-4">
              <TabsList className="bg-transparent h-10">
                <TabsTrigger value="spreadsheet" className="data-[state=active]:bg-slate-100">
                  <Table2 className="w-4 h-4 mr-2" /> Spreadsheet
                </TabsTrigger>
                <TabsTrigger value="wordprocessor" className="data-[state=active]:bg-slate-100">
                  <Type className="w-4 h-4 mr-2" /> Word Processor
                </TabsTrigger>
                <TabsTrigger value="scratchpad" className="data-[state=active]:bg-slate-100">
                  <PenTool className="w-4 h-4 mr-2" /> Scratchpad
                </TabsTrigger>
                <TabsTrigger value="calculator" className="data-[state=active]:bg-slate-100">
                  <Calculator className="w-4 h-4 mr-2" /> Calculator
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="spreadsheet" className="flex-1 m-0 overflow-auto">
              <SpreadsheetTool
                data={spreadsheetData}
                onChange={setSpreadsheetData}
              />
            </TabsContent>

            <TabsContent value="wordprocessor" className="flex-1 m-0 overflow-auto">
              <WordProcessorTool
                content={wordDocContent}
                onChange={setWordDocContent}
              />
            </TabsContent>

            <TabsContent value="scratchpad" className="flex-1 m-0 overflow-auto">
              <ScratchpadTool
                content={scratchpadContent}
                onChange={setScratchpadContent}
              />
            </TabsContent>

            <TabsContent value="calculator" className="flex-1 m-0">
              <div className="flex items-center justify-center h-full p-4">
                <div className="w-80">
                  <CalculatorTool />
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  )
}
