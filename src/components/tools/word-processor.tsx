'use client'

import { useRef, useCallback, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight, List, ListOrdered, Undo, Redo, Table } from 'lucide-react'

interface WordProcessorToolProps { content: string; onChange: (content: string) => void }

export function WordProcessorTool({ content, onChange }: WordProcessorToolProps) {
  const editorRef = useRef<HTMLDivElement>(null)
  const initializedRef = useRef(false)

  const setEditorRef = useCallback((node: HTMLDivElement | null) => {
    if (node && !initializedRef.current) {
      node.innerHTML = content || '<p><br></p>'
      initializedRef.current = true
      editorRef.current = node
    }
  }, [content])

  const handleInput = useCallback(() => {
    if (editorRef.current) onChange(editorRef.current.innerHTML)
  }, [onChange])

  const execCommand = (command: string, value?: string) => {
    document.execCommand(command, false, value)
    if (editorRef.current) onChange(editorRef.current.innerHTML)
    editorRef.current?.focus()
  }

  // ─── KEYBOARD SHORTCUTS ──────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!editorRef.current?.isConnected) return
      const target = e.target as HTMLElement
      if (target !== editorRef.current && !editorRef.current.contains(target)) return

      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'u' || e.key === 'U') {
          e.preventDefault()
          execCommand('underline')
        }
        // Ctrl+B, Ctrl+I, Ctrl+U are handled by the browser natively for contentEditable
        // But we need to sync state after
        if (e.key === 'b' || e.key === 'B') {
          // Browser handles this, just sync after
          setTimeout(() => {
            if (editorRef.current) onChange(editorRef.current.innerHTML)
          }, 10)
        }
        if (e.key === 'i' || e.key === 'I') {
          setTimeout(() => {
            if (editorRef.current) onChange(editorRef.current.innerHTML)
          }, 10)
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onChange])

  const insertTable = () => {
    const rows = 3
    const cols = 3
    let tableHtml = '<table style="width:100%; border-collapse:collapse; margin:8px 0;">'
    for (let r = 0; r < rows; r++) {
      tableHtml += '<tr>'
      for (let c = 0; c < cols; c++) {
        const tag = r === 0 ? 'th' : 'td'
        tableHtml += `<${tag} style="border:1px solid rgba(100,116,139,0.3); padding:6px 10px; ${r === 0 ? 'background:rgba(51,65,85,0.5); font-weight:600;' : ''}">&nbsp;</${tag}>`
      }
      tableHtml += '</tr>'
    }
    tableHtml += '</table><p><br></p>'
    execCommand('insertHTML', tableHtml)
  }

  const toolbarButtons = [
    { icon: Bold, command: 'bold', title: 'Bold (Ctrl+B)' },
    { icon: Italic, command: 'italic', title: 'Italic (Ctrl+I)' },
    { icon: Underline, command: 'underline', title: 'Underline (Ctrl+U)' },
    { icon: AlignLeft, command: 'justifyLeft', title: 'Align Left' },
    { icon: AlignCenter, command: 'justifyCenter', title: 'Align Center' },
    { icon: AlignRight, command: 'justifyRight', title: 'Align Right' },
    { icon: List, command: 'insertUnorderedList', title: 'Bullet List' },
    { icon: ListOrdered, command: 'insertOrderedList', title: 'Numbered List' },
    { icon: Undo, command: 'undo', title: 'Undo' },
    { icon: Redo, command: 'redo', title: 'Redo' },
  ]

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-0.5 px-3 py-1.5 bg-slate-800/50 border-b border-slate-700 flex-wrap">
        {toolbarButtons.map(btn => (
          <Button key={btn.command} variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-400 hover:text-white hover:bg-slate-700"
            onClick={() => execCommand(btn.command)} title={btn.title}>
            <btn.icon className="w-4 h-4" />
          </Button>
        ))}
        <div className="w-px h-6 bg-slate-700 mx-1" />
        <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-400 hover:text-white hover:bg-slate-700"
          onClick={insertTable} title="Insert Table">
          <Table className="w-4 h-4" />
        </Button>
        <div className="w-px h-6 bg-slate-700 mx-1" />
        <select onChange={(e) => execCommand('formatBlock', e.target.value)}
          className="h-8 text-xs border border-slate-700 rounded px-1 bg-slate-800 text-slate-300" defaultValue="">
          <option value="">Normal</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
          <option value="p">Paragraph</option>
        </select>
      </div>

      <div ref={setEditorRef} contentEditable onInput={handleInput}
        className="flex-1 p-6 sm:p-8 max-w-3xl mx-auto w-full outline-none min-h-[400px]
          text-slate-200 prose prose-sm prose-invert max-w-none
          [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mb-3 [&_h1]:mt-4 [&_h1]:text-white
          [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mb-2 [&_h2]:mt-3 [&_h2]:text-white
          [&_h3]:text-lg [&_h3]:font-medium [&_h3]:mb-2 [&_h3]:mt-2 [&_h3]:text-white
          [&_p]:mb-2 [&_p]:text-slate-300 [&_ul]:mb-2 [&_ol]:mb-2 [&_li]:mb-1
          [&_table]:w-full [&_table]:border-collapse [&_table]:my-2
          [&_th]:border [&_th]:border-slate-600 [&_th]:bg-slate-700/50 [&_th]:px-3 [&_th]:py-1.5 [&_th]:text-left [&_th]:text-sm [&_th]:text-slate-200
          [&_td]:border [&_td]:border-slate-700 [&_td]:px-3 [&_td]:py-1.5 [&_td]:text-sm [&_td]:text-slate-300
          [&_tr:nth-child(even)_td]:bg-slate-800/30"
        style={{ wordBreak: 'break-word' }} />
    </div>
  )
}
