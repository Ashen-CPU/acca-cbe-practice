'use client'

import { useEffect, useState, useRef, useCallback, useMemo } from 'react'

interface SpreadsheetToolProps {
  data: Record<string, string>
  onChange: (data: Record<string, string>) => void
}

const ROWS = 50
const COLS = 12
const COL_LETTERS = Array.from({ length: COLS }, (_, i) => String.fromCharCode(65 + i))

// ─── FORMULA ENGINE ─────────────────────────────
function parseCellRef(ref: string): { row: number; col: number } | null {
  const match = ref.match(/^([A-Z])(\d+)$/i)
  if (!match) return null
  const col = match[1].toUpperCase().charCodeAt(0) - 65
  const row = parseInt(match[2]) - 1
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null
  return { row, col }
}

function evaluateFormula(formula: string, data: Record<string, string>, visited: Set<string> = new Set()): string {
  if (!formula.startsWith('=')) return formula

  const expr = formula.substring(1).trim()

  // Handle functions: SUM, AVERAGE, MIN, MAX, COUNT, IF
  const fnMatch = expr.match(/^(SUM|AVERAGE|AVG|MIN|MAX|COUNT|IF)\s*\((.*)\)$/i)
  if (fnMatch) {
    const fn = fnMatch[1].toUpperCase()
    const args = fnMatch[2]

    // Parse range or comma-separated refs: A1:B5 or A1,B2,C3
    const values: number[] = []

    // Range notation: A1:B5
    const rangeMatch = args.match(/^([A-Z]\d+)\s*:\s*([A-Z]\d+)$/i)
    if (rangeMatch) {
      const start = parseCellRef(rangeMatch[1])
      const end = parseCellRef(rangeMatch[2])
      if (start && end) {
        const minRow = Math.min(start.row, end.row)
        const maxRow = Math.max(start.row, end.row)
        const minCol = Math.min(start.col, end.col)
        const maxCol = Math.max(start.col, end.col)
        for (let r = minRow; r <= maxRow; r++) {
          for (let c = minCol; c <= maxCol; c++) {
            const key = `${r}-${c}`
            if (visited.has(key)) continue
            const val = resolveCellValue(key, data, new Set(visited))
            if (val !== '' && !isNaN(Number(val))) values.push(Number(val))
          }
        }
      }
    } else {
      // Comma-separated: A1,B2,C3
      const parts = args.split(',').map(p => p.trim())
      for (const part of parts) {
        const ref = parseCellRef(part)
        if (ref) {
          const key = `${ref.row}-${ref.col}`
          if (visited.has(key)) continue
          const val = resolveCellValue(key, data, new Set(visited))
          if (val !== '' && !isNaN(Number(val))) values.push(Number(val))
        } else if (!isNaN(Number(part))) {
          values.push(Number(part))
        }
      }
    }

    if (fn === 'SUM') return values.length > 0 ? String(values.reduce((a, b) => a + b, 0)) : '0'
    if (fn === 'AVERAGE' || fn === 'AVG') return values.length > 0 ? String(values.reduce((a, b) => a + b, 0) / values.length) : '0'
    if (fn === 'MIN') return values.length > 0 ? String(Math.min(...values)) : '0'
    if (fn === 'MAX') return values.length > 0 ? String(Math.max(...values)) : '0'
    if (fn === 'COUNT') return String(values.length)

    // IF(condition, true_val, false_val)
    if (fn === 'IF') {
      const ifParts = splitIfArgs(args)
      if (ifParts.length === 3) {
        try {
          const condResult = evaluateSimpleExpr(ifParts[0], data, visited)
          if (condResult === 'TRUE' || (condResult !== '' && condResult !== 'FALSE' && !isNaN(Number(condResult)) && Number(condResult) !== 0)) {
            return evaluateSimpleExpr(ifParts[1], data, visited)
          } else {
            return evaluateSimpleExpr(ifParts[2], data, visited)
          }
        } catch {
          return '#ERROR'
        }
      }
      return '#ERROR'
    }
  }

  // Simple expression with cell references
  return evaluateSimpleExpr(expr, data, visited)
}

function splitIfArgs(args: string): string[] {
  const result: string[] = []
  let depth = 0
  let current = ''
  for (const ch of args) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) {
      result.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  if (current.trim()) result.push(current.trim())
  return result
}

function evaluateSimpleExpr(expr: string, data: Record<string, string>, visited: Set<string>): string {
  // Replace cell references with their values
  let jsExpr = expr.replace(/([A-Z]\d+)/gi, (match) => {
    const ref = parseCellRef(match)
    if (!ref) return '0'
    const key = `${ref.row}-${ref.col}`
    const val = resolveCellValue(key, data, new Set(visited))
    return val === '' || isNaN(Number(val)) ? '0' : val
  })

  // Replace ^ with **
  jsExpr = jsExpr.replace(/\^/g, '**')

  // Handle percentage: number% → (number/100)
  jsExpr = jsExpr.replace(/([\d.]+)%/g, '($1/100)')

  // Safety check: only allow safe characters (digits, operators, parens, dots, percent, spaces, and ** for power)
  const sanitized = jsExpr.replace(/\*\*/g, '^')
  if (!/^[\d+\-*/^().%\s]+$/.test(sanitized)) {
    // Allow computed values that may include negative signs from cell resolution
    if (!/^[\d+\-*/^().%e\s]+$/.test(sanitized)) return '#ERROR'
  }

  try {
    const fn = new Function(`"use strict"; return (${jsExpr})`)
    const result = fn()
    if (typeof result === 'number') {
      if (!isFinite(result)) return '#DIV/0'
      // Round to avoid floating point weirdness
      return String(Math.round(result * 1e10) / 1e10)
    }
    return String(result)
  } catch {
    return '#ERROR'
  }
}

function resolveCellValue(key: string, data: Record<string, string>, visited: Set<string>): string {
  if (visited.has(key)) return '#CIRC' // Circular reference
  const raw = data[key] || ''
  if (!raw.startsWith('=')) return raw
  visited.add(key)
  return evaluateFormula(raw, data, visited)
}

function getCellDisplay(key: string, data: Record<string, string>): string {
  const raw = data[key] || ''
  if (!raw.startsWith('=')) return raw
  const result = evaluateFormula(raw, data)
  return result
}

function getCellRaw(key: string, data: Record<string, string>): string {
  return data[key] || ''
}

// ─── COMPONENT ──────────────────────────────────
export function SpreadsheetTool({ data, onChange }: SpreadsheetToolProps) {
  const [selectedCell, setSelectedCell] = useState<string | null>(null)
  const [editingCell, setEditingCell] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const [colWidths, setColWidths] = useState<number[]>(Array(COLS).fill(90))
  const inputRef = useRef<HTMLInputElement>(null)
  const tableRef = useRef<HTMLTableElement>(null)
  const resizingCol = useRef<number | null>(null)
  const resizeStartX = useRef(0)
  const resizeStartWidth = useRef(0)

  useEffect(() => {
    if (editingCell && inputRef.current) inputRef.current.focus()
  }, [editingCell])

  const cellLabel = useMemo(() => {
    if (!selectedCell) return ''
    const [row, col] = selectedCell.split('-').map(Number)
    return `${COL_LETTERS[col]}${row + 1}`
  }, [selectedCell])

  const handleCellClick = (key: string) => {
    setSelectedCell(key)
    setEditingCell(null)
  }

  const handleCellDoubleClick = (key: string) => {
    setEditingCell(key)
    setEditValue(data[key] || '')
  }

  const handleCellCommit = (key: string) => {
    onChange({ ...data, [key]: editValue })
    setEditingCell(null)
  }

  const handleKeyDown = (e: React.KeyboardEvent, key: string) => {
    const [row, col] = key.split('-').map(Number)
    if (e.key === 'Enter') {
      handleCellCommit(key)
      if (row < ROWS - 1) setSelectedCell(`${row + 1}-${col}`)
    } else if (e.key === 'Tab') {
      e.preventDefault()
      handleCellCommit(key)
      if (col < COLS - 1) setSelectedCell(`${row}-${col + 1}`)
    } else if (e.key === 'Escape') {
      setEditingCell(null)
    }
  }

  const handleSelectedKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!selectedCell) return
    const [row, col] = selectedCell.split('-').map(Number)

    if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault()
      setEditingCell(selectedCell)
      setEditValue(data[selectedCell] || '')
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      onChange({ ...data, [selectedCell]: '' })
    } else if (e.key === 'ArrowUp' && row > 0) {
      e.preventDefault(); setSelectedCell(`${row - 1}-${col}`)
    } else if (e.key === 'ArrowDown' && row < ROWS - 1) {
      e.preventDefault(); setSelectedCell(`${row + 1}-${col}`)
    } else if (e.key === 'ArrowLeft' && col > 0) {
      e.preventDefault(); setSelectedCell(`${row}-${col - 1}`)
    } else if (e.key === 'ArrowRight' && col < COLS - 1) {
      e.preventDefault(); setSelectedCell(`${row}-${col + 1}`)
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      // Start typing in cell
      setEditingCell(selectedCell)
      setEditValue(e.key)
    }
  }, [selectedCell, data, onChange])

  // ─── COLUMN RESIZE ───────────────────────────
  const handleResizeMouseDown = (e: React.MouseEvent, colIdx: number) => {
    e.preventDefault()
    resizingCol.current = colIdx
    resizeStartX.current = e.clientX
    resizeStartWidth.current = colWidths[colIdx]

    const handleMouseMove = (ev: MouseEvent) => {
      if (resizingCol.current === null) return
      const diff = ev.clientX - resizeStartX.current
      setColWidths(prev => {
        const next = [...prev]
        next[resizingCol.current!] = Math.max(50, resizeStartWidth.current + diff)
        return next
      })
    }

    const handleMouseUp = () => {
      resizingCol.current = null
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }

  // ─── FORMULA BAR SUBMIT ──────────────────────
  const handleFormulaBarSubmit = () => {
    if (!selectedCell) return
    if (editingCell) {
      handleCellCommit(editingCell)
    } else {
      // Direct edit from formula bar
      onChange({ ...data, [selectedCell]: editValue })
    }
  }

  const handleFormulaBarKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleFormulaBarSubmit()
    } else if (e.key === 'Escape') {
      setEditingCell(null)
      setEditValue('')
    }
  }

  // Sync formula bar with selected cell
  useEffect(() => {
    if (!editingCell && selectedCell) {
      setEditValue(getCellRaw(selectedCell, data))
    }
  }, [selectedCell, editingCell])

  // When editing, sync editValue with formula bar
  const formulaBarValue = editingCell ? editValue : (selectedCell ? getCellRaw(selectedCell, data) : '')

  const selectedCellDisplay = selectedCell ? getCellDisplay(selectedCell, data) : ''

  return (
    <div className="h-full flex flex-col" onKeyDown={handleSelectedKeyDown} tabIndex={0}>
      {/* Formula Bar */}
      <div className="flex items-center gap-2 px-3 py-2 bg-slate-800/60 border-b border-slate-700 flex-shrink-0">
        <span className="text-xs font-mono text-emerald-400 w-10 text-right flex-shrink-0">
          {cellLabel}
        </span>
        <div className="w-px h-5 bg-slate-700" />
        <span className="text-xs text-slate-500 flex-shrink-0">fx</span>
        <input
          value={formulaBarValue}
          onChange={(e) => {
            setEditValue(e.target.value)
            if (editingCell) {
              // Live preview while typing formula
            }
          }}
          onKeyDown={handleFormulaBarKeyDown}
          onFocus={() => {
            if (selectedCell && !editingCell) {
              setEditingCell(selectedCell)
              setEditValue(getCellRaw(selectedCell, data))
            }
          }}
          className="flex-1 h-7 border border-slate-700 rounded px-2 text-sm font-mono bg-slate-800/50 text-slate-200 focus:outline-none focus:border-emerald-500/50"
          placeholder="Enter value or formula (e.g., =SUM(A1:A10))"
        />
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-1 px-3 py-1.5 bg-slate-800/40 border-b border-slate-700/50 flex-shrink-0 overflow-x-auto">
        <ToolbarButton label="Σ" title="Sum (SUM)" onClick={() => {
          if (!selectedCell) return
          const [row] = selectedCell.split('-').map(Number)
          // Find contiguous numbers above
          let startRow = row - 1
          while (startRow >= 0 && data[`${startRow}-${selectedCell.split('-')[1]}`]) startRow--
          startRow++
          if (startRow < row) {
            const col = selectedCell.split('-')[1]
            const formula = `=SUM(${COL_LETTERS[parseInt(col)]}${startRow + 1}:${COL_LETTERS[parseInt(col)]}${row})`
            onChange({ ...data, [selectedCell]: formula })
          }
        }} />
        <ToolbarButton label="Avg" title="Average" onClick={() => {
          if (!selectedCell) return
          const [row] = selectedCell.split('-').map(Number)
          let startRow = row - 1
          while (startRow >= 0 && data[`${startRow}-${selectedCell.split('-')[1]}`]) startRow--
          startRow++
          if (startRow < row) {
            const col = selectedCell.split('-')[1]
            const formula = `=AVERAGE(${COL_LETTERS[parseInt(col)]}${startRow + 1}:${COL_LETTERS[parseInt(col)]}${row})`
            onChange({ ...data, [selectedCell]: formula })
          }
        }} />
        <div className="w-px h-5 bg-slate-700 mx-1" />
        <ToolbarButton label="%" title="Format as %" onClick={() => {
          if (!selectedCell) return
          const raw = data[selectedCell] || ''
          if (raw && !raw.startsWith('=')) {
            const num = parseFloat(raw)
            if (!isNaN(num)) onChange({ ...data, [selectedCell]: String(num / 100) })
          }
        }} />
        <ToolbarButton label="1,000" title="Format number" onClick={() => {
          // Toggle number format display
        }} />
        <div className="w-px h-5 bg-slate-700 mx-1" />
        <ToolbarButton label="B" title="Bold" bold onClick={() => {}} />
        <ToolbarButton label="←" title="Clear cell" onClick={() => {
          if (selectedCell) onChange({ ...data, [selectedCell]: '' })
        }} />
      </div>

      {/* Spreadsheet Grid */}
      <div className="flex-1 overflow-auto" ref={tableRef}>
        <table className="border-collapse min-w-full">
          <thead>
            <tr>
              <th className="sticky top-0 bg-slate-800 border border-slate-700 w-12 min-w-[48px] text-xs text-slate-500 font-normal h-7 z-10"></th>
              {COL_LETTERS.map((letter, ci) => (
                <th key={letter} className="sticky top-0 bg-slate-800 border border-slate-700 text-xs text-slate-400 font-medium h-7 z-10 select-none relative"
                  style={{ minWidth: colWidths[ci], width: colWidths[ci] }}>
                  {letter}
                  {/* Column resize handle */}
                  <div
                    className="absolute right-0 top-0 w-1.5 h-full cursor-col-resize hover:bg-emerald-500/30 transition-colors z-20"
                    onMouseDown={(e) => handleResizeMouseDown(e, ci)}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: ROWS }, (_, row) => (
              <tr key={row}>
                <td className="sticky left-0 bg-slate-800/80 border border-slate-700 text-xs text-slate-500 text-center h-7 w-12 min-w-[48px] font-mono z-[5] select-none">
                  {row + 1}
                </td>
                {Array.from({ length: COLS }, (_, col) => {
                  const key = `${row}-${col}`
                  const isSelected = selectedCell === key
                  const isEditing = editingCell === key
                  const displayValue = getCellDisplay(key, data)
                  const rawValue = data[key] || ''
                  const isFormula = rawValue.startsWith('=')
                  const isError = displayValue.startsWith('#')
                  const isNumber = !isFormula && displayValue !== '' && !isNaN(Number(displayValue))

                  return (
                    <td key={col}
                      className={`border border-slate-700 h-7 px-1 relative ${
                        isSelected
                          ? 'outline outline-2 outline-emerald-500 outline-offset-[-1px] bg-emerald-500/5'
                          : 'hover:bg-slate-800/50'
                      } bg-slate-900/30`}
                      style={{ minWidth: colWidths[col], width: colWidths[col] }}
                      onClick={() => handleCellClick(key)}
                      onDoubleClick={() => handleCellDoubleClick(key)}>
                      {isEditing ? (
                        <input
                          ref={inputRef}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onKeyDown={(e) => handleKeyDown(e, key)}
                          onBlur={() => handleCellCommit(key)}
                          className="w-full h-full outline-none bg-slate-800 text-sm font-mono text-slate-200 border-none p-0"
                        />
                      ) : (
                        <span className={`text-sm font-mono truncate block leading-7 ${
                          isError ? 'text-red-400' :
                          isFormula ? 'text-blue-300' :
                          isNumber ? 'text-slate-200 text-right' :
                          'text-slate-300'
                        }`}>
                          {isNumber ? Number(displayValue).toLocaleString('en-US', {
                            minimumFractionDigits: 0,
                            maximumFractionDigits: 4
                          }) : displayValue}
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

      {/* Status Bar */}
      <div className="flex items-center justify-between px-3 py-1 bg-slate-800/40 border-t border-slate-700/50 flex-shrink-0 text-[10px] text-slate-500">
        <div className="flex gap-3">
          <span>{ROWS} rows × {COLS} cols</span>
          {selectedCell && <span>Cell: {cellLabel}</span>}
        </div>
        <div className="flex gap-3">
          {selectedCell && data[selectedCell] && (
            <>
              {(() => {
                const display = getCellDisplay(selectedCell, data)
                const num = Number(display)
                if (!isNaN(num) && display !== '') {
                  return (
                    <>
                      <span>Sum: {num.toFixed(2)}</span>
                      <span>Avg: {num.toFixed(2)}</span>
                    </>
                  )
                }
                return null
              })()}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── TOOLBAR BUTTON ─────────────────────────────
function ToolbarButton({ label, title, onClick, bold }: {
  label: string; title: string; onClick: () => void; bold?: boolean
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`h-6 min-w-[28px] px-1.5 rounded text-xs transition-colors ${
        bold ? 'font-bold' : 'font-medium'
      } text-slate-400 hover:text-white hover:bg-slate-700`}>
      {label}
    </button>
  )
}
