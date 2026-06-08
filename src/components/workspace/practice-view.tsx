'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useAppStore, type ActiveTool } from '@/stores/app-store'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  ArrowLeft, Clock, Flag, CheckCircle2, XCircle, MinusCircle,
  Calculator, FileText, Sheet, PenTool, ChevronLeft, ChevronRight,
  Play, AlertTriangle, BookOpen
} from 'lucide-react'
import { CalculatorTool } from '@/components/tools/calculator'
import { ScratchpadTool } from '@/components/tools/scratchpad'

interface Option {
  id: string
  text: string
  label: string
  isCorrect: boolean
  order: number
}

interface Answer {
  id: string
  questionId: string
  selectedOptionId: string | null
  isFlagged: boolean
  isSkipped: boolean
}

interface Question {
  id: string
  section: string
  type: string
  text: string
  caseContent: string | null
  correctAnswer: string | null
  explanation: string | null
  points: number
  options: Option[]
  answers: Answer[]
}

interface WorkspaceState {
  timerSeconds: number | null
  isTimerRunning: boolean
  currentQuestionIndex: number
  practiceCompleted: boolean
}

interface WorkspaceData {
  id: string
  name: string
  type: string
  questions: Question[]
  workspaceState: WorkspaceState | null
  chapter: { name: string; subject: { name: string; color: string } }
}

export function PracticeView({ workspaceId }: { workspaceId: string }) {
  const { goBack, toggleTool, activeTool, scratchpadContent, setScratchpadContent } = useAppStore()
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null)
  const [loading, setLoading] = useState(true)
  const [currentQ, setCurrentQ] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({}) // questionId -> optionId
  const [flagged, setFlagged] = useState<Set<string>>(new Set())
  const [timer, setTimer] = useState(45 * 60) // 45 min default
  const [isRunning, setIsRunning] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [caseQuestion, setCaseQuestion] = useState<string | null>(null)

  // Fetch workspace data
  useEffect(() => {
    const fetchWorkspace = async () => {
      try {
        const res = await fetch(`/api/workspace?workspaceId=${workspaceId}`)
        const data = await res.json()
        setWorkspace(data)

        // Restore state
        if (data.workspaceState) {
          setCurrentQ(data.workspaceState.currentQuestionIndex || 0)
          setTimer(data.workspaceState.timerSeconds || 45 * 60)
          setIsRunning(data.workspaceState.isTimerRunning)
          setCompleted(data.workspaceState.practiceCompleted)
          if (data.workspaceState.practiceCompleted) {
            setShowResults(true)
          }
        }

        // Restore answers
        const ansMap: Record<string, string> = {}
        const flagSet = new Set<string>()
        data.questions?.forEach((q: Question) => {
          if (q.answers?.[0]?.selectedOptionId) {
            ansMap[q.id] = q.answers[0].selectedOptionId
          }
          if (q.answers?.[0]?.isFlagged) {
            flagSet.add(q.id)
          }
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
    if (isRunning && !completed) {
      timerRef.current = setInterval(() => {
        setTimer((prev) => {
          if (prev <= 1) {
            setIsRunning(false)
            setCompleted(true)
            return 0
          }
          return prev - 1
        })
      }, 1000)
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [isRunning, completed])

  // Save state periodically
  const saveState = useCallback(async () => {
    try {
      await fetch('/api/workspace-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          timerSeconds: timer,
          isTimerRunning: isRunning,
          currentQuestionIndex: currentQ,
          practiceCompleted: completed,
          scratchpadContent,
        }),
      })
    } catch (error) {
      console.error('Save state error:', error)
    }
  }, [workspaceId, timer, isRunning, currentQ, completed, scratchpadContent])

  useEffect(() => {
    const interval = setInterval(saveState, 10000)
    return () => clearInterval(interval)
  }, [saveState])

  const saveAnswer = async (questionId: string, optionId: string) => {
    try {
      await fetch('/api/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId, selectedOptionId: optionId }),
      })
    } catch (error) {
      console.error('Save answer error:', error)
    }
  }

  const handleSelectOption = (questionId: string, optionId: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }))
    saveAnswer(questionId, optionId)
  }

  const handleToggleFlag = async (questionId: string) => {
    setFlagged((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(questionId)) newSet.delete(questionId)
      else newSet.add(questionId)
      return newSet
    })
    try {
      await fetch('/api/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionId,
          isFlagged: !flagged.has(questionId),
        }),
      })
    } catch (error) {
      console.error('Flag save error:', error)
    }
  }

  const handleStartExam = () => {
    setIsRunning(true)
  }

  const handleSubmitExam = async () => {
    setIsRunning(false)
    setCompleted(true)
    setShowResults(true)
    await fetch('/api/workspace-state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId,
        timerSeconds: timer,
        isTimerRunning: false,
        currentQuestionIndex: currentQ,
        practiceCompleted: true,
      }),
    })
  }

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  if (loading || !workspace) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-pulse text-slate-400">Loading exam...</div>
      </div>
    )
  }

  const questions = workspace.questions || []
  const sectionA = questions.filter((q) => q.section === 'A')
  const sectionB = questions.filter((q) => q.section === 'B' || q.section === 'C')
  const currentQuestion = questions[currentQ]

  // Scoring
  const calculateScore = () => {
    let correct = 0
    let wrong = 0
    let skipped = 0
    let totalPoints = 0
    let earnedPoints = 0

    questions.forEach((q) => {
      totalPoints += q.points
      const selected = answers[q.id]
      if (!selected) {
        skipped++
      } else {
        const correctOption = q.options.find((o) => o.isCorrect)
        if (correctOption && selected === correctOption.id) {
          correct++
          earnedPoints += q.points
        } else {
          wrong++
        }
      }
    })
    return { correct, wrong, skipped, totalPoints, earnedPoints }
  }

  // Results View
  if (showResults) {
    const { correct, wrong, skipped, totalPoints, earnedPoints } = calculateScore()
    const percentage = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0

    return (
      <div className="min-h-screen bg-slate-50">
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Button variant="ghost" size="sm" onClick={goBack}>
                  <ArrowLeft className="w-4 h-4 mr-1" /> Exit
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
          <Card className="border-slate-200 mb-6">
            <CardHeader className="text-center pb-2">
              <CardTitle className="text-2xl">Practice Results</CardTitle>
              <p className="text-slate-500">{workspace.name}</p>
            </CardHeader>
            <CardContent>
              <div className="flex justify-center mb-6">
                <div className={`w-32 h-32 rounded-full flex items-center justify-center ${
                  percentage >= 50 ? 'bg-emerald-50' : 'bg-red-50'
                }`}>
                  <div className="text-center">
                    <div className={`text-3xl font-bold ${
                      percentage >= 50 ? 'text-emerald-600' : 'text-red-600'
                    }`}>
                      {percentage}%
                    </div>
                    <div className="text-xs text-slate-500">Score</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="text-center p-3 bg-emerald-50 rounded-lg">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                  <div className="text-xl font-bold text-emerald-600">{correct}</div>
                  <div className="text-xs text-slate-500">Correct</div>
                </div>
                <div className="text-center p-3 bg-red-50 rounded-lg">
                  <XCircle className="w-5 h-5 text-red-600 mx-auto mb-1" />
                  <div className="text-xl font-bold text-red-600">{wrong}</div>
                  <div className="text-xs text-slate-500">Wrong</div>
                </div>
                <div className="text-center p-3 bg-slate-50 rounded-lg">
                  <MinusCircle className="w-5 h-5 text-slate-400 mx-auto mb-1" />
                  <div className="text-xl font-bold text-slate-600">{skipped}</div>
                  <div className="text-xs text-slate-500">Skipped</div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-semibold text-slate-700">Question Review</h3>
                {questions.map((q, idx) => {
                  const selected = answers[q.id]
                  const correctOpt = q.options.find((o) => o.isCorrect)
                  const isCorrect = selected && correctOpt && selected === correctOpt.id
                  const isSkipped = !selected

                  return (
                    <Card key={q.id} className={`border-l-4 ${
                      isSkipped ? 'border-l-slate-300' : isCorrect ? 'border-l-emerald-500' : 'border-l-red-500'
                    }`}>
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <div className={`mt-0.5 ${
                            isSkipped ? 'text-slate-400' : isCorrect ? 'text-emerald-500' : 'text-red-500'
                          }`}>
                            {isSkipped ? <MinusCircle className="w-5 h-5" /> : isCorrect ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm text-slate-800">Q{idx + 1}. {q.text}</p>
                            {q.explanation && (
                              <p className="text-xs text-slate-500 mt-1 bg-slate-50 p-2 rounded">
                                <strong>Explanation:</strong> {q.explanation}
                              </p>
                            )}
                            {!isCorrect && correctOpt && (
                              <p className="text-xs text-emerald-600 mt-1">
                                Correct answer: {correctOpt.label}. {correctOpt.text}
                              </p>
                            )}
                            {selected && !isCorrect && (
                              <p className="text-xs text-red-500 mt-0.5">
                                Your answer: {q.options.find((o) => o.id === selected)?.label}. {q.options.find((o) => o.id === selected)?.text}
                              </p>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  // Pre-start screen
  if (!isRunning && !completed) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <Card className="max-w-lg w-full shadow-lg border-slate-200">
          <CardHeader className="text-center">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 flex items-center justify-center mx-auto mb-3">
              <Play className="w-8 h-8 text-amber-600" />
            </div>
            <CardTitle className="text-2xl">{workspace.name}</CardTitle>
            <p className="text-slate-500">{workspace.chapter?.subject?.name} — {workspace.chapter?.name}</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-slate-50 rounded-lg p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Total Questions</span>
                <span className="font-medium">{questions.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Section A (Standalone)</span>
                <span className="font-medium">{sectionA.length} questions</span>
              </div>
              {sectionB.length > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Section B/C (Case Study)</span>
                  <span className="font-medium">{sectionB.length} questions</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Time Limit</span>
                <span className="font-medium">{formatTime(timer)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Total Marks</span>
                <span className="font-medium">{questions.reduce((a, q) => a + q.points, 0)}</span>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-amber-800">
                <strong>Exam simulation:</strong> Once started, a countdown timer will run. You can flag questions and review them before submitting.
              </div>
            </div>

            <div className="flex gap-3">
              <Button variant="outline" onClick={goBack} className="flex-1">
                Go Back
              </Button>
              <Button
                onClick={handleStartExam}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Play className="w-4 h-4 mr-2" /> Start Exam
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Exam in progress
  const isSectionB = currentQuestion?.section === 'B' || currentQuestion?.section === 'C'

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <div className="bg-white border-b border-slate-200 flex-shrink-0">
        <div className="max-w-full mx-auto px-4 py-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" onClick={goBack} className="text-slate-500">
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <div>
                <h1 className="text-sm font-semibold text-slate-800">{workspace.name}</h1>
                <p className="text-xs text-slate-400">{workspace.chapter?.subject?.name}</p>
              </div>
            </div>

            {/* Timer */}
            <div className={`flex items-center gap-2 px-4 py-1.5 rounded-lg ${
              timer < 300 ? 'bg-red-50 text-red-600' : 'bg-slate-50 text-slate-700'
            }`}>
              <Clock className="w-4 h-4" />
              <span className="font-mono text-lg font-bold">{formatTime(timer)}</span>
            </div>

            {/* Tools */}
            <div className="flex items-center gap-1">
              <Button
                variant={activeTool === 'calculator' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => toggleTool('calculator')}
                title="Calculator"
              >
                <Calculator className="w-4 h-4" />
              </Button>
              <Button
                variant={activeTool === 'scratchpad' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => toggleTool('scratchpad')}
                title="Scratchpad"
              >
                <PenTool className="w-4 h-4" />
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleSubmitExam}
                className="ml-2"
              >
                <CheckCircle2 className="w-4 h-4 mr-1" /> Submit
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Question Area */}
        <div className="flex-1 flex flex-col">
          {isSectionB && currentQuestion?.caseContent ? (
            // Split view for case studies
            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
              {/* Case Study */}
              <div className="lg:w-1/2 border-b lg:border-b-0 lg:border-r border-slate-200 overflow-y-auto">
                <div className="p-4 sm:p-6">
                  <Badge variant="secondary" className="mb-3">Case Study — Section {currentQuestion.section}</Badge>
                  <div className="prose prose-sm max-w-none text-slate-700 whitespace-pre-wrap">
                    {currentQuestion.caseContent}
                  </div>
                </div>
              </div>
              {/* Question */}
              <div className="lg:w-1/2 overflow-y-auto">
                <div className="p-4 sm:p-6">
                  <div className="mb-4">
                    <Badge variant="outline" className="mb-2">Q{currentQ + 1} of {questions.length}</Badge>
                    <h2 className="text-lg font-medium text-slate-800">{currentQuestion.text}</h2>
                  </div>
                  <div className="space-y-3">
                    {currentQuestion.options.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => handleSelectOption(currentQuestion.id, opt.id)}
                        className={`w-full text-left p-3 rounded-lg border transition-all ${
                          answers[currentQuestion.id] === opt.id
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                            answers[currentQuestion.id] === opt.id
                              ? 'bg-emerald-500 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}>
                            {opt.label}
                          </span>
                          <span className="text-sm">{opt.text}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            // Normal question view
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-3xl mx-auto p-4 sm:p-6">
                <div className="mb-6">
                  <Badge variant="outline" className="mb-2">Section A — Q{currentQ + 1} of {questions.length}</Badge>
                  <h2 className="text-lg font-medium text-slate-800">{currentQuestion?.text}</h2>
                </div>
                <div className="space-y-3">
                  {currentQuestion?.options.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => handleSelectOption(currentQuestion.id, opt.id)}
                      className={`w-full text-left p-4 rounded-lg border transition-all ${
                        answers[currentQuestion.id] === opt.id
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium flex-shrink-0 ${
                          answers[currentQuestion.id] === opt.id
                            ? 'bg-emerald-500 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}>
                          {opt.label}
                        </span>
                        <span className="text-sm">{opt.text}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Bottom Navigation */}
          <div className="bg-white border-t border-slate-200 p-3 flex items-center justify-between flex-shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentQ(Math.max(0, currentQ - 1))}
              disabled={currentQ === 0}
            >
              <ChevronLeft className="w-4 h-4 mr-1" /> Previous
            </Button>

            <div className="flex items-center gap-2">
              <Button
                variant={flagged.has(currentQuestion?.id) ? 'default' : 'outline'}
                size="sm"
                onClick={() => currentQuestion && handleToggleFlag(currentQuestion.id)}
                className={flagged.has(currentQuestion?.id) ? 'bg-amber-500 hover:bg-amber-600' : ''}
              >
                <Flag className="w-4 h-4 mr-1" />
                {flagged.has(currentQuestion?.id) ? 'Flagged' : 'Flag'}
              </Button>

              <span className="text-sm text-slate-500">
                {currentQ + 1} / {questions.length}
              </span>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentQ(Math.min(questions.length - 1, currentQ + 1))}
              disabled={currentQ === questions.length - 1}
            >
              Next <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </div>

        {/* Question Navigator Sidebar */}
        <div className="hidden md:block w-56 border-l border-slate-200 bg-white overflow-y-auto">
          <div className="p-3">
            <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Questions</h3>
            {sectionA.length > 0 && (
              <div className="mb-3">
                <p className="text-xs text-slate-400 mb-1.5">Section A</p>
                <div className="grid grid-cols-5 gap-1">
                  {sectionA.map((q, idx) => {
                    const globalIdx = questions.indexOf(q)
                    const isAnswered = !!answers[q.id]
                    const isFlagged = flagged.has(q.id)
                    return (
                      <button
                        key={q.id}
                        onClick={() => setCurrentQ(globalIdx)}
                        className={`w-8 h-8 rounded text-xs font-medium transition-all relative ${
                          currentQ === globalIdx
                            ? 'bg-emerald-600 text-white'
                            : isAnswered
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {globalIdx + 1}
                        {isFlagged && (
                          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-400 rounded-full" />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            {sectionB.length > 0 && (
              <div>
                <p className="text-xs text-slate-400 mb-1.5">Section B/C</p>
                <div className="grid grid-cols-5 gap-1">
                  {sectionB.map((q) => {
                    const globalIdx = questions.indexOf(q)
                    const isAnswered = !!answers[q.id]
                    const isFlagged = flagged.has(q.id)
                    return (
                      <button
                        key={q.id}
                        onClick={() => setCurrentQ(globalIdx)}
                        className={`w-8 h-8 rounded text-xs font-medium transition-all relative ${
                          currentQ === globalIdx
                            ? 'bg-emerald-600 text-white'
                            : isAnswered
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {globalIdx + 1}
                        {isFlagged && (
                          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-400 rounded-full" />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <Separator className="my-3" />

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-emerald-100" /> Answered
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-slate-100" /> Unanswered
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-emerald-600" /> Current
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-amber-400" /> Flagged
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Tool Panel */}
      {activeTool !== 'none' && (
        <div className="fixed bottom-0 right-0 z-50 w-80 sm:w-96 bg-white border border-slate-200 rounded-tl-xl shadow-2xl max-h-[60vh] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between p-3 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
              {activeTool === 'calculator' && <Calculator className="w-4 h-4" />}
              {activeTool === 'scratchpad' && <PenTool className="w-4 h-4" />}
              {activeTool === 'calculator' ? 'Calculator' : 'Scratchpad'}
            </h3>
            <Button variant="ghost" size="sm" onClick={() => toggleTool(activeTool)}>
              ✕
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto">
            {activeTool === 'calculator' && <CalculatorTool />}
            {activeTool === 'scratchpad' && (
              <ScratchpadTool
                content={scratchpadContent}
                onChange={setScratchpadContent}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
