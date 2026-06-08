'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useAppStore, type AnnotationMode, type HighlightColor } from '@/stores/app-store'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { CalculatorTool } from '@/components/tools/calculator'
import { ScratchpadTool } from '@/components/tools/scratchpad'
import { SpreadsheetTool } from '@/components/tools/spreadsheet'
import { WordProcessorTool } from '@/components/tools/word-processor'
import { motion, AnimatePresence } from 'framer-motion'
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels'
import {
  ArrowLeft, Clock, Flag, CheckCircle2, XCircle, MinusCircle,
  Calculator, ChevronLeft, ChevronRight, Play, AlertTriangle,
  Eye, RotateCcw, PenTool, Trophy, Target, Grid3X3,
  Highlighter, Strikethrough, X, Zap, Hash, Eraser,
  Table2, Type
} from 'lucide-react'

interface Option { id: string; text: string; label: string; isCorrect: boolean; order: number }
interface Answer { id: string; questionId: string; selectedOptionId: string | null; isFlagged: boolean; isSkipped: boolean }
interface Question {
  id: string; section: string; type: string; text: string; caseContent: string | null;
  correctAnswer: string | null; explanation: string | null; points: number;
  options: Option[]; answers: Answer[]
}
interface WorkspaceState { timerSeconds: number | null; isTimerRunning: boolean; currentQuestionIndex: number; practiceCompleted: boolean }
interface WorkspaceData {
  id: string; name: string; type: string; timeLimit: number; questions: Question[];
  workspaceState: WorkspaceState | null; chapter: { name: string; subject: { name: string; color: string } }
}

type Phase = 'prestart' | 'exam' | 'review' | 'results'

const HIGHLIGHT_COLORS: { mode: AnnotationMode; color: HighlightColor; label: string; className: string; icon: string }[] = [
  { mode: 'highlight-yellow', color: 'yellow', label: 'Yellow', className: 'bg-yellow-400/40', icon: '🟡' },
  { mode: 'highlight-rose', color: 'rose', label: 'Rose', className: 'bg-rose-400/40', icon: '🔴' },
  { mode: 'highlight-sky', color: 'sky', label: 'Sky', className: 'bg-sky-400/40', icon: '🔵' },
]

export function PracticeView({ workspaceId }: { workspaceId: string }) {
  const {
    goBack, toggleTool, activeTool, scratchpadContent, setScratchpadContent,
    spreadsheetData, setSpreadsheetData, wordDocContent, setWordDocContent, currentUser,
    annotationMode, setAnnotationMode, navigatorOpen, setNavigatorOpen,
    addXP, updateStreak, addBadge, badges, setShowConfetti, showConfetti, xp,
    recordStudyDay, addRecentTag
  } = useAppStore()

  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null)
  const [loading, setLoading] = useState(true)
  const [phase, setPhase] = useState<Phase>('prestart')
  const [currentQ, setCurrentQ] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [flagged, setFlagged] = useState<Set<string>>(new Set())
  const [timer, setTimer] = useState(45 * 60)
  const [isRunning, setIsRunning] = useState(false)
  const [questionStartTime, setQuestionStartTime] = useState<number>(Date.now())
  const [questionTimes, setQuestionTimes] = useState<Record<string, number>>({})
  const [showSolution, setShowSolution] = useState<Record<string, boolean>>({})
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [alertShown15, setAlertShown15] = useState(false)
  const [alertShown5, setAlertShown5] = useState(false)

  // Fetch workspace
  useEffect(() => {
    const fetchWorkspace = async () => {
      try {
        const res = await fetch(`/api/workspace?workspaceId=${workspaceId}`)
        const data = await res.json()
        setWorkspace(data)
        if (data.workspaceState) {
          setCurrentQ(data.workspaceState.currentQuestionIndex || 0)
          setTimer(data.workspaceState.timerSeconds || data.timeLimit || 45 * 60)
          setIsRunning(data.workspaceState.isTimerRunning)
          if (data.workspaceState.practiceCompleted) setPhase('results')
          else if (data.workspaceState.isTimerRunning) setPhase('exam')

          // Hydrate tool state from API into Zustand (only if store is empty)
          const store = useAppStore.getState()
          if (!store.scratchpadContent && data.workspaceState.scratchpadContent) {
            setScratchpadContent(data.workspaceState.scratchpadContent)
          }
          if (Object.keys(store.spreadsheetData).length === 0 && data.workspaceState.spreadsheetData) {
            try {
              const parsed = JSON.parse(data.workspaceState.spreadsheetData || '{}')
              if (parsed.cells && typeof parsed.cells === 'object') {
                setSpreadsheetData(parsed.cells)
              } else if (typeof parsed === 'object' && !parsed.rows) {
                setSpreadsheetData(parsed)
              } else if (parsed.rows && parsed.cells) {
                setSpreadsheetData(parsed.cells)
              }
            } catch { /* keep default */ }
          }
          if (!store.wordDocContent && data.workspaceState.wordDocContent) {
            setWordDocContent(data.workspaceState.wordDocContent)
          }
        }
        const ansMap: Record<string, string> = {}
        const flagSet = new Set<string>()
        data.questions?.forEach((q: Question) => {
          if (q.answers?.[0]?.selectedOptionId) ansMap[q.id] = q.answers[0].selectedOptionId
          if (q.answers?.[0]?.isFlagged) flagSet.add(q.id)
        })
        setAnswers(ansMap)
        setFlagged(flagSet)
      } catch (error) { console.error('Failed to load workspace:', error) }
      finally { setLoading(false) }
    }
    fetchWorkspace()
  }, [workspaceId])

  // Timer
  useEffect(() => {
    if (isRunning && phase === 'exam') {
      timerRef.current = setInterval(() => {
        setTimer((prev) => {
          if (prev <= 1) { setIsRunning(false); return 0 }
          return prev - 1
        })
      }, 1000)
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [isRunning, phase])

  // Auto-submit on timer expiry
  useEffect(() => {
    if (timer === 0 && phase === 'exam') {
      handleSubmitForReview()
    }
  }, [timer, phase])

  // Timer alerts
  useEffect(() => {
    if (phase !== 'exam' || !isRunning) return
    if (timer === 900 && !alertShown15) { setAlertShown15(true) }
    if (timer === 300 && !alertShown5) { setAlertShown5(true) }
  }, [timer, phase, isRunning, alertShown15, alertShown5])

  // Track time per question
  useEffect(() => { setQuestionStartTime(Date.now()) }, [currentQ])

  const recordQuestionTime = useCallback(() => {
    const elapsed = Date.now() - questionStartTime
    if (workspace?.questions?.[currentQ]) {
      const qId = workspace.questions[currentQ].id
      setQuestionTimes(prev => ({ ...prev, [qId]: (prev[qId] || 0) + elapsed }))
    }
  }, [questionStartTime, currentQ, workspace])

  const saveState = useCallback(async () => {
    try {
      await fetch('/api/workspace-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId, timerSeconds: timer, isTimerRunning: isRunning,
          currentQuestionIndex: currentQ, practiceCompleted: phase === 'results',
          scratchpadContent,
          spreadsheetData: { rows: 50, cols: 12, cells: spreadsheetData },
          wordDocContent,
        }),
      })
    } catch (error) { console.error('Save state error:', error) }
  }, [workspaceId, timer, isRunning, currentQ, phase, scratchpadContent, spreadsheetData, wordDocContent])

  useEffect(() => { const interval = setInterval(saveState, 10000); return () => clearInterval(interval) }, [saveState])

  const saveAnswer = async (questionId: string, selectedOptionId: string) => {
    try {
      await fetch('/api/answer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ questionId, selectedOptionId }) })
    } catch (error) { console.error('Save answer error:', error) }
  }

  const handleSelectOption = (questionId: string, optionId: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }))
    saveAnswer(questionId, optionId)
  }

  const handleToggleFlag = async (questionId: string) => {
    const newFlagged = !flagged.has(questionId)
    setFlagged((prev) => { const s = new Set(prev); if (s.has(questionId)) s.delete(questionId); else s.add(questionId); return s })
    try {
      await fetch('/api/answer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ questionId, isFlagged: newFlagged }) })
    } catch (error) { console.error('Flag save error:', error) }
  }

  const handleStartExam = () => { setIsRunning(true); setPhase('exam'); setQuestionStartTime(Date.now()) }

  // ─── PREVENT ACCIDENTAL PAGE CLOSE DURING EXAM ───
  useEffect(() => {
    if (phase !== 'exam') return
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      // Modern browsers require returnValue to be set
      e.returnValue = 'Your exam is in progress. Are you sure you want to leave?'
      return e.returnValue
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [phase])

  // ─── KEYBOARD NAVIGATION & SHORTCUTS ──────────
  useEffect(() => {
    if (phase !== 'exam') return
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      // Don't intercept when typing in inputs
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        // But still allow Ctrl+G and Escape from inputs
        if (!((e.ctrlKey || e.metaKey) && e.key === 'g') && e.key !== 'Escape') return
      }

      const totalQ = workspace?.questions?.length || 0
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault()
        if (currentQ > 0) navigateQuestion(currentQ - 1)
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault()
        if (currentQ < totalQ - 1) navigateQuestion(currentQ + 1)
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'g') {
        // Ctrl+G opens navigator (ACCA CBE standard)
        e.preventDefault()
        setNavigatorOpen(true)
      } else if (e.key === 'Escape' && navigatorOpen) {
        setNavigatorOpen(false)
      } else if (e.key === 'F3') {
        // F3 also opens navigator
        e.preventDefault()
        setNavigatorOpen(true)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [phase, currentQ, workspace?.questions?.length, navigatorOpen])

  const handleSubmitForReview = () => {
    recordQuestionTime(); setIsRunning(false); setPhase('review')
  }

  const handleConfirmSubmit = async () => {
    setPhase('results')
    const { correct, wrong, skipped, totalPoints, earnedPoints, percentage } = calculateScore()
    const timeUsed = (workspace?.timeLimit || 2700) - timer

    // XP & engagement
    const xpEarned = correct * 10 + (percentage >= 50 ? 50 : 0) + (percentage >= 80 ? 50 : 0)
    addXP(xpEarned)
    updateStreak()
    recordStudyDay(new Date().toISOString().split('T')[0], questions.length, timeUsed, xpEarned)

    // Check badges
    if (!badges.find(b => b.type === 'FIRST_EXAM')) addBadge({ type: 'FIRST_EXAM', name: 'First Exam', earnedAt: new Date().toISOString() })
    if (percentage === 100 && !badges.find(b => b.type === 'PERFECT_SCORE')) addBadge({ type: 'PERFECT_SCORE', name: 'Perfect Score', earnedAt: new Date().toISOString() })
    if (timeUsed < (workspace?.timeLimit || 2700) / 2 && !badges.find(b => b.type === 'SPEED_DEMON')) addBadge({ type: 'SPEED_DEMON', name: 'Speed Demon', earnedAt: new Date().toISOString() })
    const hour = new Date().getHours()
    if ((hour >= 22 || hour < 5) && !badges.find(b => b.type === 'NIGHT_OWL')) addBadge({ type: 'NIGHT_OWL', name: 'Night Owl', earnedAt: new Date().toISOString() })

    // Confetti on pass
    if (percentage >= 50) setShowConfetti(true)

    try {
      await fetch('/api/exam-attempt', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId, userId: currentUser?.id, score: earnedPoints, totalPoints, percentage,
          correctCount: correct, wrongCount: wrong, skippedCount: skipped, timeTakenSeconds: timeUsed,
          answers: questions.map(q => ({
            questionId: q.id, selectedOptionId: answers[q.id] || null,
            isFlagged: flagged.has(q.id), isSkipped: !answers[q.id], timeSpentMs: questionTimes[q.id] || 0,
          })),
        }),
      })
    } catch (error) { console.error('Record attempt error:', error) }
  }

  const handleRetake = async () => {
    setPhase('prestart'); setAnswers({}); setFlagged(new Set()); setCurrentQ(0)
    setQuestionTimes({}); setShowSolution({}); setAlertShown15(false); setAlertShown5(false)
    if (workspace) setTimer(workspace.timeLimit || 2700)
    setIsRunning(false)
    try {
      const res = await fetch(`/api/workspace?workspaceId=${workspaceId}`)
      const data = await res.json(); setWorkspace(data)
    } catch (error) { console.error('Retake reload error:', error) }
  }

  // ─── ANNOTATION PERSISTENCE ─────────────────
  // Stores annotated HTML (with highlight/strikethrough spans) per question
  const annotatedHtmlRef = useRef<Map<string, string>>(new Map())

  const saveCurrentAnnotations = useCallback(() => {
    const qEl = document.querySelector('[data-question-text]')
    const caseEl = document.querySelector('[data-case-text]')
    if (workspace?.questions?.[currentQ]) {
      const qId = workspace.questions[currentQ].id
      if (qEl) annotatedHtmlRef.current.set(qId, qEl.innerHTML)
      if (caseEl) annotatedHtmlRef.current.set(qId + '-case', caseEl.innerHTML)
    }
  }, [workspace?.questions, currentQ])

  const navigateQuestion = (idx: number) => {
    // Save current question's annotations before switching
    saveCurrentAnnotations()
    recordQuestionTime()
    setCurrentQ(idx)
  }

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60); const s = seconds % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  const formatTimeLong = (seconds: number) => {
    const m = Math.floor(seconds / 60); const s = seconds % 60
    if (m > 0) return `${m}m ${s}s`; return `${s}s`
  }

  if (loading || !workspace) {
    return <div className="min-h-screen bg-[#0a0f1a] flex items-center justify-center"><div className="animate-pulse text-slate-500">Loading exam...</div></div>
  }

  const questions = workspace.questions || []
  const sectionA = questions.filter(q => q.section === 'A')
  const sectionB = questions.filter(q => q.section === 'B' || q.section === 'C')
  const currentQuestion = questions[currentQ]
  const isSectionB = currentQuestion?.section === 'B' || currentQuestion?.section === 'C'

  const calculateScore = () => {
    let correct = 0, wrong = 0, skipped = 0, totalPoints = 0, earnedPoints = 0
    questions.forEach(q => {
      totalPoints += q.points
      const selected = answers[q.id]
      if (!selected) { skipped++; return }

      const qType = q.type.toUpperCase()
      const correctAnswer = q.correctAnswer

      // ─── MCQ: match by option ID or label ───
      if (qType === 'MCQ') {
        const correctOpt = q.options.find(o => o.isCorrect)
        if ((correctOpt && selected === correctOpt.id) || selected === correctAnswer) {
          correct++; earnedPoints += q.points
        } else wrong++
      }
      // ─── MULTI_RESPONSE: selected is comma-separated labels like "A,C" ───
      else if (qType === 'MULTI_RESPONSE') {
        if (!correctAnswer) { wrong++; return }
        const correctLabels = correctAnswer.split(',').map(s => s.trim().toUpperCase()).sort().join(',')
        const selectedLabels = selected.split(',').map(s => s.trim().toUpperCase()).sort().join(',')
        if (correctLabels === selectedLabels) { correct++; earnedPoints += q.points }
        else wrong++
      }
      // ─── NUMBER_ENTRY: compare numeric values ───
      else if (qType === 'NUMBER_ENTRY') {
        if (!correctAnswer) { wrong++; return }
        const expected = parseFloat(correctAnswer)
        const given = parseFloat(selected)
        if (!isNaN(expected) && !isNaN(given) && Math.abs(expected - given) < 0.05) {
          correct++; earnedPoints += q.points
        } else wrong++
      }
      // ─── FILL_BLANK / DROPDOWN: exact match (case-insensitive) ───
      else if (qType === 'FILL_BLANK' || qType === 'DROPDOWN') {
        if (!correctAnswer) { wrong++; return }
        if (selected.trim().toLowerCase() === correctAnswer.trim().toLowerCase()) {
          correct++; earnedPoints += q.points
        } else wrong++
      }
      // ─── OPEN_ENDED: always count as "attempted", give partial credit if answered ───
      else if (qType === 'OPEN_ENDED') {
        if (selected.trim().length > 10) { correct++; earnedPoints += q.points }
        else wrong++
      }
      else wrong++
    })
    return { correct, wrong, skipped, totalPoints, earnedPoints, percentage: totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0 }
  }

  const getQuestionStatus = (qId: string): 'answered' | 'flagged' | 'unanswered' | 'current' => {
    if (currentQuestion?.id === qId) return 'current'
    if (flagged.has(qId)) return 'flagged'
    if (answers[qId]) return 'answered'
    return 'unanswered'
  }

  const statusColors: Record<string, string> = {
    current: 'bg-emerald-600 text-white ring-2 ring-emerald-400 ring-offset-1 ring-offset-[#0a0f1a]',
    answered: 'bg-emerald-500/20 text-emerald-400',
    flagged: 'bg-amber-500/20 text-amber-400',
    unanswered: 'bg-slate-800 text-slate-500',
  }

  // ─── PRE-START ────────────────────────────────
  if (phase === 'prestart') {
    return (
      <div className="min-h-screen bg-[#0a0f1a] flex items-center justify-center p-4">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="max-w-lg w-full">
          <div className="bg-slate-900/50 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="h-1.5 bg-gradient-to-r from-emerald-500 to-emerald-600" />
            <div className="p-6">
              <div className="text-center mb-5">
                <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mx-auto mb-3">
                  <Play className="w-8 h-8 text-emerald-400" />
                </div>
                <h2 className="text-2xl font-bold text-white">{workspace.name}</h2>
                <p className="text-slate-500 text-sm">{workspace.chapter?.subject?.name} — {workspace.chapter?.name}</p>
              </div>

              <div className="bg-slate-800/50 rounded-xl p-4 space-y-3 mb-5">
                {[
                  ['Total Questions', questions.length],
                  ['Section A (Standalone)', `${sectionA.length} questions`],
                  ...(sectionB.length > 0 ? [['Section B/C (Case Study)', `${sectionB.length} questions`]] : []),
                  ['Time Limit', formatTime(workspace.timeLimit || 2700)],
                  ['Total Marks', questions.reduce((a, q) => a + q.points, 0)],
                ].map(([label, value]) => (
                  <div key={label as string} className="flex justify-between text-sm">
                    <span className="text-slate-400">{label}</span>
                    <span className="font-medium text-white">{value}</span>
                  </div>
                ))}
              </div>

              <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-3 flex items-start gap-2 mb-5">
                <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-amber-200/80">
                  <strong>Exam simulation:</strong> Once started, a countdown timer will run. Flag questions for review. You can review all answers before final submission.
                </div>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" onClick={goBack} className="flex-1 border-slate-700 text-slate-300 hover:bg-slate-800">Go Back</Button>
                <Button onClick={handleStartExam} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/20">
                  <Play className="w-4 h-4 mr-2" /> Start Exam
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    )
  }

  // ─── REVIEW BEFORE SUBMIT ─────────────────────
  if (phase === 'review') {
    const { correct, wrong, skipped } = calculateScore()
    const unanswered = questions.filter(q => !answers[q.id])
    const flaggedQs = questions.filter(q => flagged.has(q.id))

    return (
      <div className="min-h-screen bg-[#0a0f1a]">
        {/* Top Bar */}
        <div className="bg-slate-900/80 border-b border-slate-800 sticky top-0 z-30 backdrop-blur-xl">
          <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
            <Button variant="ghost" size="sm" onClick={() => { setPhase('exam'); setIsRunning(true) }} className="text-slate-400 hover:text-white">
              <ArrowLeft className="w-4 h-4 mr-1" /> Back to Exam
            </Button>
            <h2 className="text-lg font-semibold text-white flex items-center gap-2"><Eye className="w-5 h-5 text-blue-400" /> Review Answers</h2>
            <Button onClick={handleConfirmSubmit} className="bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/20">
              <CheckCircle2 className="w-4 h-4 mr-2" /> Submit Exam
            </Button>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-4 py-6">
          {/* Answer Strip */}
          <div className="mb-6">
            <div className="flex flex-wrap gap-2">
              {questions.map((q, idx) => {
                const selected = answers[q.id]
                const isFlagged = flagged.has(q.id)
                return (
                  <button key={q.id} onClick={() => { navigateQuestion(idx); setPhase('exam'); setIsRunning(true) }}
                    className={`w-10 h-10 rounded-lg text-sm font-medium transition-all relative ${statusColors[getQuestionStatus(q.id)]}`}>
                    {idx + 1}
                    {isFlagged && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-amber-400 rounded-full border border-slate-900" />}
                    {!selected && !isFlagged && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-slate-600 rounded-full border border-slate-900" />}
                  </button>
                )
              })}
            </div>
            <div className="flex gap-4 mt-3 text-xs text-slate-500">
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-500/20" /> Answered ({correct})</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-500/20" /> Flagged ({flaggedQs.length})</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-slate-800" /> Unanswered ({unanswered.length})</span>
            </div>
          </div>

          {/* Warnings */}
          {(unanswered.length > 0 || flaggedQs.length > 0) && (
            <div className="space-y-3 mb-6">
              {unanswered.length > 0 && (
                <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-amber-200 font-medium">{unanswered.length} unanswered question{unanswered.length > 1 ? 's' : ''}</p>
                    <p className="text-amber-200/60 text-sm mt-0.5">Questions: {unanswered.map((q) => `${questions.indexOf(q) + 1}`).join(', ')}</p>
                  </div>
                </div>
              )}
              {flaggedQs.length > 0 && (
                <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-4 flex items-start gap-3">
                  <Flag className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-blue-200 font-medium">{flaggedQs.length} flagged question{flaggedQs.length > 1 ? 's' : ''}</p>
                    <p className="text-blue-200/60 text-sm mt-0.5">Questions: {flaggedQs.map(q => `${questions.indexOf(q) + 1}`).join(', ')}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Summary Stats */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-4 text-center">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 mx-auto mb-1" />
              <p className="text-2xl font-bold text-emerald-400">{correct}</p>
              <p className="text-xs text-slate-500">Correct</p>
            </div>
            <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-4 text-center">
              <XCircle className="w-5 h-5 text-red-400 mx-auto mb-1" />
              <p className="text-2xl font-bold text-red-400">{wrong}</p>
              <p className="text-xs text-slate-500">Wrong</p>
            </div>
            <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 text-center">
              <MinusCircle className="w-5 h-5 text-slate-400 mx-auto mb-1" />
              <p className="text-2xl font-bold text-slate-300">{skipped}</p>
              <p className="text-xs text-slate-500">Skipped</p>
            </div>
          </div>

          {/* Question List */}
          <div className="space-y-2">
            {questions.map((q, idx) => {
              const selected = answers[q.id]
              const correctOpt = q.options.find(o => o.isCorrect)
              const isCorrect = selected && correctOpt && selected === correctOpt.id
              const isUnanswered = !selected
              return (
                <button key={q.id} onClick={() => { navigateQuestion(idx); setPhase('exam'); setIsRunning(true) }}
                  className="w-full text-left p-3 rounded-xl bg-slate-900/50 hover:bg-slate-800/50 border border-slate-800 transition-all flex items-center gap-3">
                  <span className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm font-medium flex-shrink-0 ${
                    isUnanswered ? 'bg-slate-700 text-slate-400' : isCorrect ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                  }`}>{idx + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-200 truncate">{q.text}</p>
                    <div className="flex gap-2 mt-1">
                      <Badge variant="secondary" className="bg-slate-700/50 text-slate-400 border-0 text-[10px]">Section {q.section}</Badge>
                      {isUnanswered && <Badge variant="secondary" className="bg-amber-500/10 text-amber-400 border-0 text-[10px]">Unanswered</Badge>}
                      {flagged.has(q.id) && <Badge variant="secondary" className="bg-blue-500/10 text-blue-400 border-0 text-[10px]">Flagged</Badge>}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-600 flex-shrink-0" />
                </button>
              )
            })}
          </div>

          <div className="flex gap-3 mt-6">
            <Button variant="outline" onClick={() => { setPhase('exam'); setIsRunning(true) }} className="flex-1 border-slate-700 text-slate-300 hover:bg-slate-800">
              <ArrowLeft className="w-4 h-4 mr-2" /> Back to Exam
            </Button>
            <Button onClick={handleConfirmSubmit} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/20">
              <CheckCircle2 className="w-4 h-4 mr-2" /> Confirm & Submit
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // ─── RESULTS ──────────────────────────────────
  if (phase === 'results') {
    const { correct, wrong, skipped, totalPoints, earnedPoints, percentage } = calculateScore()
    const timeUsed = (workspace?.timeLimit || 2700) - timer

    return (
      <div className="min-h-screen bg-[#0a0f1a]">
        {/* Confetti */}
        <AnimatePresence>
          {showConfetti && (
            <div className="fixed inset-0 pointer-events-none z-[100]">
              {Array.from({ length: 50 }).map((_, i) => (
                <div key={i} className="confetti-piece" style={{
                  left: `${Math.random() * 100}%`,
                  animationDelay: `${Math.random() * 2}s`,
                  animationDuration: `${2 + Math.random() * 2}s`,
                  backgroundColor: ['#10b981', '#f59e0b', '#3b82f6', '#ef4444', '#8b5cf6', '#ec4899'][Math.floor(Math.random() * 6)],
                  borderRadius: Math.random() > 0.5 ? '50%' : '2px',
                  width: `${6 + Math.random() * 8}px`,
                  height: `${6 + Math.random() * 8}px`,
                }} />
              ))}
              <button onClick={() => setShowConfetti(false)} className="fixed top-4 right-4 z-[101] pointer-events-auto text-white/50 hover:text-white text-sm">
                <X className="w-5 h-5" />
              </button>
            </div>
          )}
        </AnimatePresence>

        {/* Top Bar */}
        <div className="bg-slate-900/80 border-b border-slate-800 sticky top-0 z-30 backdrop-blur-xl">
          <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
            <Button variant="ghost" size="sm" onClick={goBack} className="text-slate-400 hover:text-white">
              <ArrowLeft className="w-4 h-4 mr-1" /> Exit
            </Button>
            <h2 className="text-lg font-semibold text-white">Results</h2>
            <Button onClick={handleRetake} className="bg-emerald-600 hover:bg-emerald-500 text-white">
              <RotateCcw className="w-4 h-4 mr-2" /> Retake
            </Button>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-4 py-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            {/* Score Card */}
            <div className="bg-slate-900/50 border border-slate-800 rounded-2xl mb-6 overflow-hidden">
              <div className="h-1.5" style={{ background: percentage >= 50 ? 'linear-gradient(90deg, #10b981, #059669)' : 'linear-gradient(90deg, #ef4444, #dc2626)' }} />
              <div className="p-6">
                <div className="flex flex-col sm:flex-row items-center gap-6">
                  <div className={`score-circle w-32 h-32 rounded-full flex items-center justify-center ${
                    percentage >= 50 ? 'bg-gradient-to-br from-emerald-500/20 to-emerald-500/5' : 'bg-gradient-to-br from-red-500/20 to-red-500/5'
                  }`}>
                    <div className="text-center">
                      <div className={`text-4xl font-bold ${percentage >= 50 ? 'text-emerald-400' : 'text-red-400'}`}>{percentage}%</div>
                      <div className="text-xs text-slate-500">{earnedPoints}/{totalPoints} marks</div>
                    </div>
                  </div>

                  <div className="flex-1 grid grid-cols-4 gap-3 w-full">
                    {[
                      { icon: CheckCircle2, value: correct, label: 'Correct', color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
                      { icon: XCircle, value: wrong, label: 'Wrong', color: 'text-red-400', bg: 'bg-red-500/10' },
                      { icon: MinusCircle, value: skipped, label: 'Skipped', color: 'text-slate-400', bg: 'bg-slate-800' },
                      { icon: Clock, value: formatTimeLong(timeUsed), label: 'Time', color: 'text-blue-400', bg: 'bg-blue-500/10' },
                    ].map(s => (
                      <div key={s.label} className={`text-center p-3 ${s.bg} rounded-xl`}>
                        <s.icon className={`w-5 h-5 ${s.color} mx-auto mb-1`} />
                        <div className={`text-xl font-bold ${s.color}`}>{s.value}</div>
                        <div className="text-xs text-slate-500">{s.label}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {percentage >= 50 ? (
                  <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-4 text-center mt-5">
                    <Trophy className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                    <p className="text-emerald-200 font-medium">Well done!</p>
                    <p className="text-sm text-emerald-200/60">You scored above the pass mark. Keep it up!</p>
                    <p className="text-xs text-emerald-200/40 mt-1">+{correct * 10 + (percentage >= 50 ? 50 : 0) + (percentage >= 80 ? 50 : 0)} XP earned</p>
                  </div>
                ) : (
                  <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 text-center mt-5">
                    <Target className="w-8 h-8 text-amber-400 mx-auto mb-2" />
                    <p className="text-amber-200 font-medium">Keep practicing</p>
                    <p className="text-sm text-amber-200/60">Review the explanations below and try again.</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>

          {/* Answer Strip */}
          <div className="mb-6">
            <h3 className="text-sm font-medium text-slate-400 mb-2">Answer Summary</h3>
            <div className="flex flex-wrap gap-1.5">
              {questions.map((q, idx) => {
                const selected = answers[q.id]
                const correctOpt = q.options.find(o => o.isCorrect)
                const isCorrect = selected && correctOpt && selected === correctOpt.id
                const isSkipped = !selected
                return (
                  <button key={q.id} onClick={() => { setCurrentQ(idx); document.getElementById(`q-${idx}`)?.scrollIntoView({ behavior: 'smooth' }) }}
                    className={`answer-strip-circle w-9 h-9 rounded-lg text-xs font-medium flex items-center justify-center ${
                      isSkipped ? 'bg-slate-800 text-slate-500' : isCorrect ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                    }`}>{idx + 1}</button>
                )
              })}
            </div>
          </div>

          {/* Question Review */}
          <div className="space-y-3">
            <h3 className="font-semibold text-white text-lg">Question Review</h3>
            {questions.map((q, idx) => {
              const selected = answers[q.id]
              const correctOpt = q.options.find(o => o.isCorrect)
              const isCorrect = selected && correctOpt && selected === correctOpt.id
              const isSkipped = !selected
              const solutionOpen = showSolution[q.id]

              return (
                <motion.div key={q.id} id={`q-${idx}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.02 }}>
                  <div className={`bg-slate-900/50 border-l-4 ${
                    isSkipped ? 'border-l-slate-600' : isCorrect ? 'border-l-emerald-500' : 'border-l-red-500'
                  } border border-slate-800 rounded-xl overflow-hidden`}>
                    <div className="p-4">
                      <div className="flex items-start gap-3">
                        <div className={`mt-0.5 flex-shrink-0 ${isSkipped ? 'text-slate-500' : isCorrect ? 'text-emerald-400' : 'text-red-400'}`}>
                          {isSkipped ? <MinusCircle className="w-5 h-5" /> : isCorrect ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs text-slate-500 font-medium">Q{idx + 1}</span>
                            <Badge variant="secondary" className="bg-slate-800 text-slate-400 border-0 text-[10px]">Section {q.section}</Badge>
                            <Badge variant="secondary" className="bg-slate-800 text-slate-400 border-0 text-[10px]">{q.points} mark{q.points > 1 ? 's' : ''}</Badge>
                          </div>
                          <p className="font-medium text-sm text-slate-200">{q.text}</p>

                          {/* Options review */}
                          <div className="mt-2 space-y-1">
                            {q.options.map(opt => {
                              const isSelected = selected === opt.id
                              const isCorrectOption = opt.isCorrect
                              return (
                                <div key={opt.id} className={`text-xs px-3 py-1.5 rounded-lg ${
                                  isCorrectOption ? 'bg-emerald-500/10 text-emerald-300' :
                                  isSelected ? 'bg-red-500/10 text-red-300' :
                                  'text-slate-500'
                                }`}>
                                  <span className="font-medium">{opt.label}.</span> {opt.text}
                                  {isCorrectOption && ' ✓'}
                                  {isSelected && !isCorrectOption && ' ✗ Your answer'}
                                </div>
                              )
                            })}
                          </div>

                          {/* Solution toggle */}
                          {q.explanation && (
                            <div className="mt-2">
                              <button onClick={() => setShowSolution(prev => ({ ...prev, [q.id]: !prev[q.id] }))}
                                className="text-xs text-blue-400 hover:text-blue-300 transition-colors">
                                {solutionOpen ? 'Hide' : 'Show'} Solution
                              </button>
                              {solutionOpen && (
                                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                                  className="mt-2 text-xs text-slate-400 bg-slate-800/50 p-3 rounded-lg">
                                  {q.explanation}
                                </motion.div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>

          <div className="mt-8 flex gap-3">
            <Button variant="outline" onClick={goBack} className="flex-1 border-slate-700 text-slate-300 hover:bg-slate-800">Back to Subject</Button>
            <Button onClick={handleRetake} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/20">
              <RotateCcw className="w-4 h-4 mr-2" /> Retake This Exam
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // ─── EXAM IN PROGRESS (ACCA CBE Three-Zone Layout) ───
  return (
    <div className="h-screen bg-[#0a0f1a] flex flex-col overflow-hidden">
      {/* ═══ TOP BAR (Zone 1) ═══ */}
      <div className="bg-slate-900 border-b border-slate-800 flex-shrink-0 z-30">
        <div className="px-3 py-2 flex items-center justify-between gap-2">
          {/* Left: Title */}
          <div className="flex items-center gap-2 min-w-0">
            <Button variant="ghost" size="sm" onClick={goBack} className="text-slate-500 hover:text-white h-8 w-8 p-0 flex-shrink-0">
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold text-white truncate">{workspace.name}</h1>
              <p className="text-[10px] text-slate-500 truncate">{workspace.chapter?.subject?.name}</p>
            </div>
          </div>

          {/* Center: Timer */}
          <div className={`flex items-center gap-2 px-4 py-1.5 rounded-xl ${
            timer <= 300 ? 'timer-warning-5 border border-red-500/30' :
            timer <= 900 ? 'timer-warning-15 border border-amber-500/30' :
            'bg-slate-800 border border-slate-700'
          }`}>
            <Clock className={`w-4 h-4 ${timer <= 300 ? 'text-red-400' : timer <= 900 ? 'text-amber-400' : 'text-slate-400'}`} />
            <span className={`font-mono text-lg font-bold tabular-nums ${
              timer <= 300 ? 'text-red-400' : timer <= 900 ? 'text-amber-400' : 'text-white'
            }`}>{formatTime(timer)}</span>
            {timer <= 900 && timer > 300 && <span className="text-[10px] text-amber-400 font-medium">15 min</span>}
            {timer <= 300 && <span className="text-[10px] text-red-400 font-medium">FINAL</span>}
          </div>

          {/* Right: Tools */}
          <div className="flex items-center gap-1">
            <Button variant={activeTool === 'calculator' ? 'default' : 'ghost'} size="sm"
              onClick={() => toggleTool('calculator')}
              className={activeTool === 'calculator' ? 'bg-emerald-600 text-white h-8' : 'text-slate-400 hover:text-white h-8'}>
              <Calculator className="w-4 h-4" />
            </Button>
            <Button variant={activeTool === 'scratchpad' ? 'default' : 'ghost'} size="sm"
              onClick={() => toggleTool('scratchpad')}
              className={activeTool === 'scratchpad' ? 'bg-emerald-600 text-white h-8' : 'text-slate-400 hover:text-white h-8'}>
              <PenTool className="w-4 h-4" />
            </Button>
            <Button variant={activeTool === 'spreadsheet' ? 'default' : 'ghost'} size="sm"
              onClick={() => toggleTool('spreadsheet')}
              className={activeTool === 'spreadsheet' ? 'bg-emerald-600 text-white h-8' : 'text-slate-400 hover:text-white h-8'}
              title="Spreadsheet">
              <Table2 className="w-4 h-4" />
            </Button>
            <Button variant={activeTool === 'wordprocessor' ? 'default' : 'ghost'} size="sm"
              onClick={() => toggleTool('wordprocessor')}
              className={activeTool === 'wordprocessor' ? 'bg-emerald-600 text-white h-8' : 'text-slate-400 hover:text-white h-8'}
              title="Word Processor">
              <Type className="w-4 h-4" />
            </Button>
            <Separator orientation="vertical" className="h-6 mx-1 bg-slate-700" />
            <Button variant="ghost" size="sm" onClick={() => setNavigatorOpen(true)} className="text-slate-400 hover:text-white h-8">
              <Grid3X3 className="w-4 h-4" />
            </Button>
            <Button size="sm" onClick={handleSubmitForReview} className="bg-blue-600 hover:bg-blue-500 text-white h-8">
              <Eye className="w-3.5 h-3.5 mr-1" /> Review
            </Button>
          </div>
        </div>

        {/* Annotation Mode Bar */}
        {annotationMode !== 'none' && (
          <div className="annotation-mode-bar flex items-center gap-1 px-3 py-1.5 border-t border-slate-800 bg-slate-800/50">
            <span className="text-[10px] text-slate-500 mr-1">MODE:</span>
            {HIGHLIGHT_COLORS.map(hc => (
              <button key={hc.mode} onClick={() => setAnnotationMode(annotationMode === hc.mode ? 'none' : hc.mode)}
                className={`px-2 py-0.5 rounded text-[10px] font-medium transition-all ${
                  annotationMode === hc.mode ? `${hc.className} ring-1 ring-white/30` : 'text-slate-500 hover:text-slate-300'
                }`}>
                {hc.icon} {hc.label}
              </button>
            ))}
            <button onClick={() => setAnnotationMode(annotationMode === 'strikethrough' ? 'none' : 'strikethrough')}
              className={`px-2 py-0.5 rounded text-[10px] font-medium transition-all ${
                annotationMode === 'strikethrough' ? 'bg-red-500/20 text-red-400 ring-1 ring-red-400/30' : 'text-slate-500 hover:text-slate-300'
              }`}>
              <Strikethrough className="w-3 h-3 inline mr-0.5" /> Strike
            </button>
            <button onClick={() => setAnnotationMode('eraser')} className={`px-2 py-0.5 rounded text-[10px] font-medium transition-all ${
              annotationMode === 'eraser' ? 'bg-purple-500/20 text-purple-400 ring-1 ring-purple-400/30' : 'text-slate-500 hover:text-slate-300'
            }`}>
              <Eraser className="w-3 h-3 inline mr-0.5" /> Eraser
            </button>
            <button onClick={() => setAnnotationMode('none')} className="ml-auto text-slate-500 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* ═══ MAIN CONTENT (Zone 2) ═══ */}
      <div className="flex-1 overflow-hidden flex">
        {isSectionB && currentQuestion?.caseContent ? (
          /* Split-Screen for Case Study */
          <PanelGroup direction="horizontal" className="flex-1">
            <Panel defaultSize={45} minSize={25}>
              <div className="h-full overflow-y-auto bg-slate-900/30 p-4 sm:p-6">
                <Badge className="bg-blue-500/10 text-blue-400 border-blue-500/20 mb-3">Case Study — Section {currentQuestion.section}</Badge>
                <div className="text-slate-300 text-sm leading-relaxed"
                  data-case-text
                  onMouseUp={() => {
                    if (annotationMode.startsWith('highlight-') || annotationMode === 'strikethrough') {
                      const selection = window.getSelection()
                      if (!selection || selection.isCollapsed) return
                      const range = selection.getRangeAt(0)
                      const span = document.createElement('span')
                      if (annotationMode.startsWith('highlight-')) {
                        span.className = `highlight-${annotationMode.replace('highlight-', '')}`
                      } else if (annotationMode === 'strikethrough') {
                        span.className = 'strikethrough-text'
                      }
                      try { range.surroundContents(span); saveCurrentAnnotations() } catch { /* cross-element */ }
                      selection.removeAllRanges()
                    }
                  }}
                  onClick={(e) => {
                    if (annotationMode !== 'eraser') return
                    const target = e.target as HTMLElement
                    const hs = target.closest('span.highlight-yellow, span.highlight-rose, span.highlight-sky, span.strikethrough-text') as HTMLElement | null
                    if (hs) {
                      hs.parentNode?.replaceChild(document.createTextNode(hs.textContent || ''), hs)
                      saveCurrentAnnotations()
                    }
                  }}
                  dangerouslySetInnerHTML={{ __html: annotatedHtmlRef.current.get(currentQuestion.id + '-case') || currentQuestion.caseContent }} />
              </div>
            </Panel>
            <PanelResizeHandle />
            <Panel defaultSize={55} minSize={30}>
              <div className="h-full overflow-y-auto p-4 sm:p-6">
                <QuestionDisplay question={currentQuestion} questionIndex={currentQ} totalQuestions={questions.length}
                  answers={answers} onSelectOption={handleSelectOption} annotationMode={annotationMode}
                  annotatedHtmlMap={annotatedHtmlRef.current} onAnnotationChange={saveCurrentAnnotations} />
              </div>
            </Panel>
          </PanelGroup>
        ) : (
          /* Single Panel for Section A */
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-3xl mx-auto p-4 sm:p-6">
              <QuestionDisplay question={currentQuestion} questionIndex={currentQ} totalQuestions={questions.length}
                answers={answers} onSelectOption={handleSelectOption} annotationMode={annotationMode}
                annotatedHtmlMap={annotatedHtmlRef.current} onAnnotationChange={saveCurrentAnnotations} />
            </div>
          </div>
        )}

        {/* Question Navigator Sidebar */}
        <div className="hidden md:flex w-14 border-l border-slate-800 bg-slate-900/50 flex-col items-center py-3 gap-1 overflow-y-auto">
          {questions.map((q, idx) => (
            <button key={q.id} onClick={() => navigateQuestion(idx)}
              className={`w-9 h-9 rounded-lg text-xs font-medium transition-all relative ${statusColors[getQuestionStatus(q.id)]}`}>
              {idx + 1}
              {flagged.has(q.id) && <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-amber-400 rounded-full" />}
            </button>
          ))}
        </div>
      </div>

      {/* ═══ BOTTOM BAR (Zone 3) ═══ */}
      <div className="bg-slate-900 border-t border-slate-800 p-2 flex items-center justify-between flex-shrink-0 z-30">
        <Button variant="outline" size="sm" onClick={() => navigateQuestion(Math.max(0, currentQ - 1))}
          disabled={currentQ === 0} className="border-slate-700 text-slate-300 hover:bg-slate-800 h-9">
          <ChevronLeft className="w-4 h-4 mr-1" /> Previous
        </Button>

        <div className="flex items-center gap-3">
          {/* Annotation buttons */}
          <div className="hidden sm:flex items-center gap-0.5">
            {HIGHLIGHT_COLORS.map(hc => (
              <button key={hc.mode} onClick={() => setAnnotationMode(annotationMode === hc.mode ? 'none' : hc.mode)}
                className={`w-7 h-7 rounded flex items-center justify-center text-[10px] transition-all ${
                  annotationMode === hc.mode ? `${hc.className} ring-1 ring-white/30` : 'text-slate-500 hover:text-slate-300'
                }`} title={`Highlight ${hc.label}`}>
                <Highlighter className="w-3.5 h-3.5" />
              </button>
            ))}
            <button onClick={() => setAnnotationMode(annotationMode === 'strikethrough' ? 'none' : 'strikethrough')}
              className={`w-7 h-7 rounded flex items-center justify-center text-[10px] transition-all ${
                annotationMode === 'strikethrough' ? 'bg-red-500/20 text-red-400 ring-1 ring-red-400/30' : 'text-slate-500 hover:text-slate-300'
              }`} title="Strikethrough">
              <Strikethrough className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => setAnnotationMode(annotationMode === 'eraser' ? 'none' : 'eraser')}
              className={`w-7 h-7 rounded flex items-center justify-center text-[10px] transition-all ${
                annotationMode === 'eraser' ? 'bg-purple-500/20 text-purple-400 ring-1 ring-purple-400/30' : 'text-slate-500 hover:text-slate-300'
              }`} title="Eraser (remove individual highlights)">
              <Eraser className="w-3.5 h-3.5" />
            </button>
          </div>

          <Separator orientation="vertical" className="h-5 bg-slate-700 hidden sm:block" />

          <Button variant={flagged.has(currentQuestion?.id) ? 'default' : 'outline'} size="sm"
            onClick={() => currentQuestion && handleToggleFlag(currentQuestion.id)}
            className={flagged.has(currentQuestion?.id) ? 'bg-amber-500 hover:bg-amber-400 text-white h-9' : 'border-slate-700 text-slate-300 hover:bg-slate-800 h-9'}>
            <Flag className="w-3.5 h-3.5 mr-1" />{flagged.has(currentQuestion?.id) ? 'Flagged' : 'Flag'}
          </Button>
          <span className="text-sm text-slate-500 min-w-[60px] text-center tabular-nums">{currentQ + 1} / {questions.length}</span>
        </div>

        <Button variant="outline" size="sm" onClick={() => navigateQuestion(Math.min(questions.length - 1, currentQ + 1))}
          disabled={currentQ === questions.length - 1} className="border-slate-700 text-slate-300 hover:bg-slate-800 h-9">
          Next <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>

      {/* ═══ NAVIGATOR OVERLAY ═══ */}
      <AnimatePresence>
        {navigatorOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 navigator-overlay z-40" onClick={() => setNavigatorOpen(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: -20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: -20 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-6 w-[90vw] max-w-md">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                  <Grid3X3 className="w-5 h-5 text-emerald-400" /> Question Navigator
                </h3>
                <button onClick={() => setNavigatorOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
              </div>

              {sectionA.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">Section A — Standalone</p>
                  <div className="flex flex-wrap gap-2">
                    {sectionA.map(q => {
                      const gi = questions.indexOf(q)
                      return (
                        <button key={q.id} onClick={() => { navigateQuestion(gi); setNavigatorOpen(false) }}
                          className={`w-11 h-11 rounded-lg text-sm font-medium transition-all relative ${statusColors[getQuestionStatus(q.id)]}`}>
                          {gi + 1}
                          {flagged.has(q.id) && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-amber-400 rounded-full border border-slate-900" />}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {sectionB.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs font-medium text-slate-400 mb-2 uppercase tracking-wider">Section B/C — Case Study</p>
                  <div className="flex flex-wrap gap-2">
                    {sectionB.map(q => {
                      const gi = questions.indexOf(q)
                      return (
                        <button key={q.id} onClick={() => { navigateQuestion(gi); setNavigatorOpen(false) }}
                          className={`w-11 h-11 rounded-lg text-sm font-medium transition-all relative ${statusColors[getQuestionStatus(q.id)]}`}>
                          {gi + 1}
                          {flagged.has(q.id) && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-amber-400 rounded-full border border-slate-900" />}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-3 border-t border-slate-800 text-xs">
                {Object.entries({ current: 'Current', answered: 'Answered', flagged: 'Flagged', unanswered: 'Unanswered' }).map(([key, label]) => (
                  <div key={key} className="flex items-center gap-1.5">
                    <span className={`w-4 h-4 rounded ${statusColors[key].split(' ')[0]}`} />
                    <span className="text-slate-500">{label}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ═══ FLOATING TOOL PANELS ═══ */}
      <AnimatePresence>
        {activeTool === 'calculator' && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-16 right-4 z-50 w-72 floating-panel bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden"
          >
            <CalculatorTool floating onClose={() => toggleTool('calculator')} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeTool === 'scratchpad' && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-16 right-4 z-50 w-80 sm:w-96 h-72 floating-panel bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="flex items-center justify-between px-3 py-2 bg-slate-800/80 border-b border-slate-700">
              <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <PenTool className="w-3.5 h-3.5 text-emerald-400" /> Scratchpad
              </span>
              <button onClick={() => toggleTool('scratchpad')} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <ScratchpadTool content={scratchpadContent} onChange={setScratchpadContent} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Spreadsheet Panel */}
      <AnimatePresence>
        {activeTool === 'spreadsheet' && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed top-14 right-4 bottom-16 z-50 w-[520px] floating-panel bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="flex items-center justify-between px-3 py-2 bg-slate-800/80 border-b border-slate-700">
              <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <Table2 className="w-3.5 h-3.5 text-emerald-400" /> Spreadsheet
              </span>
              <button onClick={() => toggleTool('spreadsheet')} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <SpreadsheetTool data={spreadsheetData} onChange={setSpreadsheetData} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Word Processor Panel */}
      <AnimatePresence>
        {activeTool === 'wordprocessor' && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed top-14 right-4 bottom-16 z-50 w-[520px] floating-panel bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="flex items-center justify-between px-3 py-2 bg-slate-800/80 border-b border-slate-700">
              <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <Type className="w-3.5 h-3.5 text-emerald-400" /> Word Processor
              </span>
              <button onClick={() => toggleTool('wordprocessor')} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <WordProcessorTool content={wordDocContent} onChange={setWordDocContent} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ─── Question Display Component ─────────────────
function QuestionDisplay({
  question, questionIndex, totalQuestions, answers, onSelectOption, annotationMode,
  annotatedHtmlMap, onAnnotationChange
}: {
  question: Question | undefined
  questionIndex: number
  totalQuestions: number
  answers: Record<string, string>
  onSelectOption: (questionId: string, optionId: string) => void
  annotationMode: AnnotationMode
  annotatedHtmlMap: Map<string, string>
  onAnnotationChange: () => void
}) {
  if (!question) return null

  const handleTextMouseUp = () => {
    if (annotationMode === 'none') return

    // HIGHLIGHT/STRIKETHROUGH MODE — needs selection range
    if (annotationMode.startsWith('highlight-') || annotationMode === 'strikethrough') {
      const selection = window.getSelection()
      if (!selection || selection.isCollapsed) return
      const range = selection.getRangeAt(0)
      const span = document.createElement('span')
      if (annotationMode.startsWith('highlight-')) {
        const color = annotationMode.replace('highlight-', '')
        span.className = `highlight-${color}`
      } else if (annotationMode === 'strikethrough') {
        span.className = 'strikethrough-text'
      }
      try {
        range.surroundContents(span)
        // Persist the annotated HTML after each highlight/strikethrough
        onAnnotationChange()
      } catch {
        // Cross-element selection - just clear
      }
    selection.removeAllRanges()
  }

  // ERASER MODE — use onClick to get the exact element clicked, not selection
  const handleTextClick = (e: React.MouseEvent) => {
    if (annotationMode !== 'eraser') return
    const target = e.target as HTMLElement
    // Walk up from clicked element to find a highlight/strikethrough span
    const highlightSpan = target.closest('span.highlight-yellow, span.highlight-rose, span.highlight-sky, span.strikethrough-text') as HTMLElement | null
    if (highlightSpan) {
      // Unwrap only THIS specific highlight span
      const textNode = document.createTextNode(highlightSpan.textContent || '')
      highlightSpan.parentNode?.replaceChild(textNode, highlightSpan)
      // Persist the change after erasing
      onAnnotationChange()
    }
  }

  return (
    <div>
      <div className="mb-5">
        <div className="flex items-center gap-2 mb-2">
          <Badge variant="secondary" className="bg-slate-800 text-slate-400 border-0 text-[10px]">
            Section {question.section} — Q{questionIndex + 1} of {totalQuestions}
          </Badge>
          <Badge variant="secondary" className="bg-slate-800 text-slate-400 border-0 text-[10px]">
            {question.points} mark{question.points > 1 ? 's' : ''}
          </Badge>
          {question.type !== 'MCQ' && (
            <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-400 border-0 text-[10px]">
              {question.type.replace('_', ' ')}
            </Badge>
          )}
        </div>
        <div className="text-base font-medium text-white leading-relaxed"
          data-question-text
          onMouseUp={handleTextMouseUp}
          onClick={handleTextClick}
          dangerouslySetInnerHTML={{ __html: annotatedHtmlMap.get(question.id) || question.text }} />
        {/* For questions without HTML, also render as plain text fallback */}
        {(annotatedHtmlMap.get(question.id) || question.text).includes('<') ? null : null}
      </div>

      <div className="space-y-2.5">
        {/* ─── MCQ: Radio button options ─── */}
        {(question.type === 'MCQ' || (!['MULTI_RESPONSE','FILL_BLANK','NUMBER_ENTRY','DROPDOWN','OPEN_ENDED'].includes(question.type) && question.options.length > 0)) && question.options.map(opt => (
          <button key={opt.id} onClick={() => onSelectOption(question.id, opt.id)}
            className={`w-full text-left p-3 rounded-xl border transition-all duration-150 group ${
              answers[question.id] === opt.id
                ? 'border-emerald-500 bg-emerald-500/10 text-white'
                : 'border-slate-700 hover:border-slate-600 hover:bg-slate-800/50 text-slate-300'
            }`}>
            <div className="flex items-center gap-3">
              <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-medium transition-all flex-shrink-0 ${
                answers[question.id] === opt.id ? 'bg-emerald-500 text-white' : 'bg-slate-800 text-slate-400 group-hover:bg-slate-700'
              }`}>{opt.label}</span>
              <span className="text-sm leading-relaxed">{opt.text}</span>
            </div>
          </button>
        ))}

        {/* ─── MULTI_RESPONSE: Checkboxes ─── */}
        {question.type === 'MULTI_RESPONSE' && question.options.map(opt => {
          const currentAnswers = (answers[question.id] || '').split(',').filter(Boolean)
          const isSelected = currentAnswers.includes(opt.label)
          const toggleMulti = () => {
            const newSelection = isSelected
              ? currentAnswers.filter(l => l !== opt.label)
              : [...currentAnswers, opt.label]
            onSelectOption(question.id, newSelection.sort().join(','))
          }
          return (
            <button key={opt.id} onClick={toggleMulti}
              className={`w-full text-left p-3 rounded-xl border transition-all duration-150 group ${
                isSelected
                  ? 'border-amber-500 bg-amber-500/10 text-white'
                  : 'border-slate-700 hover:border-slate-600 hover:bg-slate-800/50 text-slate-300'
              }`}>
              <div className="flex items-center gap-3">
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-medium transition-all flex-shrink-0 ${
                  isSelected ? 'bg-amber-500 text-white' : 'bg-slate-800 text-slate-400 group-hover:bg-slate-700'
                }`}>
                  {isSelected ? '✓' : opt.label}
                </span>
                <span className="text-sm leading-relaxed">{opt.text}</span>
              </div>
            </button>
          )
        })}
        {question.type === 'MULTI_RESPONSE' && (
          <p className="text-xs text-slate-500 mt-1">Select all that apply. Your answers: {answers[question.id] || 'None selected'}</p>
        )}

        {/* ─── NUMBER_ENTRY: Numeric input with ACCA-style box ─── */}
        {question.type === 'NUMBER_ENTRY' && (
          <div className="mt-4">
            <div className="relative">
              <input type="number" step="any" placeholder="Enter your answer"
                value={answers[question.id] || ''}
                onChange={(e) => onSelectOption(question.id, e.target.value)}
                className="w-full p-4 rounded-xl bg-slate-800/30 border-2 border-slate-600 text-white placeholder-slate-500 text-lg font-mono text-center focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30 transition-all"
                style={{ MozAppearance: 'textfield' }}
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">#</div>
            </div>
            <p className="text-xs text-slate-500 mt-1 text-center">Enter a numeric value (e.g., 33.3, 1100)</p>
          </div>
        )}

        {/* ─── FILL_BLANK: Text input with ACCA-style box ─── */}
        {question.type === 'FILL_BLANK' && (
          <div className="mt-4">
            <input type="text" placeholder="Type your answer"
              value={answers[question.id] || ''}
              onChange={(e) => onSelectOption(question.id, e.target.value)}
              className="w-full p-4 rounded-xl bg-slate-800/30 border-2 border-slate-600 border-dashed text-white placeholder-slate-500 text-base focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30 transition-all"
            />
            <p className="text-xs text-slate-500 mt-1">Enter the word or phrase that fills the blank</p>
          </div>
        )}

        {/* ─── DROPDOWN: Select from options ─── */}
        {question.type === 'DROPDOWN' && question.options.length > 0 && (
          <div className="mt-4">
            <select value={answers[question.id] || ''}
              onChange={(e) => onSelectOption(question.id, e.target.value)}
              className="w-full p-4 rounded-xl bg-slate-800/50 border-2 border-slate-600 text-white text-base focus:outline-none focus:border-emerald-500 appearance-none cursor-pointer"
              style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'12\' viewBox=\'0 0 12 12\'%3E%3Cpath d=\'M6 8L1 3h10z\' fill=\'%2394a3b8\'/%3E%3C/svg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center' }}>
              <option value="" disabled>Select an answer...</option>
              {question.options.map(opt => (
                <option key={opt.id} value={opt.label}>{opt.label}) {opt.text}</option>
              ))}
            </select>
          </div>
        )}

        {/* ─── OPEN_ENDED: Textarea for constructed response ─── */}
        {question.type === 'OPEN_ENDED' && (
          <div className="mt-4">
            <textarea placeholder="Write your answer here..." rows={6}
              value={answers[question.id] || ''}
              onChange={(e) => onSelectOption(question.id, e.target.value)}
              className="w-full p-4 rounded-xl bg-slate-800/30 border-2 border-slate-600 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30 transition-all resize-y min-h-[120px]"
            />
            <div className="flex justify-between mt-1">
              <p className="text-xs text-slate-500">Constructed response — write a detailed answer</p>
              <p className="text-xs text-slate-600">{(answers[question.id] || '').length} chars</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
}
