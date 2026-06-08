import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { questionId, selectedOptionId, isFlagged, isSkipped } = body

    const existing = await db.answer.findFirst({ where: { questionId } })

    if (existing) {
      const updated = await db.answer.update({
        where: { id: existing.id },
        data: {
          selectedOptionId: selectedOptionId ?? existing.selectedOptionId,
          isFlagged: isFlagged ?? existing.isFlagged,
          isSkipped: isSkipped ?? existing.isSkipped,
        },
      })
      return NextResponse.json(updated)
    } else {
      const answer = await db.answer.create({
        data: {
          questionId,
          selectedOptionId,
          isFlagged: isFlagged ?? false,
          isSkipped: isSkipped ?? false,
        },
      })
      return NextResponse.json(answer)
    }
  } catch (error) {
    console.error('Answer save error:', error)
    return NextResponse.json({ error: 'Failed to save answer' }, { status: 500 })
  }
}
