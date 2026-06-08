'use client'

import { useState } from 'react'

export function CalculatorTool() {
  const [display, setDisplay] = useState('0')
  const [previousValue, setPreviousValue] = useState<number | null>(null)
  const [operation, setOperation] = useState<string | null>(null)
  const [resetDisplay, setResetDisplay] = useState(false)

  const handleNumber = (num: string) => {
    if (resetDisplay) { setDisplay(num); setResetDisplay(false) }
    else setDisplay(display === '0' ? num : display + num)
  }
  const handleDecimal = () => {
    if (resetDisplay) { setDisplay('0.'); setResetDisplay(false) }
    else if (!display.includes('.')) setDisplay(display + '.')
  }
  const calculate = (a: number, b: number, op: string): number => {
    switch (op) { case '+': return a + b; case '-': return a - b; case '×': return a * b; case '÷': return b !== 0 ? a / b : 0; default: return b }
  }
  const handleOperation = (op: string) => {
    const current = parseFloat(display)
    if (previousValue !== null && operation) { const result = calculate(previousValue, current, operation); setDisplay(String(result)); setPreviousValue(result) }
    else setPreviousValue(current)
    setOperation(op); setResetDisplay(true)
  }
  const handleEquals = () => {
    if (previousValue !== null && operation) {
      const result = calculate(previousValue, parseFloat(display), operation)
      setDisplay(String(result)); setPreviousValue(null); setOperation(null); setResetDisplay(true)
    }
  }
  const handleClear = () => { setDisplay('0'); setPreviousValue(null); setOperation(null); setResetDisplay(false) }
  const handleBackspace = () => { setDisplay(display.length > 1 ? display.slice(0, -1) : '0') }
  const handlePercent = () => { setDisplay(String(parseFloat(display) / 100)) }
  const handleNegate = () => { setDisplay(String(parseFloat(display) * -1)) }

  const handleButton = (btn: string) => {
    if (btn >= '0' && btn <= '9') handleNumber(btn)
    else if (btn === '.') handleDecimal()
    else if (btn === 'C') handleClear()
    else if (btn === '±') handleNegate()
    else if (btn === '%') handlePercent()
    else if (btn === '⌫') handleBackspace()
    else if (['+', '-', '×', '÷'].includes(btn)) handleOperation(btn)
    else if (btn === '=') handleEquals()
  }

  const getButtonStyle = (btn: string) => {
    if (btn === '=') return 'bg-emerald-600 hover:bg-emerald-500 text-white font-bold'
    if (['+', '-', '×', '÷'].includes(btn)) return 'bg-slate-700 hover:bg-slate-600 text-emerald-400 font-semibold'
    if (btn === 'C') return 'bg-red-500/20 hover:bg-red-500/30 text-red-400'
    return 'bg-slate-800 hover:bg-slate-700 text-slate-200'
  }

  const buttons = [['C', '±', '%', '÷'], ['7', '8', '9', '×'], ['4', '5', '6', '-'], ['1', '2', '3', '+'], ['0', '.', '⌫', '=']]

  return (
    <div className="p-3">
      <div className="bg-slate-800 rounded-xl p-4 mb-3 border border-slate-700">
        <div className="text-right">
          {operation && previousValue !== null && <div className="text-xs text-slate-500 mb-1">{previousValue} {operation}</div>}
          <div className="text-2xl font-mono font-bold text-white truncate">{display}</div>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {buttons.flat().map((btn, idx) => (
          <button key={idx} onClick={() => handleButton(btn)}
            className={`h-11 rounded-lg text-sm font-medium transition-colors ${getButtonStyle(btn)}`}>
            {btn}
          </button>
        ))}
      </div>
    </div>
  )
}
