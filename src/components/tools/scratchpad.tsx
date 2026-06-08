'use client'

import { Textarea } from '@/components/ui/textarea'

interface ScratchpadToolProps { content: string; onChange: (content: string) => void }

export function ScratchpadTool({ content, onChange }: ScratchpadToolProps) {
  return (
    <div className="h-full flex flex-col">
      <div className="p-3 bg-slate-800/50 border-b border-slate-700">
        <h3 className="text-sm font-medium text-slate-300">Scratchpad — Rough Work</h3>
        <p className="text-xs text-slate-500">Use this space for rough calculations and notes</p>
      </div>
      <Textarea
        value={content}
        onChange={(e) => onChange(e.target.value)}
        className="flex-1 min-h-[300px] border-0 rounded-none focus-visible:ring-0 resize-none font-mono text-sm p-4 bg-slate-900/30 text-slate-200 placeholder-slate-600"
        placeholder="Type your rough work here...&#10;&#10;You can use this space for:&#10;- Quick calculations&#10;- Brainstorming&#10;- Drafting answers before selecting&#10;- Making notes about questions"
      />
    </div>
  )
}
