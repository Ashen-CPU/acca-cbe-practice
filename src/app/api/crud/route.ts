import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

// ─── POST — Create operations ────────────────────────────────────────────────

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { action, data } = body

    if (!action || !data) {
      return NextResponse.json(
        { error: 'action and data are required' },
        { status: 400 }
      )
    }

    switch (action) {
      case 'createSubject': {
        const { userId, name, description, color, icon } = data
        if (!userId || !name) {
          console.error('[CRUD createSubject] Missing userId or name:', { userId, name })
          return NextResponse.json(
            { error: 'userId and name are required' },
            { status: 400 }
          )
        }
        console.log('[CRUD createSubject] Creating subject:', { userId, name, color, icon })

        // Verify user exists before creating subject
        const user = await db.user.findUnique({ where: { id: userId } })
        if (!user) {
          console.error('[CRUD createSubject] User not found:', userId)
          return NextResponse.json(
            { error: `User not found (id: ${userId}). The database may need to be seeded.` },
            { status: 404 }
          )
        }

        const subject = await db.subject.create({
          data: {
            userId,
            name,
            ...(description !== undefined && { description }),
            ...(color !== undefined && { color }),
            ...(icon !== undefined && { icon }),
          },
        })
        console.log('[CRUD createSubject] Created:', subject.id)
        return NextResponse.json(subject, { status: 201 })
      }

      case 'createChapter': {
        const { subjectId, name, description } = data
        if (!subjectId || !name) {
          return NextResponse.json(
            { error: 'subjectId and name are required' },
            { status: 400 }
          )
        }
        const chapter = await db.chapter.create({
          data: {
            subjectId,
            name,
            ...(description !== undefined && { description }),
          },
        })
        return NextResponse.json(chapter, { status: 201 })
      }

      case 'createWorkspace': {
        const { chapterId, name, type, description, timeLimit } = data
        if (!chapterId || !name || !type) {
          return NextResponse.json(
            { error: 'chapterId, name, and type are required' },
            { status: 400 }
          )
        }
        const workspace = await db.workspace.create({
          data: {
            chapterId,
            name,
            type,
            ...(description !== undefined && { description }),
            ...(timeLimit !== undefined && { timeLimit }),
          },
        })
        return NextResponse.json(workspace, { status: 201 })
      }

      case 'createQuestion': {
        const { workspaceId, section, type, text, caseContent, correctAnswer, explanation, points, order, options } = data
        if (!workspaceId || !text) {
          return NextResponse.json(
            { error: 'workspaceId and text are required' },
            { status: 400 }
          )
        }
        const question = await db.question.create({
          data: {
            workspaceId,
            section: section || 'A',
            type: type || 'MCQ',
            text,
            ...(caseContent !== undefined && { caseContent }),
            ...(correctAnswer !== undefined && { correctAnswer }),
            ...(explanation !== undefined && { explanation }),
            points: points || 2,
            order: order || 0,
          },
        })
        if (options && Array.isArray(options) && options.length > 0) {
          await db.questionOption.createMany({
            data: options.map((opt: { text: string; label: string; isCorrect: boolean; order: number }) => ({
              questionId: question.id,
              text: opt.text,
              label: opt.label,
              isCorrect: opt.isCorrect || false,
              order: opt.order || 0,
            })),
          })
        }
        // Create initial answer record
        await db.answer.create({ data: { questionId: question.id } })
        return NextResponse.json(question, { status: 201 })
      }

      default:
        return NextResponse.json(
          { error: `Unknown create action: ${action}` },
          { status: 400 }
        )
    }
  } catch (error) {
    console.error('CRUD create error:', error)
    const message = error instanceof Error ? error.message : 'Failed to create record'
    return NextResponse.json(
      { error: message, detail: String(error) },
      { status: 500 }
    )
  }
}

// ─── PUT — Update operations ─────────────────────────────────────────────────

export async function PUT(request: Request) {
  try {
    const body = await request.json()
    const { action, data } = body

    if (!action || !data) {
      return NextResponse.json(
        { error: 'action and data are required' },
        { status: 400 }
      )
    }

    switch (action) {
      case 'updateSubject': {
        const { id, name, description, color, icon } = data
        if (!id) {
          return NextResponse.json(
            { error: 'id is required' },
            { status: 400 }
          )
        }
        const subject = await db.subject.update({
          where: { id },
          data: {
            ...(name !== undefined && { name }),
            ...(description !== undefined && { description }),
            ...(color !== undefined && { color }),
            ...(icon !== undefined && { icon }),
          },
        })
        return NextResponse.json(subject)
      }

      case 'updateChapter': {
        const { id, name, description } = data
        if (!id) {
          return NextResponse.json(
            { error: 'id is required' },
            { status: 400 }
          )
        }
        const chapter = await db.chapter.update({
          where: { id },
          data: {
            ...(name !== undefined && { name }),
            ...(description !== undefined && { description }),
          },
        })
        return NextResponse.json(chapter)
      }

      case 'updateWorkspace': {
        const { id, name, description, timeLimit } = data
        if (!id) {
          return NextResponse.json(
            { error: 'id is required' },
            { status: 400 }
          )
        }
        const workspace = await db.workspace.update({
          where: { id },
          data: {
            ...(name !== undefined && { name }),
            ...(description !== undefined && { description }),
            ...(timeLimit !== undefined && { timeLimit }),
          },
        })
        return NextResponse.json(workspace)
      }

      default:
        return NextResponse.json(
          { error: `Unknown update action: ${action}` },
          { status: 400 }
        )
    }
  } catch (error) {
    console.error('CRUD update error:', error)
    return NextResponse.json(
      { error: 'Failed to update record' },
      { status: 500 }
    )
  }
}

// ─── DELETE — Delete operations ──────────────────────────────────────────────

export async function DELETE(request: Request) {
  try {
    const body = await request.json()
    const { action, data } = body

    if (!action || !data) {
      return NextResponse.json(
        { error: 'action and data are required' },
        { status: 400 }
      )
    }

    switch (action) {
      case 'deleteSubject': {
        const { id } = data
        if (!id) {
          return NextResponse.json(
            { error: 'id is required' },
            { status: 400 }
          )
        }
        const subject = await db.subject.delete({ where: { id } })
        return NextResponse.json(subject)
      }

      case 'deleteChapter': {
        const { id } = data
        if (!id) {
          return NextResponse.json(
            { error: 'id is required' },
            { status: 400 }
          )
        }
        const chapter = await db.chapter.delete({ where: { id } })
        return NextResponse.json(chapter)
      }

      case 'deleteWorkspace': {
        const { id } = data
        if (!id) {
          return NextResponse.json(
            { error: 'id is required' },
            { status: 400 }
          )
        }
        const workspace = await db.workspace.delete({ where: { id } })
        return NextResponse.json(workspace)
      }

      default:
        return NextResponse.json(
          { error: `Unknown delete action: ${action}` },
          { status: 400 }
        )
    }
  } catch (error) {
    console.error('CRUD delete error:', error)
    return NextResponse.json(
      { error: 'Failed to delete record' },
      { status: 500 }
    )
  }
}
