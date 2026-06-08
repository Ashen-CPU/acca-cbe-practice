'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'

export function CalculatorTool() {
  const [display, setDisplay] = useState('0')
  const [previousValue, setPreviousValue] = useState<number | null>(null)
  const [operation, setOperation] = useState<string | null>(null)
  const [resetDisplay, setResetDisplay] = useState(false)

  const handleNumber = (num: string) => {
    if (resetDisplay) {
      setDisplay(num)
      setResetDisplay(false)
    } else {
      setDisplay(display === '0' ? num : display + num)
    }
  }

  const handleDecimal = () => {
    if (resetDisplay) {
      setDisplay('0.')
      setResetDisplay(false)
    } else if (!display.includes('.')) {
      setDisplay(display + '.')
    }
  }

  const handleOperation = (op: string) => {
    const current = parseFloat(display)
    if (previousValue !== null && operation) {
      const result = calculate(previousValue, current, operation)
      setDisplay(String(result))
      setPreviousValue(result)
    } else {
      setPreviousValue(current)
    }
    setOperation(op)
    setResetDisplay(true)
  }

  const calculate = (a: number, b: number, op: string): number => {
    switch (op) {
      case '+': return a + b
      case '-': return a - b
      case '×': return a * b
      case '÷': return b !== 0 ? a / b : 0
      default: return b
    }
  }

  const handleEquals = () => {
    if (previousValue !== null && operation) {
      const current = parseFloat(display)
      const result = calculate(previousValue, current, operation)
      setDisplay(String(result))
      setPreviousValue(null)
      setOperation(null)
      setResetDisplay(true)
    }
  }

  const handleClear = () => {
    setDisplay('0')
    setPreviousValue(null)
    setOperation(null)
    setResetDisplay(false)
  }

  const handleBackspace = () => {
    if (display.length > 1) {
      setDisplay(display.slice(0, -1))
    } else {
      setDisplay('0')
    }
  }

  const handlePercent = () => {
    const current = parseFloat(display)
    setDisplay(String(current / 100))
  }

  const handleNegate = () => {
    setDisplay(String(parseFloat(display) * -1))
  }

  const buttons = [
    ['C', '±', '%', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '-'],
    ['1', '2', '3', '+'],
    ['0', '.', '⌫', '='],
  ]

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
    if (btn === '=') return 'bg-emerald-600 hover:bg-emerald-700 text-white font-bold'
    if (['+', '-', '×', '÷'].includes(btn)) return 'bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold'
    if (btn === 'C') return 'bg-red-100 hover:bg-red-200 text-red-600'
    return 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-200'
  }

  return (
    <div className="p-3">
      <div className="bg-slate-800 rounded-lg p-4 mb-3">
        <div className="text-right">
          {operation && previousValue !== null && (
            <div className="text-xs text-slate-400 mb-1">
              {previousValue} {operation}
            </div>
          )}
          <div className="text-2xl font-mono font-bold text-white truncate">
            {display}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {buttons.flat().map((btn, idx) => (
          <button
            key={idx}
            onClick={() => handleButton(btn)}
            className={`h-11 rounded-lg text-sm font-medium transition-colors ${getButtonStyle(btn)} ${
              btn === '0' ? 'col-span-1' : ''
            }`}
          >
            {btn}
          </button>
        ))}
      </div>
    </div>
  )
}
