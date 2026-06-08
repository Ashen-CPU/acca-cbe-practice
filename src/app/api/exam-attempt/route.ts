import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

// ─── POST — Record a new exam attempt ────────────────────────────────────────

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const {
      workspaceId,
      userId,
      score,
      totalPoints,
      percentage,
      correctCount,
      wrongCount,
      skippedCount,
      timeTakenSeconds,
      answers,
    } = body

    if (!workspaceId || !userId) {
      return NextResponse.json(
        { error: 'workspaceId and userId are required' },
        { status: 400 }
      )
    }

    if (!Array.isArray(answers)) {
      return NextResponse.json(
        { error: 'answers must be an array' },
        { status: 400 }
      )
    }

    // 1. Create the ExamAttempt record
    const attempt = await db.examAttempt.create({
      data: {
        workspaceId,
        userId,
        score: score ?? 0,
        totalPoints: totalPoints ?? 0,
        percentage: percentage ?? 0,
        correctCount: correctCount ?? 0,
        wrongCount: wrongCount ?? 0,
        skippedCount: skippedCount ?? 0,
        timeTakenSeconds: timeTakenSeconds ?? 0,
        answers: {
          create: answers.map((a: {
            questionId: string
            selectedOptionId?: string | null
            isFlagged?: boolean
            isSkipped?: boolean
            timeSpentMs?: number
          }) => ({
            questionId: a.questionId,
            selectedOptionId: a.selectedOptionId ?? null,
            isFlagged: a.isFlagged ?? false,
            isSkipped: a.isSkipped ?? false,
            timeSpentMs: a.timeSpentMs ?? 0,
          })),
        },
      },
      include: { answers: true },
    })

    // 2. Fetch workspace to get timeLimit for the state reset
    const workspace = await db.workspace.findUnique({
      where: { id: workspaceId },
      select: { timeLimit: true },
    })

    // 3. Reset the workspace's WorkspaceState
    await db.workspaceState.upsert({
      where: { workspaceId },
      update: {
        practiceCompleted: false,
        timerSeconds: workspace?.timeLimit ?? 2700,
        isTimerRunning: false,
        currentQuestionIndex: 0,
        lastAccessedAt: new Date(),
      },
      create: {
        workspaceId,
        practiceCompleted: false,
        timerSeconds: workspace?.timeLimit ?? 2700,
        isTimerRunning: false,
        currentQuestionIndex: 0,
      },
    })

    // 4. Delete any existing non-attempt answers (attemptId is null)
    //    for questions that belong to this workspace
    await db.answer.deleteMany({
      where: {
        attemptId: null,
        question: { workspaceId },
      },
    })

    return NextResponse.json(attempt, { status: 201 })
  } catch (error) {
    console.error('Exam attempt create error:', error)
    return NextResponse.json(
      { error: 'Failed to record exam attempt' },
      { status: 500 }
    )
  }
}

// ─── GET — Retrieve exam attempts ────────────────────────────────────────────

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const workspaceId = searchParams.get('workspaceId')
    const userId = searchParams.get('userId')

    if (workspaceId) {
      // Get exam attempts for a specific workspace
      const attempts = await db.examAttempt.findMany({
        where: { workspaceId },
        include: { answers: true },
        orderBy: { completedAt: 'desc' },
      })
      return NextResponse.json(attempts)
    }

    if (userId) {
      // Get all exam attempts for a user across all workspaces
      const attempts = await db.examAttempt.findMany({
        where: { userId },
        include: {
          workspace: {
            include: {
              chapter: true,
            },
          },
        },
        orderBy: { completedAt: 'desc' },
      })
      return NextResponse.json(attempts)
    }

    return NextResponse.json(
      { error: 'workspaceId or userId query parameter is required' },
      { status: 400 }
    )
  } catch (error) {
    console.error('Exam attempt fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch exam attempts' },
      { status: 500 }
    )
  }
}
