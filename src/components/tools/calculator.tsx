'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/stores/app-store'
import { Move, X, ToggleLeft, ToggleRight } from 'lucide-react'

export function CalculatorTool({ floating = false, onClose }: { floating?: boolean; onClose?: () => void }) {
  const { calculatorMode, toggleCalculatorMode } = useAppStore()
  const isScientific = calculatorMode === 'scientific'

  // Expression-based calculator like a real scientific calculator
  const [expression, setExpression] = useState('')
  const [result, setResult] = useState('0')
  const [history, setHistory] = useState('') // Shows previous expression
  const [memory, setMemory] = useState<number>(0)
  const [angleMode, setAngleMode] = useState<'DEG' | 'RAD'>('DEG')
  const [hasError, setHasError] = useState(false)
  const [justEvaluated, setJustEvaluated] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // ─── KEYBOARD SUPPORT ─────────────────────────
  const { activeTool } = useAppStore()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle when calculator is the active tool (reliable state check)
      if (activeTool !== 'calculator') return

      // Don't intercept if user is typing in an input/textarea
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return

      const key = e.key

      // Number keys
      if (key >= '0' && key <= '9') { e.preventDefault(); appendToExpression(key) }
      else if (key === '.') { e.preventDefault(); appendToExpression('.') }
      // Operators
      else if (key === '+') { e.preventDefault(); appendToExpression('+') }
      else if (key === '-') { e.preventDefault(); appendToExpression('-') }
      else if (key === '*') { e.preventDefault(); appendToExpression('×') }
      else if (key === '/') { e.preventDefault(); appendToExpression('÷') }
      else if (key === '%') { e.preventDefault(); handlePercent() }
      else if (key === '^') { e.preventDefault(); appendToExpression('^') }
      // Parens
      else if (key === '(') { e.preventDefault(); appendToExpression('(') }
      else if (key === ')') { e.preventDefault(); appendToExpression(')') }
      // Evaluate
      else if (key === 'Enter' || key === '=') { e.preventDefault(); evaluate() }
      // Backspace
      else if (key === 'Backspace') { e.preventDefault(); handleBackspace() }
      // Clear
      else if (key === 'Escape') { e.preventDefault(); handleClear() }
      // Delete = CE
      else if (key === 'Delete') { e.preventDefault(); handleClearEntry() }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [expression, justEvaluated, hasError, activeTool]) // Re-bind when state or tool changes

  // ─── EXPRESSION HANDLING ──────────────────────
  const appendToExpression = useCallback((value: string) => {
    if (hasError) { setHasError(false); setExpression(''); setResult('0') }

    if (justEvaluated) {
      setJustEvaluated(false)
      // If the user types an operator after evaluation, continue with result
      if (['+', '-', '×', '÷', '^'].includes(value)) {
        setExpression(result + value)
        setResult('0')
        return
      }
      // If the user types a number, start fresh
      setExpression(value)
      setResult('0')
      return
    }

    setExpression(prev => {
      const newExpr = prev + value
      // Try to evaluate in real-time
      tryLiveEvaluate(newExpr)
      return newExpr
    })
  }, [justEvaluated, hasError, result])

  // Live evaluation as user types
  const tryLiveEvaluate = (expr: string) => {
    try {
      const evalResult = safeEval(expr)
      if (evalResult !== null && isFinite(evalResult)) {
        setResult(formatNumber(evalResult))
      }
    } catch {
      // Don't show error during typing
    }
  }

  // ─── SAFE EVALUATION ─────────────────────────
  const safeEval = (expr: string): number | null => {
    if (!expr.trim()) return null

    // Replace display symbols with JS operators
    let jsExpr = expr
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/\^/g, '**')
      .replace(/π/g, `(${Math.PI})`)
      .replace(/ℯ/g, `(${Math.E})`)  // Mathematical Euler symbol — unambiguous, unlike 'e'

    // Handle % as percentage: "800*6%" = "800*0.06"
    // Pattern: number% or )%
    jsExpr = jsExpr.replace(/([\d.]+)%/g, '($1/100)')
    // Also handle: number * number% → number * (number/100) which is already covered

    // Handle implicit multiplication: 2π → 2*π, 3( → 3*(, 2ℯ → 2*ℯ
    jsExpr = jsExpr.replace(/(\d)\(/g, '$1*(')
    jsExpr = jsExpr.replace(/(\d)π/g, '$1*(' + Math.PI + ')')
    jsExpr = jsExpr.replace(/(\d)ℯ/g, '$1*(' + Math.E + ')')
    jsExpr = jsExpr.replace(/\)(\d)/g, ')*$1')
    jsExpr = jsExpr.replace(/\)\(/g, ')*(')

    // Handle scientific functions
    jsExpr = jsExpr.replace(/sin\(/g, `Math.sin(${angleMode === 'DEG' ? 'Math.PI/180*' : ''}(`)
    jsExpr = jsExpr.replace(/cos\(/g, `Math.cos(${angleMode === 'DEG' ? 'Math.PI/180*' : ''}(`)
    jsExpr = jsExpr.replace(/tan\(/g, `Math.tan(${angleMode === 'DEG' ? 'Math.PI/180*' : ''}(`)
    jsExpr = jsExpr.replace(/log\(/g, 'Math.log10(')
    jsExpr = jsExpr.replace(/ln\(/g, 'Math.log(')
    jsExpr = jsExpr.replace(/sqrt\(/g, 'Math.sqrt(')

    // Count parentheses
    const opens = (jsExpr.match(/\(/g) || []).length
    const closes = (jsExpr.match(/\)/g) || []).length
    for (let i = 0; i < opens - closes; i++) jsExpr += ')'

    // Validate: only allow safe characters
    if (!/^[\d+\-*/.()Math\s,sincotaglqrp10eE]*$/.test(jsExpr.replace(/Math\.\w+/g, 'Math'))) {
      return null
    }

    // Use Function constructor for safe-ish evaluation
    try {
      const fn = new Function(`"use strict"; return (${jsExpr})`)
      const val = fn()
      return typeof val === 'number' ? val : null
    } catch {
      return null
    }
  }

  const formatNumber = (num: number): string => {
    if (Number.isInteger(num) && Math.abs(num) < 1e15) return num.toString()
    // For decimals, show up to 10 significant digits
    const formatted = parseFloat(num.toPrecision(10))
    const str = formatted.toString()
    // Avoid scientific notation 'e' — it collides with Euler's number in expressions
    // When result is reused (justEvaluated + operator), 'e' in the string would break
    if (!str.includes('e') && !str.includes('E')) return str
    // Large numbers: use full integer representation
    if (Math.abs(formatted) >= 1) {
      return formatted.toFixed(0)
    }
    // Very small numbers: enough decimal places to represent accurately
    const decimalPlaces = Math.min(20, Math.max(0, -Math.floor(Math.log10(Math.abs(formatted))) + 10))
    return formatted.toFixed(decimalPlaces).replace(/\.?0+$/, '')
  }

  // ─── BUTTON HANDLERS ──────────────────────────
  const evaluate = useCallback(() => {
    if (!expression.trim() || hasError) return

    const evalResult = safeEval(expression)
    if (evalResult === null || !isFinite(evalResult)) {
      setHasError(true)
      setResult('Error')
      return
    }

    const formatted = formatNumber(evalResult)
    setHistory(expression + ' =')
    setResult(formatted)
    setExpression(formatted)
    setJustEvaluated(true)
  }, [expression, hasError])

  const handleClear = useCallback(() => {
    setExpression('')
    setResult('0')
    setHistory('')
    setHasError(false)
    setJustEvaluated(false)
  }, [])

  const handleClearEntry = useCallback(() => {
    setExpression('')
    setResult('0')
    setHasError(false)
  }, [])

  const handleBackspace = useCallback(() => {
    if (hasError) { handleClear(); return }
    if (justEvaluated) { handleClear(); return }
    setExpression(prev => prev.slice(0, -1))
    setResult('0')
  }, [hasError, justEvaluated, handleClear])

  const handlePercent = useCallback(() => {
    if (hasError) return
    appendToExpression('%')
  }, [hasError, appendToExpression])

  const handleNegate = useCallback(() => {
    if (hasError) return
    if (expression.startsWith('-')) {
      setExpression(prev => prev.slice(1))
    } else if (expression) {
      setExpression(prev => '-' + prev)
    }
  }, [hasError, expression])

  const handleScientificFn = useCallback((fn: string) => {
    if (hasError) { setHasError(false); setExpression('') }
    if (justEvaluated) {
      // Apply function to current result
      setExpression(`${fn}(${result})`)
      setJustEvaluated(false)
      tryLiveEvaluate(`${fn}(${result})`)
    } else {
      appendToExpression(`${fn}(`)
    }
  }, [hasError, justEvaluated, result, appendToExpression])

  const handleSquare = useCallback(() => {
    if (hasError) return
    if (justEvaluated) {
      setExpression(`(${result})^2`)
      setJustEvaluated(false)
      tryLiveEvaluate(`(${result})^2`)
    } else if (expression) {
      appendToExpression('^2')
    }
  }, [hasError, justEvaluated, result, expression, appendToExpression])

  const handleSqrt = useCallback(() => handleScientificFn('sqrt'), [handleScientificFn])
  const handleSin = useCallback(() => handleScientificFn('sin'), [handleScientificFn])
  const handleCos = useCallback(() => handleScientificFn('cos'), [handleScientificFn])
  const handleTan = useCallback(() => handleScientificFn('tan'), [handleScientificFn])
  const handleLog = useCallback(() => handleScientificFn('log'), [handleScientificFn])
  const handleLn = useCallback(() => handleScientificFn('ln'), [handleScientificFn])

  const handlePower = useCallback(() => appendToExpression('^'), [appendToExpression])
  const handleParenOpen = useCallback(() => appendToExpression('('), [appendToExpression])
  const handleParenClose = useCallback(() => appendToExpression(')'), [appendToExpression])

  const handleFactorial = useCallback(() => {
    if (hasError) return
    const val = justEvaluated ? parseFloat(result) : safeEval(expression)
    if (val === null || val < 0 || val > 170 || !Number.isInteger(val)) {
      setHasError(true); setResult('Error'); return
    }
    let fact = 1
    for (let i = 2; i <= val; i++) fact *= i
    const formatted = formatNumber(fact)
    if (justEvaluated) {
      setHistory(`${result}! =`)
      setExpression(formatted)
    } else {
      setHistory(`${expression}! =`)
      setExpression(formatted)
    }
    setResult(formatted)
    setJustEvaluated(true)
  }, [hasError, justEvaluated, result, expression])

  const handleReciprocal = useCallback(() => {
    if (hasError) return
    const val = justEvaluated ? parseFloat(result) : safeEval(expression)
    if (val === 0 || val === null) { setHasError(true); setResult('Error'); return }
    const formatted = formatNumber(1 / val)
    if (justEvaluated) {
      setHistory(`1/(${result}) =`)
      setExpression(formatted)
    } else {
      setHistory(`1/(${expression}) =`)
      setExpression(formatted)
    }
    setResult(formatted)
    setJustEvaluated(true)
  }, [hasError, justEvaluated, result, expression])

  const handlePi = useCallback(() => appendToExpression('π'), [appendToExpression])
  const handleE = useCallback(() => appendToExpression('ℯ'), [appendToExpression])  // ℯ = mathematical Euler symbol (avoids collision with scientific notation 'e')

  const handleMemoryStore = useCallback(() => {
    const val = safeEval(expression) || parseFloat(result) || 0
    setMemory(val)
  }, [expression, result])
  const handleMemoryRecall = useCallback(() => {
    appendToExpression(String(memory))
  }, [memory, appendToExpression])
  const handleMemoryAdd = useCallback(() => {
    const val = safeEval(expression) || parseFloat(result) || 0
    setMemory(prev => prev + val)
  }, [expression, result])
  const handleMemoryClear = useCallback(() => setMemory(0), [])

  // ─── BUTTON STYLES ────────────────────────────
  const getButtonStyle = (type: 'num' | 'op' | 'fn' | 'eq' | 'clear') => {
    if (type === 'eq') return 'bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-md shadow-emerald-500/20'
    if (type === 'clear') return 'bg-red-500/20 hover:bg-red-500/30 text-red-400 font-medium'
    if (type === 'op') return 'bg-slate-700 hover:bg-slate-600 text-emerald-400 font-semibold'
    if (type === 'fn') return 'bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs'
    return 'bg-slate-800 hover:bg-slate-700 text-slate-200'
  }

  const scientificExtra = [
    ['2nd', angleMode, 'MC', 'MR'],
    ['sin', 'cos', 'tan', '^'],
    ['log', 'ln', '√', 'x²'],
    ['π', 'e', 'n!', '1/x'],
    ['(', ')', 'M+', 'MS'],
  ]

  const standardButtons = [
    ['C', 'CE', '⌫', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '-'],
    ['1', '2', '3', '+'],
    ['±', '0', '.', '%'],
  ]

  const handleStandardButton = (btn: string) => {
    if (btn >= '0' && btn <= '9') appendToExpression(btn)
    else if (btn === '.') appendToExpression('.')
    else if (btn === 'C') handleClear()
    else if (btn === 'CE') handleClearEntry()
    else if (btn === '⌫') handleBackspace()
    else if (btn === '±') handleNegate()
    else if (btn === '%') handlePercent()
    else if (['+', '-', '×', '÷'].includes(btn)) appendToExpression(btn)
    else if (btn === '=') evaluate()
  }

  const handleScientificButton = (btn: string) => {
    if (btn === 'sin') handleSin()
    else if (btn === 'cos') handleCos()
    else if (btn === 'tan') handleTan()
    else if (btn === 'log') handleLog()
    else if (btn === 'ln') handleLn()
    else if (btn === '√') handleSqrt()
    else if (btn === 'x²') handleSquare()
    else if (btn === '^') handlePower()
    else if (btn === 'π') handlePi()
    else if (btn === 'e') handleE()
    else if (btn === 'n!') handleFactorial()
    else if (btn === '1/x') handleReciprocal()
    else if (btn === '(') handleParenOpen()
    else if (btn === ')') handleParenClose()
    else if (btn === 'MC') handleMemoryClear()
    else if (btn === 'MR') handleMemoryRecall()
    else if (btn === 'M+') handleMemoryAdd()
    else if (btn === 'MS') handleMemoryStore()
    else if (btn === '2nd') setAngleMode(a => a === 'DEG' ? 'RAD' : 'DEG')
    else if (btn === 'DEG' || btn === 'RAD') setAngleMode(btn as 'DEG' | 'RAD')
  }

  // Display: show expression with blinking cursor, and result below
  const displayExpression = expression || '0'

  return (
    <div ref={containerRef} className={`flex flex-col ${floating ? '' : 'p-3'}`} tabIndex={-1}>
      {/* Header */}
      {floating && (
        <div className="flex items-center justify-between px-3 py-2 bg-slate-800/80 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-xs font-medium text-slate-300">TI-30XS MultiView</span>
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

      {/* Display - TI-30XS MultiView style with blinking cursor */}
      <div className="bg-[#c8d5b0] mx-3 mt-3 mb-2 rounded-lg p-3 border-2 border-slate-600 shadow-inner min-h-[80px] flex flex-col justify-end">
        <div className="flex items-center justify-between mb-1">
          <div className="flex gap-1">
            {isScientific && <span className="text-[10px] text-slate-600 font-mono">{angleMode}</span>}
            {memory !== 0 && <span className="text-[10px] text-slate-600 font-mono">M</span>}
          </div>
          <span className="text-[10px] text-slate-600 font-mono">
            {isScientific ? 'SCI' : 'STD'}
          </span>
        </div>
        {/* History line */}
        {history && (
          <div className="text-right text-xs text-slate-500 font-mono truncate mb-0.5 min-h-[16px]">
            {history}
          </div>
        )}
        {/* Expression line with blinking cursor */}
        <div className="text-right font-mono text-sm text-slate-700 truncate min-h-[20px] flex items-center justify-end">
          <span>{displayExpression}</span>
          {!justEvaluated && <span className="calc-cursor" />}
        </div>
        {/* Result line */}
        <div className={`text-right font-mono font-bold truncate ${
          hasError ? 'text-red-700' : 'text-slate-900'
        } ${result.length > 10 ? 'text-lg' : 'text-2xl'}`}>
          {result}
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
                className={`h-8 rounded text-xs font-medium transition-colors ${getButtonStyle('fn')}`}>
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
                className={`h-10 rounded-lg text-sm font-medium transition-colors ${getButtonStyle(type)}`}>
                {btn}
              </button>
            )
          })}
          {/* Equals button spanning full width below */}
        </div>
        {/* Equals bar */}
        <button onClick={evaluate} className="w-full mt-1 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-md shadow-emerald-500/20 transition-colors">
          =
        </button>
      </div>
    </div>
  )
}
