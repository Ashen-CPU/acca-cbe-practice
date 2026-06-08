'use client'

import { useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/stores/app-store'
import { Move, X, ToggleLeft, ToggleRight } from 'lucide-react'

export function CalculatorTool({ floating = false, onClose }: { floating?: boolean; onClose?: () => void }) {
  const { calculatorMode, toggleCalculatorMode } = useAppStore()
  const isScientific = calculatorMode === 'scientific'

  const [display, setDisplay] = useState('0')
  const [expression, setExpression] = useState('')
  const [previousValue, setPreviousValue] = useState<number | null>(null)
  const [operation, setOperation] = useState<string | null>(null)
  const [resetDisplay, setResetDisplay] = useState(false)
  const [memory, setMemory] = useState<number>(0)
  const [angleMode, setAngleMode] = useState<'DEG' | 'RAD'>('DEG')
  const [hasError, setHasError] = useState(false)

  const toRad = (deg: number) => deg * (Math.PI / 180)
  const toDeg = (rad: number) => rad * (180 / Math.PI)
  const angleConvert = (val: number) => angleMode === 'DEG' ? toRad(val) : val

  const handleNumber = useCallback((num: string) => {
    if (hasError) { setHasError(false); setDisplay(num); setExpression(num); return }
    if (resetDisplay) { setDisplay(num); setExpression(num); setResetDisplay(false) }
    else {
      const newDisplay = display === '0' && num !== '.' ? num : display + num
      const newExpr = expression === '0' && num !== '.' ? num : expression + num
      setDisplay(newDisplay)
      setExpression(newExpr)
    }
  }, [display, expression, resetDisplay, hasError])

  const handleDecimal = useCallback(() => {
    if (hasError) { setHasError(false); setDisplay('0.'); setExpression('0.'); return }
    if (resetDisplay) { setDisplay('0.'); setExpression('0.'); setResetDisplay(false) }
    else if (!display.includes('.')) { setDisplay(display + '.'); setExpression(expression + '.') }
  }, [display, expression, resetDisplay, hasError])

  const calculate = (a: number, b: number, op: string): number => {
    switch (op) {
      case '+': return a + b
      case '-': return a - b
      case '×': return a * b
      case '÷': return b !== 0 ? a / b : NaN
      default: return b
    }
  }

  const handleOperation = useCallback((op: string) => {
    if (hasError) return
    const current = parseFloat(display)
    if (isNaN(current)) return
    if (previousValue !== null && operation) {
      const result = calculate(previousValue, current, operation)
      if (isNaN(result) || !isFinite(result)) { setDisplay('Error'); setExpression('Error'); setHasError(true); return }
      const rounded = parseFloat(result.toPrecision(12))
      setDisplay(String(rounded))
      setExpression(String(rounded) + ' ' + op + ' ')
      setPreviousValue(rounded)
    } else {
      setExpression(display + ' ' + op + ' ')
      setPreviousValue(current)
    }
    setOperation(op)
    setResetDisplay(true)
  }, [display, expression, previousValue, operation, resetDisplay, hasError])

  const handleEquals = useCallback(() => {
    if (hasError) return
    if (previousValue !== null && operation) {
      const current = parseFloat(display)
      const result = calculate(previousValue, current, operation)
      if (isNaN(result) || !isFinite(result)) { setDisplay('Error'); setExpression('Error'); setHasError(true); return }
      const rounded = parseFloat(result.toPrecision(12))
      setExpression(expression + display + ' =')
      setDisplay(String(rounded))
      setPreviousValue(null)
      setOperation(null)
      setResetDisplay(true)
    }
  }, [display, expression, previousValue, operation, hasError])

  const handleClear = useCallback(() => {
    setDisplay('0'); setExpression(''); setPreviousValue(null)
    setOperation(null); setResetDisplay(false); setHasError(false)
  }, [])

  const handleClearEntry = useCallback(() => {
    setDisplay('0'); setHasError(false)
  }, [])

  const handleBackspace = useCallback(() => {
    if (hasError) { handleClear(); return }
    const newDisplay = display.length > 1 ? display.slice(0, -1) : '0'
    setDisplay(newDisplay)
  }, [display, hasError, handleClear])

  const handlePercent = useCallback(() => {
    if (hasError) return
    const val = parseFloat(display)
    setDisplay(String(parseFloat((val / 100).toPrecision(12))))
    setResetDisplay(true)
  }, [display, hasError])

  const handleNegate = useCallback(() => {
    if (hasError) return
    setDisplay(String(parseFloat(display) * -1))
  }, [display, hasError])

  const handleReciprocal = useCallback(() => {
    if (hasError) return
    const val = parseFloat(display)
    if (val === 0) { setDisplay('Error'); setHasError(true); return }
    setDisplay(String(parseFloat((1 / val).toPrecision(12))))
    setResetDisplay(true)
  }, [display, hasError])

  const handleSquare = useCallback(() => {
    if (hasError) return
    const val = parseFloat(display)
    setDisplay(String(parseFloat((val * val).toPrecision(12))))
    setResetDisplay(true)
  }, [display, hasError])

  const handleCube = useCallback(() => {
    if (hasError) return
    const val = parseFloat(display)
    setDisplay(String(parseFloat((val * val * val).toPrecision(12))))
    setResetDisplay(true)
  }, [display, hasError])

  const handleSqrt = useCallback(() => {
    if (hasError) return
    const val = parseFloat(display)
    if (val < 0) { setDisplay('Error'); setHasError(true); return }
    setDisplay(String(parseFloat(Math.sqrt(val).toPrecision(12))))
    setResetDisplay(true)
  }, [display, hasError])

  const handlePower = useCallback(() => {
    if (hasError) return
    handleOperation('^')
  }, [hasError, handleOperation])

  const handleTrig = useCallback((fn: 'sin' | 'cos' | 'tan') => {
    if (hasError) return
    const val = angleConvert(parseFloat(display))
    let result: number
    switch (fn) {
      case 'sin': result = Math.sin(val); break
      case 'cos': result = Math.cos(val); break
      case 'tan': result = Math.tan(val); break
    }
    if (!isFinite(result)) { setDisplay('Error'); setHasError(true); return }
    setDisplay(String(parseFloat(result.toPrecision(12))))
    setResetDisplay(true)
  }, [display, hasError, angleMode])

  const handleLog = useCallback(() => {
    if (hasError) return
    const val = parseFloat(display)
    if (val <= 0) { setDisplay('Error'); setHasError(true); return }
    setDisplay(String(parseFloat(Math.log10(val).toPrecision(12))))
    setResetDisplay(true)
  }, [display, hasError])

  const handleLn = useCallback(() => {
    if (hasError) return
    const val = parseFloat(display)
    if (val <= 0) { setDisplay('Error'); setHasError(true); return }
    setDisplay(String(parseFloat(Math.log(val).toPrecision(12))))
    setResetDisplay(true)
  }, [display, hasError])

  const handleFactorial = useCallback(() => {
    if (hasError) return
    const val = parseInt(display)
    if (val < 0 || val > 170) { setDisplay('Error'); setHasError(true); return }
    let result = 1
    for (let i = 2; i <= val; i++) result *= i
    setDisplay(String(result))
    setResetDisplay(true)
  }, [display, hasError])

  const handlePi = useCallback(() => {
    setDisplay(String(Math.PI))
    setResetDisplay(true)
  }, [])

  const handleE = useCallback(() => {
    setDisplay(String(Math.E))
    setResetDisplay(true)
  }, [])

  const handleMemoryStore = useCallback(() => setMemory(parseFloat(display)), [display])
  const handleMemoryRecall = useCallback(() => { setDisplay(String(memory)); setResetDisplay(true) }, [memory])
  const handleMemoryAdd = useCallback(() => setMemory(memory + parseFloat(display)), [memory, display])
  const handleMemoryClear = useCallback(() => setMemory(0), [])

  const getButtonStyle = (btn: string, type: 'num' | 'op' | 'fn' | 'eq' | 'clear') => {
    if (type === 'eq') return 'bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-md shadow-emerald-500/20'
    if (type === 'clear') return 'bg-red-500/20 hover:bg-red-500/30 text-red-400 font-medium'
    if (type === 'op') return 'bg-slate-700 hover:bg-slate-600 text-emerald-400 font-semibold'
    if (type === 'fn') return 'bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs'
    return 'bg-slate-800 hover:bg-slate-700 text-slate-200'
  }

  const standardButtons = [
    ['C', 'CE', '⌫', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '-'],
    ['1', '2', '3', '+'],
    ['±', '0', '.', '='],
  ]

  const scientificExtra = [
    ['2nd', angleMode, 'MC', 'MR'],
    ['sin', 'cos', 'tan', '^'],
    ['log', 'ln', '√', 'x²'],
    ['π', 'e', 'n!', '1/x'],
  ]

  const handleStandardButton = (btn: string) => {
    if (btn >= '0' && btn <= '9') handleNumber(btn)
    else if (btn === '.') handleDecimal()
    else if (btn === 'C') handleClear()
    else if (btn === 'CE') handleClearEntry()
    else if (btn === '⌫') handleBackspace()
    else if (btn === '±') handleNegate()
    else if (btn === '%') handlePercent()
    else if (['+', '-', '×', '÷'].includes(btn)) handleOperation(btn)
    else if (btn === '=') handleEquals()
  }

  const handleScientificButton = (btn: string) => {
    if (btn === 'sin') handleTrig('sin')
    else if (btn === 'cos') handleTrig('cos')
    else if (btn === 'tan') handleTrig('tan')
    else if (btn === 'log') handleLog()
    else if (btn === 'ln') handleLn()
    else if (btn === '√') handleSqrt()
    else if (btn === 'x²') handleSquare()
    else if (btn === 'x³') handleCube()
    else if (btn === '^') handlePower()
    else if (btn === 'π') handlePi()
    else if (btn === 'e') handleE()
    else if (btn === 'n!') handleFactorial()
    else if (btn === '1/x') handleReciprocal()
    else if (btn === 'MC') handleMemoryClear()
    else if (btn === 'MR') handleMemoryRecall()
    else if (btn === '2nd') setAngleMode(a => a === 'DEG' ? 'RAD' : 'DEG')
    else if (btn === 'DEG' || btn === 'RAD') setAngleMode(btn as 'DEG' | 'RAD')
    else if (btn === 'M+') handleMemoryAdd()
    else if (btn === 'MS') handleMemoryStore()
  }

  return (
    <div className={`flex flex-col ${floating ? '' : 'p-3'}`}>
      {/* Header */}
      {floating && (
        <div className="flex items-center justify-between px-3 py-2 bg-slate-800/80 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-xs font-medium text-slate-300">TI-30XS</span>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={toggleCalculatorMode} className="text-slate-400 hover:text-white p-1 rounded transition-colors" title="Toggle mode">
              {isScientific ? <ToggleRight className="w-5 h-5 text-emerald-400" /> : <ToggleLeft className="w-4 h-4" />}
            </button>
            {onClose && (
              <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded transition-colors">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Display - TI-30XS style */}
      <div className="bg-[#c8d5b0] mx-3 mt-3 mb-2 rounded-lg p-3 border-2 border-slate-600 shadow-inner">
        <div className="flex items-center justify-between mb-1">
          <div className="flex gap-1">
            {isScientific && <span className="text-[10px] text-slate-600 font-mono">{angleMode}</span>}
            {memory !== 0 && <span className="text-[10px] text-slate-600 font-mono">M</span>}
          </div>
          <span className="text-[10px] text-slate-600 font-mono">
            {isScientific ? 'SCI' : 'STD'}
          </span>
        </div>
        {expression && (
          <div className="text-right text-xs text-slate-600 font-mono truncate mb-0.5 min-h-[16px]">
            {expression}
          </div>
        )}
        <div className={`text-right font-mono font-bold truncate ${hasError ? 'text-red-700' : 'text-slate-900'} ${display.length > 10 ? 'text-lg' : 'text-2xl'}`}>
          {display}
        </div>
      </div>

      {/* Mode Toggle (non-floating) */}
      {!floating && (
        <div className="flex justify-center mb-2 px-3">
          <button
            onClick={toggleCalculatorMode}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-800 text-slate-400 hover:text-white transition-colors border border-slate-700"
          >
            {isScientific ? <ToggleRight className="w-4 h-4 text-emerald-400" /> : <ToggleLeft className="w-3.5 h-3.5" />}
            {isScientific ? 'Scientific' : 'Standard'}
          </button>
        </div>
      )}

      {/* Scientific Extra Buttons */}
      {isScientific && (
        <div className="px-3 mb-1">
          <div className="grid grid-cols-4 gap-1">
            {scientificExtra.flat().map((btn, idx) => (
              <button key={`sci-${idx}`} onClick={() => handleScientificButton(String(btn))}
                className={`h-8 rounded text-xs font-medium transition-colors ${getButtonStyle(String(btn), 'fn')}`}>
                {btn}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Standard Buttons */}
      <div className="px-3 pb-3">
        <div className="grid grid-cols-4 gap-1">
          {standardButtons.flat().map((btn, idx) => {
            let type: 'num' | 'op' | 'eq' | 'clear' = 'num'
            if (['+', '-', '×', '÷'].includes(btn)) type = 'op'
            else if (btn === '=') type = 'eq'
            else if (['C', 'CE'].includes(btn)) type = 'clear'

            return (
              <button key={`std-${idx}`} onClick={() => handleStandardButton(btn)}
                className={`h-10 rounded-lg text-sm font-medium transition-colors ${getButtonStyle(btn, type)} ${btn === '0' ? '' : ''}`}>
                {btn}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
