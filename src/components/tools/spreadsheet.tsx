'use client'

import { useEffect, useState, useRef } from 'react'

interface SpreadsheetToolProps { data: Record<string, string>; onChange: (data: Record<string, string>) => void }

const ROWS = 30
const COLS = 10
const COL_LETTERS = Array.from({ length: COLS }, (_, i) => String.fromCharCode(65 + i))

export function SpreadsheetTool({ data, onChange }: SpreadsheetToolProps) {
  const [selectedCell, setSelectedCell] = useState<string | null>(null)
  const [editingCell, setEditingCell] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { if (editingCell && inputRef.current) inputRef.current.focus() }, [editingCell])

  const handleCellClick = (key: string) => { setSelectedCell(key); setEditingCell(null) }
  const handleCellDoubleClick = (key: string) => { setEditingCell(key); setEditValue(data[key] || '') }
  const handleCellCommit = (key: string) => { onChange({ ...data, [key]: editValue }); setEditingCell(null) }

  const handleKeyDown = (e: React.KeyboardEvent, key: string) => {
    const [row, col] = key.split('-').map(Number)
    if (e.key === 'Enter') { handleCellCommit(key); if (row < ROWS - 1) setSelectedCell(`${row + 1}-${col}`) }
    else if (e.key === 'Tab') { e.preventDefault(); handleCellCommit(key); if (col < COLS - 1) setSelectedCell(`${row}-${col + 1}`) }
    else if (e.key === 'Escape') setEditingCell(null)
  }

  const handleSelectedKeyDown = (e: React.KeyboardEvent) => {
    if (!selectedCell) return
    const [row, col] = selectedCell.split('-').map(Number)
    if (e.key === 'Enter' || e.key === 'F2') { setEditingCell(selectedCell); setEditValue(data[selectedCell] || '') }
    else if (e.key === 'Delete' || e.key === 'Backspace') onChange({ ...data, [selectedCell]: '' })
    else if (e.key === 'ArrowUp' && row > 0) setSelectedCell(`${row - 1}-${col}`)
    else if (e.key === 'ArrowDown' && row < ROWS - 1) setSelectedCell(`${row + 1}-${col}`)
    else if (e.key === 'ArrowLeft' && col > 0) setSelectedCell(`${row}-${col - 1}`)
    else if (e.key === 'ArrowRight' && col < COLS - 1) setSelectedCell(`${row}-${col + 1}`)
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { setEditingCell(selectedCell); setEditValue(e.key) }
  }

  return (
    <div className="h-full flex flex-col" onKeyDown={handleSelectedKeyDown} tabIndex={0}>
      <div className="flex items-center gap-2 px-3 py-2 bg-slate-800/50 border-b border-slate-700">
        <span className="text-xs font-mono text-emerald-400 w-12">
          {selectedCell ? `${COL_LETTERS[parseInt(selectedCell.split('-')[1])]}${parseInt(selectedCell.split('-')[0]) + 1}` : ''}
        </span>
        <div className="flex-1 h-7 border border-slate-700 rounded px-2 text-sm font-mono bg-slate-800/50">
          {editingCell ? (
            <input ref={inputRef} value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onKeyDown={(e) => handleKeyDown(e, editingCell)}
              onBlur={() => handleCellCommit(editingCell)}
              className="w-full h-full outline-none bg-transparent text-sm text-slate-200" />
          ) : (
            <span className="text-slate-500">{selectedCell ? data[selectedCell] || '' : 'Select a cell'}</span>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <table className="border-collapse min-w-full">
          <thead>
            <tr>
              <th className="sticky top-0 bg-slate-800 border border-slate-700 w-12 min-w-[48px] text-xs text-slate-500 font-normal h-7 z-10"></th>
              {COL_LETTERS.map(letter => (
                <th key={letter} className="sticky top-0 bg-slate-800 border border-slate-700 text-xs text-slate-400 font-medium h-7 min-w-[80px] z-10">{letter}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: ROWS }, (_, row) => (
              <tr key={row}>
                <td className="sticky left-0 bg-slate-800/80 border border-slate-700 text-xs text-slate-500 text-center h-7 w-12 min-w-[48px] font-mono z-[5]">{row + 1}</td>
                {Array.from({ length: COLS }, (_, col) => {
                  const key = `${row}-${col}`
                  const isSelected = selectedCell === key
                  const isEditing = editingCell === key
                  return (
                    <td key={col}
                      className={`border border-slate-700 h-7 min-w-[80px] px-1 relative ${
                        isSelected ? 'outline outline-2 outline-emerald-500 outline-offset-[-1px] bg-emerald-500/5' : 'hover:bg-slate-800/50'
                      } bg-slate-900/30`}
                      onClick={() => handleCellClick(key)} onDoubleClick={() => handleCellDoubleClick(key)}>
                      {isEditing ? (
                        <input ref={inputRef} value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onKeyDown={(e) => handleKeyDown(e, key)}
                          onBlur={() => handleCellCommit(key)}
                          className="w-full h-full outline-none bg-slate-800 text-sm font-mono text-slate-200 border-none p-0" />
                      ) : (
                        <span className="text-sm font-mono truncate block leading-7 text-slate-300">{data[key] || ''}</span>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
