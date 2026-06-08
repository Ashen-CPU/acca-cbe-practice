import { create } from 'zustand'

// View types for navigation
export type AppView = 
  | { type: 'login' }
  | { type: 'dashboard' }
  | { type: 'subject'; subjectId: string }
  | { type: 'chapter'; subjectId: string; chapterId: string }
  | { type: 'workspace'; subjectId: string; chapterId: string; workspaceId: string }

// Tool panel state
export type ActiveTool = 'none' | 'calculator' | 'scratchpad' | 'spreadsheet' | 'wordprocessor'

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
  setPracticeTimer: (seconds: number | null) => void
  setIsTimerRunning: (running: boolean) => void
  setCurrentQuestionIndex: (index: number) => void
  toggleFlagQuestion: (questionId: string) => void
  resetPracticeState: () => void

  // Scratchpad
  scratchpadContent: string
  setScratchpadContent: (content: string) => void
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
  resetPracticeState: () =>
    set({
      practiceTimer: null,
      isTimerRunning: false,
      currentQuestionIndex: 0,
      flaggedQuestions: new Set<string>(),
    }),

  // Scratchpad
  scratchpadContent: '',
  setScratchpadContent: (content) => set({ scratchpadContent: content }),
}))
