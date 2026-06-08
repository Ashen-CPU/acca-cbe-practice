'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/stores/app-store'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, Trophy, Clock, CheckCircle2, XCircle, MinusCircle, History, RotateCcw, Target } from 'lucide-react'
import { motion } from 'framer-motion'

interface Attempt {
  id: string; workspaceId: string; score: number; totalPoints: number; percentage: number;
  correctCount: number; wrongCount: number; skippedCount: number; timeTakenSeconds: number;
  completedAt: string; workspace?: { name: string; chapter?: { name: string; subject?: { name: string; color: string } } }
}

export function HistoryView({ workspaceId }: { workspaceId: string }) {
  const { goBack, navigate } = useAppStore()
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchAttempts = async () => {
      try {
        const res = await fetch(`/api/exam-attempt?workspaceId=${workspaceId}`)
        if (res.ok) {
          const data = await res.json()
          setAttempts(data)
        }
      } catch (error) { console.error('Failed to fetch history:', error) }
      finally { setLoading(false) }
    }
    fetchAttempts()
  }, [workspaceId])

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60); const s = seconds % 60
    return m > 0 ? `${m}m ${s}s` : `${s}s`
  }

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  }

  if (loading) {
    return <div className="min-h-screen bg-slate-950 flex items-center justify-center"><div className="animate-pulse text-slate-500">Loading history...</div></div>
  }

  const bestPercentage = attempts.length > 0 ? Math.max(...attempts.map(a => a.percentage)) : 0
  const avgPercentage = attempts.length > 0 ? attempts.reduce((a, t) => a + t.percentage, 0) / attempts.length : 0

  return (
    <div className="min-h-screen bg-slate-950">
      <div className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={goBack} className="text-slate-400 hover:text-white">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2"><History className="w-5 h-5 text-blue-400" /> Exam History</h2>
          <div className="w-20" />
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        {attempts.length === 0 ? (
          <div className="text-center py-16">
            <History className="w-12 h-12 text-slate-700 mx-auto mb-3" />
            <p className="text-slate-500 mb-2">No attempts yet</p>
            <p className="text-slate-600 text-sm">Complete a practice exam to see your history here</p>
          </div>
        ) : (
          <>
            {/* Summary Stats */}
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4 text-center">
                <p className="text-3xl font-bold text-emerald-400">{Math.round(bestPercentage)}%</p>
                <p className="text-xs text-slate-500">Best Score</p>
              </div>
              <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4 text-center">
                <p className="text-3xl font-bold text-blue-400">{Math.round(avgPercentage)}%</p>
                <p className="text-xs text-slate-500">Average</p>
              </div>
              <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4 text-center">
                <p className="text-3xl font-bold text-amber-400">{attempts.length}</p>
                <p className="text-xs text-slate-500">Attempts</p>
              </div>
            </div>

            {/* Score Trend */}
            <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-5 mb-6">
              <h3 className="text-sm font-medium text-slate-300 mb-3">Score Trend</h3>
              <div className="flex gap-1 items-end h-20">
                {attempts.slice().reverse().map((a, i) => (
                  <div key={a.id} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[10px] text-slate-500">{Math.round(a.percentage)}%</span>
                    <div className="w-full rounded-t transition-all" style={{
                      height: `${Math.max(4, a.percentage * 0.55)}px`,
                      backgroundColor: a.percentage >= 50 ? '#10b981' : '#ef4444',
                      opacity: 0.4 + (i / attempts.length) * 0.6,
                    }} />
                  </div>
                ))}
              </div>
            </div>

            {/* Attempt List */}
            <div className="space-y-3">
              {attempts.map((attempt, idx) => (
                <motion.div key={attempt.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }}>
                  <Card className="bg-slate-900/50 border-slate-800">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                            attempt.percentage >= 50 ? 'bg-emerald-500/10' : 'bg-red-500/10'
                          }`}>
                            <span className={`text-lg font-bold ${attempt.percentage >= 50 ? 'text-emerald-400' : 'text-red-400'}`}>
                              {Math.round(attempt.percentage)}%
                            </span>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-white">Attempt #{attempts.length - idx}</p>
                            <p className="text-xs text-slate-500">{formatDate(attempt.completedAt)}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-xs">
                          <div className="flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" /> {attempt.correctCount}
                          </div>
                          <div className="flex items-center gap-1 text-red-400">
                            <XCircle className="w-3.5 h-3.5" /> {attempt.wrongCount}
                          </div>
                          <div className="flex items-center gap-1 text-slate-500">
                            <MinusCircle className="w-3.5 h-3.5" /> {attempt.skippedCount}
                          </div>
                          <div className="flex items-center gap-1 text-blue-400">
                            <Clock className="w-3.5 h-3.5" /> {formatTime(attempt.timeTakenSeconds)}
                          </div>
                          <Badge variant="secondary" className="bg-slate-800 text-slate-400 border-0 text-[10px]">
                            {attempt.score}/{attempt.totalPoints} marks
                          </Badge>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
