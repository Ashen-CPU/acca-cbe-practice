import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { workspaceId, scratchpadContent, spreadsheetData, wordDocContent, timerSeconds, isTimerRunning, currentQuestionIndex, practiceCompleted } = body

    const existing = await db.workspaceState.findUnique({ where: { workspaceId } })

    if (existing) {
      const updated = await db.workspaceState.update({
        where: { workspaceId },
        data: {
          ...(scratchpadContent !== undefined && { scratchpadContent }),
          ...(spreadsheetData !== undefined && { spreadsheetData: typeof spreadsheetData === 'string' ? spreadsheetData : JSON.stringify(spreadsheetData) }),
          ...(wordDocContent !== undefined && { wordDocContent }),
          ...(timerSeconds !== undefined && { timerSeconds }),
          ...(isTimerRunning !== undefined && { isTimerRunning }),
          ...(currentQuestionIndex !== undefined && { currentQuestionIndex }),
          ...(practiceCompleted !== undefined && { practiceCompleted }),
          lastAccessedAt: new Date(),
        },
      })
      return NextResponse.json(updated)
    } else {
      const state = await db.workspaceState.create({
        data: {
          workspaceId,
          scratchpadContent: scratchpadContent ?? '',
          spreadsheetData: typeof spreadsheetData === 'string' ? spreadsheetData : JSON.stringify(spreadsheetData ?? {}),
          wordDocContent: wordDocContent ?? '',
          timerSeconds,
          isTimerRunning: isTimerRunning ?? false,
          currentQuestionIndex: currentQuestionIndex ?? 0,
          practiceCompleted: practiceCompleted ?? false,
        },
      })
      return NextResponse.json(state)
    }
  } catch (error) {
    console.error('State save error:', error)
    return NextResponse.json({ error: 'Failed to save workspace state' }, { status: 500 })
  }
}
