'use client'

import { create } from 'zustand'

export type AppView =
  | { type: 'login' }
  | { type: 'dashboard' }
  | { type: 'subject'; subjectId: string }
  | { type: 'workspace'; subjectId: string; chapterId: string; workspaceId: string }
  | { type: 'history'; workspaceId: string }

export type ActiveTool = 'none' | 'calculator' | 'scratchpad' | 'spreadsheet' | 'wordprocessor'

interface ExamAttemptSummary {
  id: string
  workspaceId: string
  score: number
  totalPoints: number
  percentage: number
  correctCount: number
  wrongCount: number
  skippedCount: number
  timeTakenSeconds: number
  completedAt: string
  workspace?: { name: string; chapter?: { name: string; subject?: { name: string; color: string } } }
}

interface AppState {
  // Auth
  currentUser: { id: string; email: string; name: string } | null
  setCurrentUser: (user: { id: string; email: string; name: string } | null) => void

  // Navigation
  currentView: AppView
  navigate: (view: AppView) => void
  goBack: () => void
  viewHistory: AppView[]

  // Tool panel
  activeTool: ActiveTool
  setActiveTool: (tool: ActiveTool) => void
  toggleTool: (tool: ActiveTool) => void

  // Practice mode state
  practiceTimer: number | null
  isTimerRunning: boolean
  currentQuestionIndex: number
  flaggedQuestions: Set<string>
  questionTimeMs: Record<string, number>
  setPracticeTimer: (seconds: number | null) => void
  setIsTimerRunning: (running: boolean) => void
  setCurrentQuestionIndex: (index: number) => void
  toggleFlagQuestion: (questionId: string) => void
  setQuestionTime: (questionId: string, ms: number) => void
  resetPracticeState: () => void

  // Scratchpad
  scratchpadContent: string
  setScratchpadContent: (content: string) => void

  // Exam history
  examAttempts: ExamAttemptSummary[]
  setExamAttempts: (attempts: ExamAttemptSummary[]) => void
}

export const useAppStore = create<AppState>((set, get) => ({
  // Auth
  currentUser: null,
  setCurrentUser: (user) => set({ currentUser: user }),

  // Navigation
  currentView: { type: 'login' },
  viewHistory: [],
  navigate: (view) => {
    const { currentView, viewHistory } = get()
    set({
      currentView: view,
      viewHistory: [...viewHistory, currentView],
    })
  },
  goBack: () => {
    const { viewHistory } = get()
    if (viewHistory.length > 0) {
      const newHistory = [...viewHistory]
      const previousView = newHistory.pop()!
      set({ currentView: previousView, viewHistory: newHistory })
    }
  },

  // Tool panel
  activeTool: 'none',
  setActiveTool: (tool) => set({ activeTool: tool }),
  toggleTool: (tool) => {
    const { activeTool } = get()
    set({ activeTool: activeTool === tool ? 'none' : tool })
  },

  // Practice mode state
  practiceTimer: null,
  isTimerRunning: false,
  currentQuestionIndex: 0,
  flaggedQuestions: new Set<string>(),
  questionTimeMs: {},
  setPracticeTimer: (seconds) => set({ practiceTimer: seconds }),
  setIsTimerRunning: (running) => set({ isTimerRunning: running }),
  setCurrentQuestionIndex: (index) => set({ currentQuestionIndex: index }),
  toggleFlagQuestion: (questionId) => {
    const { flaggedQuestions } = get()
    const newSet = new Set(flaggedQuestions)
    if (newSet.has(questionId)) {
      newSet.delete(questionId)
    } else {
      newSet.add(questionId)
    }
    set({ flaggedQuestions: newSet })
  },
  setQuestionTime: (questionId, ms) => {
    const { questionTimeMs } = get()
    set({ questionTimeMs: { ...questionTimeMs, [questionId]: ms } })
  },
  resetPracticeState: () =>
    set({
      practiceTimer: null,
      isTimerRunning: false,
      currentQuestionIndex: 0,
      flaggedQuestions: new Set<string>(),
      questionTimeMs: {},
    }),

  // Scratchpad
  scratchpadContent: '',
  setScratchpadContent: (content) => set({ scratchpadContent: content }),

  // Exam history
  examAttempts: [],
  setExamAttempts: (attempts) => set({ examAttempts: attempts }),
}))
