import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET() {
  try {
    const user = await db.user.findFirst()
    if (!user) {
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

    return NextResponse.json({ user, subjects })
  } catch (error) {
    console.error('Dashboard error:', error)
    return NextResponse.json({ error: 'Failed to fetch dashboard data' }, { status: 500 })
  }
}
