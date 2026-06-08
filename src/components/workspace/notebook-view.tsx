'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAppStore, type ActiveTool } from '@/stores/app-store'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ArrowLeft, Calculator, PenTool, Table2, Type } from 'lucide-react'
import { CalculatorTool } from '@/components/tools/calculator'
import { ScratchpadTool } from '@/components/tools/scratchpad'
import { SpreadsheetTool } from '@/components/tools/spreadsheet'
import { WordProcessorTool } from '@/components/tools/word-processor'

interface WorkspaceData {
  id: string; name: string; type: string;
  workspaceState: { scratchpadContent: string; spreadsheetData: string; wordDocContent: string } | null;
  chapter: { name: string; subject: { name: string; color: string } }
}

const TAB_TO_TOOL: Record<string, ActiveTool> = {
  spreadsheet: 'spreadsheet',
  wordprocessor: 'wordprocessor',
  scratchpad: 'scratchpad',
  calculator: 'calculator',
}

const TOOL_TO_TAB: Record<string, string> = {
  spreadsheet: 'spreadsheet',
  wordprocessor: 'wordprocessor',
  scratchpad: 'scratchpad',
  calculator: 'calculator',
}

export function NotebookView({ workspaceId }: { workspaceId: string }) {
  const {
    goBack,
    scratchpadContent, setScratchpadContent,
    spreadsheetData, setSpreadsheetData,
    wordDocContent, setWordDocContent,
    activeTool, setActiveTool,
  } = useAppStore()

  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null)
  const [loading, setLoading] = useState(true)
  const [initialized, setInitialized] = useState(false)

  // Sync activeTab from Zustand activeTool
  const activeTab = TOOL_TO_TAB[activeTool] || 'spreadsheet'

  const setActiveTab = (tab: string) => {
    setActiveTool(TAB_TO_TOOL[tab] || 'none')
  }

  // Load persisted state from API on mount (only once)
  useEffect(() => {
    const fetchWorkspace = async () => {
      try {
        const res = await fetch(`/api/workspace?workspaceId=${workspaceId}`)
        const data = await res.json()
        setWorkspace(data)
        if (data.workspaceState && !initialized) {
          // Only hydrate Zustand from API if store is empty (first load)
          const store = useAppStore.getState()
          if (!store.scratchpadContent && data.workspaceState.scratchpadContent) {
            setScratchpadContent(data.workspaceState.scratchpadContent)
          }
          if (Object.keys(store.spreadsheetData).length === 0 && data.workspaceState.spreadsheetData) {
            try {
              const parsed = JSON.parse(data.workspaceState.spreadsheetData || '{}')
              if (parsed.cells && typeof parsed.cells === 'object') {
                setSpreadsheetData(parsed.cells)
              } else if (typeof parsed === 'object' && !parsed.rows) {
                setSpreadsheetData(parsed)
              } else if (parsed.rows && parsed.cells) {
                setSpreadsheetData(parsed.cells)
              }
            } catch { /* keep default */ }
          }
          if (!store.wordDocContent && data.workspaceState.wordDocContent) {
            setWordDocContent(data.workspaceState.wordDocContent)
          }
          setInitialized(true)
        }
      } catch (error) { console.error('Failed to load workspace:', error) }
      finally { setLoading(false) }
    }
    fetchWorkspace()
  }, [workspaceId])

  // Auto-save to API periodically using shared Zustand state
  const saveState = useCallback(async () => {
    try {
      await fetch('/api/workspace-state', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          scratchpadContent,
          spreadsheetData: { rows: 50, cols: 12, cells: spreadsheetData },
          wordDocContent,
        }),
      })
    } catch (error) { console.error('Save state error:', error) }
  }, [workspaceId, scratchpadContent, spreadsheetData, wordDocContent])

  useEffect(() => { const interval = setInterval(saveState, 5000); return () => clearInterval(interval) }, [saveState])

  if (loading || !workspace) {
    return <div className="min-h-screen bg-slate-950 flex items-center justify-center"><div className="animate-pulse text-slate-500">Loading workspace...</div></div>
  }

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      <div className="bg-slate-900/80 backdrop-blur-xl border-b border-slate-800 flex-shrink-0">
        <div className="px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={goBack} className="text-slate-500 hover:text-white h-8 w-8 p-0">
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div>
              <h1 className="text-sm font-semibold text-white">{workspace.name}</h1>
              <p className="text-xs text-slate-500">{workspace.chapter?.subject?.name} — {workspace.chapter?.name}</p>
            </div>
          </div>
          <Badge variant="secondary" className="bg-blue-500/10 text-blue-400 border-blue-500/20 text-xs">
            <PenTool className="w-3 h-3 mr-1" /> Notebook Mode
          </Badge>
        </div>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
          <div className="bg-slate-900/50 border-b border-slate-800 px-4">
            <TabsList className="bg-transparent h-10 gap-1">
              {[
                { value: 'spreadsheet', icon: Table2, label: 'Spreadsheet' },
                { value: 'wordprocessor', icon: Type, label: 'Word Processor' },
                { value: 'scratchpad', icon: PenTool, label: 'Scratchpad' },
                { value: 'calculator', icon: Calculator, label: 'Calculator' },
              ].map(tab => (
                <TabsTrigger key={tab.value} value={tab.value}
                  className="data-[state=active]:bg-slate-800 data-[state=active]:text-white text-slate-400 px-3">
                  <tab.icon className="w-4 h-4 mr-1.5" /> <span className="hidden sm:inline">{tab.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <TabsContent value="spreadsheet" className="flex-1 m-0 overflow-auto bg-slate-900/30">
            <SpreadsheetTool data={spreadsheetData} onChange={setSpreadsheetData} />
          </TabsContent>
          <TabsContent value="wordprocessor" className="flex-1 m-0 overflow-auto bg-slate-900/30">
            <WordProcessorTool content={wordDocContent} onChange={setWordDocContent} />
          </TabsContent>
          <TabsContent value="scratchpad" className="flex-1 m-0 overflow-auto bg-slate-900/30">
            <ScratchpadTool content={scratchpadContent} onChange={setScratchpadContent} />
          </TabsContent>
          <TabsContent value="calculator" className="flex-1 m-0">
            <div className="flex items-center justify-center h-full p-4 bg-slate-900/30">
              <div className="w-80"><CalculatorTool /></div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
