import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET() {
  try {
    const user = await db.user.findFirst()
    if (!user) {
      console.error('[Dashboard API] No user found in database — needs seeding')
      return NextResponse.json({ error: 'No user found. Please seed the database first.' }, { status: 404 })
    }

    const subjects = await db.subject.findMany({
      where: { userId: user.id },
      include: {
        chapters: {
          include: {
            workspaces: true,
          },
          orderBy: { order: 'asc' },
        },
      },
      orderBy: { order: 'asc' },
    })

    console.log(`[Dashboard API] Returning user ${user.id} with ${subjects.length} subjects`)
    return NextResponse.json({ user, subjects })
  } catch (error) {
    console.error('[Dashboard API] Error:', error)
    const message = error instanceof Error ? error.message : 'Failed to fetch dashboard data'
    return NextResponse.json({ error: message, detail: String(error) }, { status: 500 })
  }
}
