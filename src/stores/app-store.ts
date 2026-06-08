'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type AppView =
  | { type: 'login' }
  | { type: 'dashboard' }
  | { type: 'subject'; subjectId: string }
  | { type: 'workspace'; subjectId: string; chapterId: string; workspaceId: string }
  | { type: 'history'; workspaceId: string }
  | { type: 'hashtag'; tagName: string }

export type ActiveTool = 'none' | 'calculator' | 'scratchpad' | 'spreadsheet' | 'wordprocessor'

export type HighlightColor = 'yellow' | 'rose' | 'sky'
export type AnnotationMode = 'none' | 'highlight-yellow' | 'highlight-rose' | 'highlight-sky' | 'strikethrough' | 'eraser'

export type QuestionStatus = 'unanswered' | 'answered' | 'flagged' | 'current'

export interface ExamAttemptSummary {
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

export interface Highlight {
  id: string
  text: string
  color: HighlightColor
  questionId: string
  startOffset: number
  endOffset: number
}

export interface BadgeData {
  type: string
  name: string
  earnedAt: string
}

export interface StudyDay {
  date: string // YYYY-MM-DD
  questionsAttempted: number
  timeSpent: number // seconds
  xpEarned: number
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

  // Spreadsheet
  spreadsheetData: Record<string, string>
  setSpreadsheetData: (data: Record<string, string>) => void

  // Word Processor
  wordDocContent: string
  setWordDocContent: (content: string) => void

  // Exam history
  examAttempts: ExamAttemptSummary[]
  setExamAttempts: (attempts: ExamAttemptSummary[]) => void

  // Annotation mode (highlight/strikethrough)
  annotationMode: AnnotationMode
  setAnnotationMode: (mode: AnnotationMode) => void
  highlights: Highlight[]
  addHighlight: (highlight: Omit<Highlight, 'id'>) => void
  removeHighlight: (id: string) => void
  strikethroughs: Record<string, number[]> // questionId -> character offsets
  addStrikethrough: (questionId: string, start: number, end: number) => void

  // Navigator overlay
  navigatorOpen: boolean
  setNavigatorOpen: (open: boolean) => void

  // Calculator mode
  calculatorMode: 'standard' | 'scientific'
  toggleCalculatorMode: () => void

  // XP & Levels
  xp: number
  level: number
  addXP: (amount: number) => void
  levelThresholds: number[]

  // Streak
  streak: number
  longestStreak: number
  lastStudyDate: string | null
  updateStreak: () => void

  // Badges
  badges: BadgeData[]
  addBadge: (badge: BadgeData) => void

  // Study heatmap
  studyDays: Record<string, StudyDay>
  recordStudyDay: (date: string, questions: number, timeSpent: number, xp: number) => void

  // Hashtags
  recentTags: string[]
  addRecentTag: (tag: string) => void

  // Auto-save indicator
  lastSaved: number | null
  setLastSaved: (ts: number) => void

  // Confetti
  showConfetti: boolean
  setShowConfetti: (show: boolean) => void
}

const LEVEL_THRESHOLDS = [
  0,     // Level 1: Trainee
  100,   // Level 2
  300,   // Level 3
  600,   // Level 4
  1000,  // Level 5: Associate
  1500,  // Level 6
  2100,  // Level 7
  2800,  // Level 8
  3600,  // Level 9
  4500,  // Level 10: Qualified
  5500,  // Level 11
  6600,  // Level 12
  7800,  // Level 13
  9100,  // Level 14
  10500, // Level 15: Fellow
]

export const ACCA_RANKS: Record<number, string> = {
  1: 'Trainee',
  2: 'Trainee II',
  3: 'Trainee III',
  4: 'Junior Associate',
  5: 'Associate',
  6: 'Associate II',
  7: 'Associate III',
  8: 'Senior Associate',
  9: 'Senior Associate II',
  10: 'Qualified',
  11: 'Qualified II',
  12: 'Qualified III',
  13: 'Senior Qualified',
  14: 'Senior Qualified II',
  15: 'Fellow',
}

function getLevelFromXP(xp: number): number {
  for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (xp >= LEVEL_THRESHOLDS[i]) return i + 1
  }
  return 1
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Auth
      currentUser: null,
      setCurrentUser: (user) => set({ currentUser: user }),

      // Navigation
      currentView: { type: 'dashboard' },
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
          annotationMode: 'none',
          navigatorOpen: false,
        }),

      // Scratchpad
      scratchpadContent: '',
      setScratchpadContent: (content) => set({ scratchpadContent: content }),

      // Spreadsheet
      spreadsheetData: {},
      setSpreadsheetData: (data) => set({ spreadsheetData: data }),

      // Word Processor
      wordDocContent: '',
      setWordDocContent: (content) => set({ wordDocContent: content }),

      // Exam history
      examAttempts: [],
      setExamAttempts: (attempts) => set({ examAttempts: attempts }),

      // Annotation mode
      annotationMode: 'none',
      setAnnotationMode: (mode) => set({ annotationMode: mode }),
      highlights: [],
      addHighlight: (highlight) => {
        const { highlights } = get()
        set({ highlights: [...highlights, { ...highlight, id: crypto.randomUUID() }] })
      },
      removeHighlight: (id) => {
        const { highlights } = get()
        set({ highlights: highlights.filter(h => h.id !== id) })
      },
      strikethroughs: {},
      addStrikethrough: (questionId, start, end) => {
        const { strikethroughs } = get()
        const existing = strikethroughs[questionId] || []
        set({ strikethroughs: { ...strikethroughs, [questionId]: [...existing, start, end] } })
      },

      // Navigator overlay
      navigatorOpen: false,
      setNavigatorOpen: (open) => set({ navigatorOpen: open }),

      // Calculator mode
      calculatorMode: 'standard',
      toggleCalculatorMode: () => {
        const { calculatorMode } = get()
        set({ calculatorMode: calculatorMode === 'standard' ? 'scientific' : 'standard' })
      },

      // XP & Levels
      xp: 0,
      level: 1,
      addXP: (amount) => {
        const { xp } = get()
        const newXP = xp + amount
        const newLevel = getLevelFromXP(newXP)
        set({ xp: newXP, level: newLevel })
      },
      levelThresholds: LEVEL_THRESHOLDS,

      // Streak
      streak: 0,
      longestStreak: 0,
      lastStudyDate: null,
      updateStreak: () => {
        const { lastStudyDate, streak, longestStreak } = get()
        const today = new Date().toISOString().split('T')[0]
        if (lastStudyDate === today) return // Already studied today
        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0]
        const newStreak = lastStudyDate === yesterday ? streak + 1 : 1
        set({
          streak: newStreak,
          longestStreak: Math.max(longestStreak, newStreak),
          lastStudyDate: today,
        })
      },

      // Badges
      badges: [],
      addBadge: (badge) => {
        const { badges } = get()
        if (!badges.find(b => b.type === badge.type)) {
          set({ badges: [...badges, badge] })
        }
      },

      // Study heatmap
      studyDays: {},
      recordStudyDay: (date, questions, timeSpent, xp) => {
        const { studyDays } = get()
        const existing = studyDays[date]
        if (existing) {
          set({
            studyDays: {
              ...studyDays,
              [date]: {
                date,
                questionsAttempted: existing.questionsAttempted + questions,
                timeSpent: existing.timeSpent + timeSpent,
                xpEarned: existing.xpEarned + xp,
              },
            },
          })
        } else {
          set({
            studyDays: {
              ...studyDays,
              [date]: { date, questionsAttempted: questions, timeSpent, xpEarned: xp },
            },
          })
        }
      },

      // Hashtags
      recentTags: [],
      addRecentTag: (tag) => {
        const { recentTags } = get()
        const filtered = recentTags.filter(t => t !== tag)
        set({ recentTags: [tag, ...filtered].slice(0, 20) })
      },

      // Auto-save indicator
      lastSaved: null,
      setLastSaved: (ts) => set({ lastSaved: ts }),

      // Confetti
      showConfetti: false,
      setShowConfetti: (show) => set({ showConfetti: show }),
    }),
    {
      name: 'acca-cbe-storage',
      partialize: (state) => ({
        currentUser: state.currentUser,
        xp: state.xp,
        level: state.level,
        streak: state.streak,
        longestStreak: state.longestStreak,
        lastStudyDate: state.lastStudyDate,
        badges: state.badges,
        studyDays: state.studyDays,
        recentTags: state.recentTags,
        scratchpadContent: state.scratchpadContent,
        spreadsheetData: state.spreadsheetData,
        wordDocContent: state.wordDocContent,
        highlights: state.highlights,
      }),
    }
  )
)
