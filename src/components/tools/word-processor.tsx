'use client'

import { useRef, useCallback, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import {
  Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight,
  List, ListOrdered, Undo, Redo
} from 'lucide-react'

interface WordProcessorToolProps {
  content: string
  onChange: (content: string) => void
}

export function WordProcessorTool({ content, onChange }: WordProcessorToolProps) {
  const editorRef = useRef<HTMLDivElement>(null)
  const initializedRef = useRef(false)

  // Set initial content only once via ref callback
  const setEditorRef = useCallback((node: HTMLDivElement | null) => {
    if (node && !initializedRef.current) {
      node.innerHTML = content || '<p><br></p>'
      initializedRef.current = true
      editorRef.current = node
    }
  }, [content])

  const handleInput = useCallback(() => {
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML)
    }
  }, [onChange])

  const execCommand = (command: string, value?: string) => {
    document.execCommand(command, false, value)
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML)
    }
    editorRef.current?.focus()
  }

  const toolbarButtons = [
    { icon: Bold, command: 'bold', title: 'Bold' },
    { icon: Italic, command: 'italic', title: 'Italic' },
    { icon: Underline, command: 'underline', title: 'Underline' },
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
      {/* Toolbar */}
      <div className="flex items-center gap-0.5 px-3 py-1.5 bg-white border-b border-slate-200 flex-wrap">
        {toolbarButtons.map((btn) => (
          <Button
            key={btn.command}
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => execCommand(btn.command)}
            title={btn.title}
          >
            <btn.icon className="w-4 h-4" />
          </Button>
        ))}
        <div className="w-px h-6 bg-slate-200 mx-1" />
        <select
          onChange={(e) => execCommand('formatBlock', e.target.value)}
          className="h-8 text-xs border border-slate-200 rounded px-1 bg-white"
          defaultValue=""
        >
          <option value="">Normal</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
          <option value="p">Paragraph</option>
        </select>
      </div>

      {/* Editor */}
      <div
        ref={setEditorRef}
        contentEditable
        onInput={handleInput}
        className="flex-1 p-6 sm:p-8 max-w-3xl mx-auto w-full outline-none prose prose-sm max-w-none
          focus:outline-none min-h-[400px]
          [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mb-3 [&_h1]:mt-4
          [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mb-2 [&_h2]:mt-3
          [&_h3]:text-lg [&_h3]:font-medium [&_h3]:mb-2 [&_h3]:mt-2
          [&_p]:mb-2 [&_ul]:mb-2 [&_ol]:mb-2 [&_li]:mb-1"
        style={{ wordBreak: 'break-word' }}
      />
    </div>
  )
}
