'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useAppStore } from '@/stores/app-store'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  ArrowLeft, Clock, Flag, CheckCircle2, XCircle, MinusCircle,
  Calculator, ChevronLeft, ChevronRight, Play, AlertTriangle,
  BookOpen, Eye, RotateCcw, PenTool, Trophy, Target
} from 'lucide-react'
import { CalculatorTool } from '@/components/tools/calculator'
import { ScratchpadTool } from '@/components/tools/scratchpad'
import { motion, AnimatePresence } from 'framer-motion'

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

export function PracticeView({ workspaceId }: { workspaceId: string }) {
  const { goBack, toggleTool, activeTool, scratchpadContent, setScratchpadContent, currentUser } = useAppStore()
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
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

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
        }
        const ansMap: Record<string, string> = {}
        const flagSet = new Set<string>()
        data.questions?.forEach((q: Question) => {
          if (q.answers?.[0]?.selectedOptionId) ansMap[q.id] = q.answers[0].selectedOptionId
          if (q.answers?.[0]?.isFlagged) flagSet.add(q.id)
        })
        setAnswers(ansMap)
        setFlagged(flagSet)
      } catch (error) {
        console.error('Failed to load workspace:', error)
      } finally {
        setLoading(false)
      }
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

  // Track time per question
  useEffect(() => {
    setQuestionStartTime(Date.now())
  }, [currentQ])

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
        }),
      })
    } catch (error) { console.error('Save state error:', error) }
  }, [workspaceId, timer, isRunning, currentQ, phase, scratchpadContent])

  useEffect(() => {
    const interval = setInterval(saveState, 10000)
    return () => clearInterval(interval)
  }, [saveState])

  const saveAnswer = async (questionId: string, selectedOptionId: string) => {
    try {
      await fetch('/api/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId, selectedOptionId }),
      })
    } catch (error) { console.error('Save answer error:', error) }
  }

  const handleSelectOption = (questionId: string, optionId: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }))
    saveAnswer(questionId, optionId)
  }

  const handleToggleFlag = async (questionId: string) => {
    const newFlagged = !flagged.has(questionId)
    setFlagged((prev) => {
      const s = new Set(prev)
      if (s.has(questionId)) s.delete(questionId); else s.add(questionId)
      return s
    })
    try {
      await fetch('/api/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId, isFlagged: newFlagged }),
      })
    } catch (error) { console.error('Flag save error:', error) }
  }

  const handleStartExam = () => {
    setIsRunning(true)
    setPhase('exam')
    setQuestionStartTime(Date.now())
  }

  const handleSubmitForReview = () => {
    recordQuestionTime()
    setIsRunning(false)
    setPhase('review')
  }

  const handleConfirmSubmit = async () => {
    setPhase('results')
    const questions = workspace?.questions || []
    let correct = 0, wrong = 0, skipped = 0, totalPoints = 0, earnedPoints = 0
    questions.forEach(q => {
      totalPoints += q.points
      const selected = answers[q.id]
      if (!selected) { skipped++ }
      else {
        const correctOpt = q.options.find(o => o.isCorrect)
        if (correctOpt && selected === correctOpt.id) { correct++; earnedPoints += q.points }
        else wrong++
      }
    })
    const timeUsed = (workspace?.timeLimit || 2700) - timer
    const percentage = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0

    // Record attempt
    try {
      await fetch('/api/exam-attempt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          userId: currentUser?.id,
          score: earnedPoints,
          totalPoints,
          percentage,
          correctCount: correct,
          wrongCount: wrong,
          skippedCount: skipped,
          timeTakenSeconds: timeUsed,
          answers: questions.map(q => ({
            questionId: q.id,
            selectedOptionId: answers[q.id] || null,
            isFlagged: flagged.has(q.id),
            isSkipped: !answers[q.id],
            timeSpentMs: questionTimes[q.id] || 0,
          })),
        }),
      })
    } catch (error) { console.error('Record attempt error:', error) }
  }

  const handleRetake = async () => {
    setPhase('prestart')
    setAnswers({})
    setFlagged(new Set())
    setCurrentQ(0)
    setQuestionTimes({})
    if (workspace) {
      setTimer(workspace.timeLimit || 2700)
    }
    setIsRunning(false)
    // Reload workspace to get fresh state
    try {
      const res = await fetch(`/api/workspace?workspaceId=${workspaceId}`)
      const data = await res.json()
      setWorkspace(data)
    } catch (error) { console.error('Retake reload error:', error) }
  }

  const navigateQuestion = (idx: number) => {
    recordQuestionTime()
    setCurrentQ(idx)
  }

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  const formatTimeLong = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    if (m > 0) return `${m}m ${s}s`
    return `${s}s`
  }

  if (loading || !workspace) {
    return <div className="min-h-screen bg-slate-950 flex items-center justify-center"><div className="animate-pulse text-slate-500">Loading exam...</div></div>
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
      if (!selected) skipped++
      else {
        const correctOpt = q.options.find(o => o.isCorrect)
        if (correctOpt && selected === correctOpt.id) { correct++; earnedPoints += q.points }
        else wrong++
      }
    })
    return { correct, wrong, skipped, totalPoints, earnedPoints, percentage: totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0 }
  }

  // ─── PRE-START ────────────────────────────────
  if (phase === 'prestart') {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="max-w-lg w-full">
          <Card className="bg-slate-900/50 border-slate-800 shadow-2xl">
            <CardHeader className="text-center pb-2">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center mx-auto mb-3">
                <Play className="w-8 h-8 text-amber-400" />
              </div>
              <CardTitle className="text-2xl text-white">{workspace.name}</CardTitle>
              <p className="text-slate-500">{workspace.chapter?.subject?.name} — {workspace.chapter?.name}</p>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="bg-slate-800/50 rounded-xl p-4 space-y-3">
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
              <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-3 flex items-start gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-amber-200/80">
                  <strong>Exam simulation:</strong> Once started, a countdown timer will run. Flag questions for review. You can review all answers before submitting.
                </div>
              </div>
              <div className="flex gap-3">
                <Button variant="outline" onClick={goBack} className="flex-1 border-slate-700 text-slate-300 hover:bg-slate-800">Go Back</Button>
                <Button onClick={handleStartExam} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/20">
                  <Play className="w-4 h-4 mr-2" /> Start Exam
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    )
  }

  // ─── REVIEW BEFORE SUBMIT ─────────────────────
  if (phase === 'review') {
    const { correct, wrong, skipped, totalPoints, earnedPoints, percentage } = calculateScore()
    const unanswered = questions.filter(q => !answers[q.id])
    const flaggedQs = questions.filter(q => flagged.has(q.id))

    return (
      <div className="min-h-screen bg-slate-950">
        <div className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-30">
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" onClick={() => { setPhase('exam'); setIsRunning(true); }} className="text-slate-400 hover:text-white">
                <ArrowLeft className="w-4 h-4 mr-1" /> Back to Exam
              </Button>
            </div>
            <h2 className="text-lg font-semibold text-white flex items-center gap-2"><Eye className="w-5 h-5 text-blue-400" /> Review Answers</h2>
            <Button onClick={handleConfirmSubmit} className="bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/20">
              <CheckCircle2 className="w-4 h-4 mr-2" /> Submit Exam
            </Button>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
          {/* Warnings */}
          {(unanswered.length > 0 || flaggedQs.length > 0) && (
            <div className="space-y-3">
              {unanswered.length > 0 && (
                <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-amber-200 font-medium">{unanswered.length} unanswered question{unanswered.length > 1 ? 's' : ''}</p>
                    <p className="text-amber-200/60 text-sm mt-0.5">Questions: {unanswered.map((q, i) => `${questions.indexOf(q) + 1}`).join(', ')}</p>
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

          {/* Preview Grid */}
          <div className="bg-slate-900/50 border border-slate-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-800">
              <h3 className="font-medium text-white">All Questions</h3>
              <p className="text-xs text-slate-500 mt-0.5">Click any question to jump back to it</p>
            </div>
            <div className="p-4 space-y-2">
              {questions.map((q, idx) => {
                const selected = answers[q.id]
                const isFlagged = flagged.has(q.id)
                const isUnanswered = !selected
                const correctOpt = q.options.find(o => o.isCorrect)
                const isCorrect = selected && correctOpt && selected === correctOpt.id

                return (
                  <button
                    key={q.id}
                    onClick={() => { navigateQuestion(idx); setPhase('exam'); setIsRunning(true); }}
                    className="w-full text-left p-3 rounded-lg bg-slate-800/50 hover:bg-slate-800 transition-colors flex items-center gap-3"
                  >
                    <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-medium flex-shrink-0 ${
                      isUnanswered ? 'bg-slate-700 text-slate-400' :
                      isCorrect ? 'bg-emerald-500/20 text-emerald-400' :
                      'bg-red-500/20 text-red-400'
                    }`}>
                      {idx + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white truncate">{q.text}</p>
                      <div className="flex gap-2 mt-1">
                        <Badge variant="secondary" className="bg-slate-700/50 text-slate-400 border-0 text-[10px]">
                          Section {q.section}
                        </Badge>
                        {isUnanswered && <Badge variant="secondary" className="bg-amber-500/10 text-amber-400 border-0 text-[10px]">Unanswered</Badge>}
                        {isFlagged && <Badge variant="secondary" className="bg-blue-500/10 text-blue-400 border-0 text-[10px]">Flagged</Badge>}
                        {selected && !isUnanswered && (
                          <Badge variant="secondary" className={`border-0 text-[10px] ${isCorrect ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                            {isCorrect ? 'Correct' : 'Incorrect'}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-600 flex-shrink-0" />
                  </button>
                )
              })}
            </div>
          </div>

          {/* Summary */}
          <div className="grid grid-cols-3 gap-4">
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

          <div className="flex gap-3">
            <Button variant="outline" onClick={() => { setPhase('exam'); setIsRunning(true); }} className="flex-1 border-slate-700 text-slate-300 hover:bg-slate-800">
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
      <div className="min-h-screen bg-slate-950">
        <div className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-30">
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
            <Button variant="ghost" size="sm" onClick={goBack} className="text-slate-400 hover:text-white">
              <ArrowLeft className="w-4 h-4 mr-1" /> Exit
            </Button>
            <h2 className="text-lg font-semibold text-white">Results</h2>
            <Button onClick={handleRetake} className="bg-emerald-600 hover:bg-emerald-500 text-white">
              <RotateCcw className="w-4 h-4 mr-2" /> Retake
            </Button>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 py-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="bg-slate-900/50 border-slate-800 mb-6">
              <CardHeader className="text-center pb-2">
                <CardTitle className="text-2xl text-white">{workspace.name}</CardTitle>
                <p className="text-slate-500">{workspace.chapter?.subject?.name}</p>
              </CardHeader>
              <CardContent>
                <div className="flex justify-center mb-6">
                  <div className={`w-36 h-36 rounded-full flex items-center justify-center ${
                    percentage >= 50 ? 'bg-gradient-to-br from-emerald-500/20 to-emerald-500/5' : 'bg-gradient-to-br from-red-500/20 to-red-500/5'
                  }`}>
                    <div className="text-center">
                      <div className={`text-4xl font-bold ${percentage >= 50 ? 'text-emerald-400' : 'text-red-400'}`}>{percentage}%</div>
                      <div className="text-xs text-slate-500">{earnedPoints}/{totalPoints} marks</div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-3 mb-6">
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

                {percentage >= 50 ? (
                  <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-4 text-center">
                    <Trophy className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                    <p className="text-emerald-200 font-medium">Well done!</p>
                    <p className="text-sm text-emerald-200/60">You scored above the pass mark. Keep it up!</p>
                  </div>
                ) : (
                  <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 text-center">
                    <Target className="w-8 h-8 text-amber-400 mx-auto mb-2" />
                    <p className="text-amber-200 font-medium">Keep practicing</p>
                    <p className="text-sm text-amber-200/60">Review the explanations below and try again.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Question Review */}
          <div className="space-y-4">
            <h3 className="font-semibold text-white text-lg">Question Review</h3>
            {questions.map((q, idx) => {
              const selected = answers[q.id]
              const correctOpt = q.options.find(o => o.isCorrect)
              const isCorrect = selected && correctOpt && selected === correctOpt.id
              const isSkipped = !selected

              return (
                <motion.div key={q.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }}>
                  <Card className={`bg-slate-900/50 border-l-4 ${
                    isSkipped ? 'border-l-slate-600' : isCorrect ? 'border-l-emerald-500' : 'border-l-red-500'
                  } border-slate-800`}>
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className={`mt-0.5 flex-shrink-0 ${
                          isSkipped ? 'text-slate-500' : isCorrect ? 'text-emerald-400' : 'text-red-400'
                        }`}>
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
                                <div key={opt.id} className={`text-xs px-2 py-1 rounded ${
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

                          {q.explanation && (
                            <p className="text-xs text-slate-400 mt-2 bg-slate-800/50 p-2 rounded-lg">
                              <strong className="text-slate-300">Explanation:</strong> {q.explanation}
                            </p>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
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

  // ─── EXAM IN PROGRESS ─────────────────────────
  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      {/* Top Bar */}
      <div className="bg-slate-900/80 backdrop-blur-xl border-b border-slate-800 flex-shrink-0">
        <div className="px-4 py-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" onClick={goBack} className="text-slate-500 hover:text-white h-8 w-8 p-0">
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <div>
                <h1 className="text-sm font-semibold text-white">{workspace.name}</h1>
                <p className="text-xs text-slate-500">{workspace.chapter?.subject?.name}</p>
              </div>
            </div>

            <div className={`flex items-center gap-2 px-4 py-1.5 rounded-xl ${
              timer < 300 ? 'bg-red-500/10 border border-red-500/30' : 'bg-slate-800'
            }`}>
              <Clock className={`w-4 h-4 ${timer < 300 ? 'text-red-400' : 'text-slate-400'}`} />
              <span className={`font-mono text-lg font-bold ${timer < 300 ? 'text-red-400' : 'text-white'}`}>{formatTime(timer)}</span>
            </div>

            <div className="flex items-center gap-1">
              <Button variant={activeTool === 'calculator' ? 'default' : 'ghost'} size="sm"
                onClick={() => toggleTool('calculator')}
                className={activeTool === 'calculator' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'}
              >
                <Calculator className="w-4 h-4" />
              </Button>
              <Button variant={activeTool === 'scratchpad' ? 'default' : 'ghost'} size="sm"
                onClick={() => toggleTool('scratchpad')}
                className={activeTool === 'scratchpad' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'}
              >
                <PenTool className="w-4 h-4" />
              </Button>
              <Button size="sm" onClick={handleSubmitForReview} className="ml-2 bg-blue-600 hover:bg-blue-500 text-white">
                <Eye className="w-4 h-4 mr-1" /> Review
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 flex flex-col">
          {isSectionB && currentQuestion?.caseContent ? (
            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
              <div className="lg:w-1/2 border-b lg:border-b-0 lg:border-r border-slate-800 overflow-y-auto bg-slate-900/30">
                <div className="p-4 sm:p-6">
                  <Badge className="bg-blue-500/10 text-blue-400 border-blue-500/20 mb-3">Case Study — Section {currentQuestion.section}</Badge>
                  <div className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">{currentQuestion.caseContent}</div>
                </div>
              </div>
              <div className="lg:w-1/2 overflow-y-auto">
                <div className="p-4 sm:p-6">
                  <div className="mb-4">
                    <Badge variant="secondary" className="bg-slate-800 text-slate-400 mb-2">Q{currentQ + 1} of {questions.length}</Badge>
                    <h2 className="text-lg font-medium text-white">{currentQuestion.text}</h2>
                  </div>
                  <div className="space-y-3">
                    {currentQuestion.options.map(opt => (
                      <button key={opt.id} onClick={() => handleSelectOption(currentQuestion.id, opt.id)}
                        className={`w-full text-left p-3 rounded-xl border transition-all duration-200 ${
                          answers[currentQuestion.id] === opt.id
                            ? 'border-emerald-500 bg-emerald-500/10 text-white'
                            : 'border-slate-700 hover:border-slate-600 hover:bg-slate-800/50 text-slate-300'
                        }`}>
                        <div className="flex items-center gap-3">
                          <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-medium transition-all ${
                            answers[currentQuestion.id] === opt.id ? 'bg-emerald-500 text-white' : 'bg-slate-800 text-slate-400'
                          }`}>{opt.label}</span>
                          <span className="text-sm">{opt.text}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-3xl mx-auto p-4 sm:p-6">
                <div className="mb-6">
                  <Badge variant="secondary" className="bg-slate-800 text-slate-400 mb-2">Section A — Q{currentQ + 1} of {questions.length}</Badge>
                  <h2 className="text-lg font-medium text-white">{currentQuestion?.text}</h2>
                </div>
                <div className="space-y-3">
                  {currentQuestion?.options.map(opt => (
                    <button key={opt.id} onClick={() => handleSelectOption(currentQuestion.id, opt.id)}
                      className={`w-full text-left p-4 rounded-xl border transition-all duration-200 ${
                        answers[currentQuestion.id] === opt.id
                          ? 'border-emerald-500 bg-emerald-500/10 text-white'
                          : 'border-slate-700 hover:border-slate-600 hover:bg-slate-800/50 text-slate-300'
                      }`}>
                      <div className="flex items-center gap-3">
                        <span className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm font-medium flex-shrink-0 transition-all ${
                          answers[currentQuestion.id] === opt.id ? 'bg-emerald-500 text-white' : 'bg-slate-800 text-slate-400'
                        }`}>{opt.label}</span>
                        <span className="text-sm">{opt.text}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Bottom Nav */}
          <div className="bg-slate-900/80 backdrop-blur-xl border-t border-slate-800 p-3 flex items-center justify-between flex-shrink-0">
            <Button variant="outline" size="sm" onClick={() => navigateQuestion(Math.max(0, currentQ - 1))}
              disabled={currentQ === 0} className="border-slate-700 text-slate-300 hover:bg-slate-800">
              <ChevronLeft className="w-4 h-4 mr-1" /> Previous
            </Button>
            <div className="flex items-center gap-2">
              <Button variant={flagged.has(currentQuestion?.id) ? 'default' : 'outline'} size="sm"
                onClick={() => currentQuestion && handleToggleFlag(currentQuestion.id)}
                className={flagged.has(currentQuestion?.id) ? 'bg-amber-500 hover:bg-amber-400 text-white' : 'border-slate-700 text-slate-300 hover:bg-slate-800'}>
                <Flag className="w-4 h-4 mr-1" />{flagged.has(currentQuestion?.id) ? 'Flagged' : 'Flag'}
              </Button>
              <span className="text-sm text-slate-500 min-w-[60px] text-center">{currentQ + 1} / {questions.length}</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigateQuestion(Math.min(questions.length - 1, currentQ + 1))}
              disabled={currentQ === questions.length - 1} className="border-slate-700 text-slate-300 hover:bg-slate-800">
              Next <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </div>

        {/* Question Navigator Sidebar */}
        <div className="hidden md:block w-52 border-l border-slate-800 bg-slate-900/50 overflow-y-auto">
          <div className="p-3">
            <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Questions</h3>
            {sectionA.length > 0 && (
              <div className="mb-3">
                <p className="text-xs text-slate-600 mb-1.5">Section A</p>
                <div className="grid grid-cols-5 gap-1">
                  {sectionA.map(q => {
                    const gi = questions.indexOf(q)
                    return (
                      <button key={q.id} onClick={() => navigateQuestion(gi)}
                        className={`w-8 h-8 rounded-lg text-xs font-medium transition-all relative ${
                          currentQ === gi ? 'bg-emerald-600 text-white' :
                          answers[q.id] ? 'bg-emerald-500/20 text-emerald-400' :
                          'bg-slate-800 text-slate-500 hover:bg-slate-700'
                        }`}>
                        {gi + 1}
                        {flagged.has(q.id) && <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-amber-400 rounded-full" />}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            {sectionB.length > 0 && (
              <div>
                <p className="text-xs text-slate-600 mb-1.5">Section B/C</p>
                <div className="grid grid-cols-5 gap-1">
                  {sectionB.map(q => {
                    const gi = questions.indexOf(q)
                    return (
                      <button key={q.id} onClick={() => navigateQuestion(gi)}
                        className={`w-8 h-8 rounded-lg text-xs font-medium transition-all relative ${
                          currentQ === gi ? 'bg-emerald-600 text-white' :
                          answers[q.id] ? 'bg-emerald-500/20 text-emerald-400' :
                          'bg-slate-800 text-slate-500 hover:bg-slate-700'
                        }`}>
                        {gi + 1}
                        {flagged.has(q.id) && <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-amber-400 rounded-full" />}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            <Separator className="my-3 bg-slate-800" />
            <div className="space-y-1.5 text-xs">
              {[['bg-emerald-500/20', 'Answered'], ['bg-slate-800', 'Unanswered'], ['bg-emerald-600', 'Current'], ['bg-amber-400', 'Flagged']].map(([bg, label]) => (
                <div key={label} className="flex items-center gap-2">
                  <span className={`w-3 h-3 rounded ${bg}`} /> <span className="text-slate-500">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Tool Panel */}
      <AnimatePresence>
        {activeTool !== 'none' && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-4 right-4 z-50 w-80 sm:w-96 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl shadow-black/40 max-h-[60vh] overflow-hidden flex flex-col"
          >
            <div className="flex items-center justify-between p-3 border-b border-slate-800">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                {activeTool === 'calculator' && <Calculator className="w-4 h-4 text-emerald-400" />}
                {activeTool === 'scratchpad' && <PenTool className="w-4 h-4 text-emerald-400" />}
                {activeTool === 'calculator' ? 'Calculator' : 'Scratchpad'}
              </h3>
              <Button variant="ghost" size="sm" onClick={() => toggleTool(activeTool)} className="text-slate-400 hover:text-white h-7 w-7 p-0">✕</Button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {activeTool === 'calculator' && <CalculatorTool />}
              {activeTool === 'scratchpad' && <ScratchpadTool content={scratchpadContent} onChange={setScratchpadContent} />}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
