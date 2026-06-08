'use client'

import { useState, useCallback, useRef, useEffect } from 'react'

interface SpreadsheetToolProps {
  data: Record<string, string>
  onChange: (data: Record<string, string>) => void
}

const ROWS = 30
const COLS = 10
const COL_LETTERS = Array.from({ length: COLS }, (_, i) => String.fromCharCode(65 + i))

export function SpreadsheetTool({ data, onChange }: SpreadsheetToolProps) {
  const [selectedCell, setSelectedCell] = useState<string | null>(null)
  const [editingCell, setEditingCell] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus()
    }
  }, [editingCell])

  const getCellValue = (row: number, col: number): string => {
    const key = `${row}-${col}`
    return data[key] || ''
  }

  const setCellValue = (row: number, col: number, value: string) => {
    const key = `${row}-${col}`
    onChange({ ...data, [key]: value })
  }

  const handleCellClick = (row: number, col: number) => {
    const key = `${row}-${col}`
    setSelectedCell(key)
    setEditingCell(null)
  }

  const handleCellDoubleClick = (row: number, col: number) => {
    const key = `${row}-${col}`
    setEditingCell(key)
    setEditValue(data[key] || '')
  }

  const handleCellEdit = (value: string) => {
    setEditValue(value)
  }

  const handleCellCommit = (row: number, col: number) => {
    setCellValue(row, col, editValue)
    setEditingCell(null)
  }

  const handleKeyDown = (e: React.KeyboardEvent, row: number, col: number) => {
    if (e.key === 'Enter') {
      handleCellCommit(row, col)
      // Move down
      if (row < ROWS - 1) {
        const nextKey = `${row + 1}-${col}`
        setSelectedCell(nextKey)
      }
    } else if (e.key === 'Tab') {
      e.preventDefault()
      handleCellCommit(row, col)
      // Move right
      if (col < COLS - 1) {
        const nextKey = `${row}-${col + 1}`
        setSelectedCell(nextKey)
      }
    } else if (e.key === 'Escape') {
      setEditingCell(null)
    }
  }

  const handleSelectedKeyDown = (e: React.KeyboardEvent) => {
    if (!selectedCell) return
    const [row, col] = selectedCell.split('-').map(Number)

    if (e.key === 'Enter' || e.key === 'F2') {
      setEditingCell(selectedCell)
      setEditValue(data[selectedCell] || '')
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      setCellValue(row, col, '')
    } else if (e.key === 'ArrowUp' && row > 0) {
      setSelectedCell(`${row - 1}-${col}`)
    } else if (e.key === 'ArrowDown' && row < ROWS - 1) {
      setSelectedCell(`${row + 1}-${col}`)
    } else if (e.key === 'ArrowLeft' && col > 0) {
      setSelectedCell(`${row}-${col - 1}`)
    } else if (e.key === 'ArrowRight' && col < COLS - 1) {
      setSelectedCell(`${row}-${col + 1}`)
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      // Start typing
      setEditingCell(selectedCell)
      setEditValue(e.key)
    }
  }

  return (
    <div className="h-full flex flex-col" onKeyDown={handleSelectedKeyDown} tabIndex={0}>
      {/* Formula bar */}
      <div className="flex items-center gap-2 px-3 py-2 bg-white border-b border-slate-200">
        <span className="text-xs font-mono text-slate-500 w-12">
          {selectedCell ? `${COL_LETTERS[parseInt(selectedCell.split('-')[1])]}${parseInt(selectedCell.split('-')[0]) + 1}` : ''}
        </span>
        <div className="flex-1 h-7 border border-slate-200 rounded px-2 text-sm font-mono">
          {editingCell ? (
            <input
              ref={inputRef}
              value={editValue}
              onChange={(e) => handleCellEdit(e.target.value)}
              onKeyDown={(e) => {
                const [row, col] = editingCell.split('-').map(Number)
                handleKeyDown(e, row, col)
              }}
              onBlur={() => {
                const [row, col] = editingCell.split('-').map(Number)
                handleCellCommit(row, col)
              }}
              className="w-full h-full outline-none bg-transparent text-sm"
            />
          ) : (
            <span className="text-slate-400">{selectedCell ? data[selectedCell] || '' : 'Select a cell'}</span>
          )}
        </div>
      </div>

      {/* Spreadsheet Grid */}
      <div className="flex-1 overflow-auto">
        <table className="border-collapse min-w-full">
          <thead>
            <tr>
              <th className="sticky top-0 bg-slate-100 border border-slate-200 w-12 min-w-[48px] text-xs text-slate-500 font-normal h-7 z-10"></th>
              {COL_LETTERS.map((letter) => (
                <th
                  key={letter}
                  className="sticky top-0 bg-slate-100 border border-slate-200 text-xs text-slate-600 font-medium h-7 min-w-[80px] z-10"
                >
                  {letter}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: ROWS }, (_, row) => (
              <tr key={row}>
                <td className="sticky left-0 bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center h-7 w-12 min-w-[48px] font-mono z-[5]">
                  {row + 1}
                </td>
                {Array.from({ length: COLS }, (_, col) => {
                  const key = `${row}-${col}`
                  const isSelected = selectedCell === key
                  const isEditing = editingCell === key
                  const cellValue = getCellValue(row, col)

                  return (
                    <td
                      key={col}
                      className={`border border-slate-200 h-7 min-w-[80px] px-1 relative ${
                        isSelected
                          ? 'outline outline-2 outline-emerald-500 outline-offset-[-1px] bg-emerald-50/30'
                          : 'hover:bg-slate-50'
                      }`}
                      onClick={() => handleCellClick(row, col)}
                      onDoubleClick={() => handleCellDoubleClick(row, col)}
                    >
                      {isEditing ? (
                        <input
                          ref={inputRef}
                          value={editValue}
                          onChange={(e) => handleCellEdit(e.target.value)}
                          onKeyDown={(e) => handleKeyDown(e, row, col)}
                          onBlur={() => handleCellCommit(row, col)}
                          className="w-full h-full outline-none bg-white text-sm font-mono border-none p-0"
                        />
                      ) : (
                        <span className="text-sm font-mono truncate block leading-7">
                          {cellValue}
                        </span>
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
