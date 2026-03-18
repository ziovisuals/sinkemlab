import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/src/lib/db'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const orderId = parseInt(id)

  try {
    let items = await prisma.orderChecklist.findMany({
      where: { orderId },
      orderBy: { orderPosition: 'asc' },
    })

    // If no checklist exists for this order, create from template
    if (items.length === 0) {
      const templates = await prisma.checklistTemplate.findMany({
        orderBy: { position: 'asc' },
      })
      if (templates.length > 0) {
        for (const t of templates) {
          await prisma.orderChecklist.create({
            data: {
              orderId,
              step: t.step,
              orderPosition: t.position,
            },
          })
        }
        items = await prisma.orderChecklist.findMany({
          where: { orderId },
          orderBy: { orderPosition: 'asc' },
        })
      }
    }

    return NextResponse.json(items)
  } catch (error) {
    console.error('Failed to fetch checklist:', error)
    return NextResponse.json({ error: 'Failed to fetch checklist' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: _orderId } = await params
  const body = await request.json()
  const { checklistItemId, completed } = body

  try {
    const item = await prisma.orderChecklist.update({
      where: { id: checklistItemId },
      data: {
        completed,
        completedAt: completed ? new Date().toISOString() : null,
      },
    })
    return NextResponse.json(item)
  } catch (error) {
    console.error('Failed to update checklist:', error)
    return NextResponse.json({ error: 'Failed to update checklist' }, { status: 500 })
  }
}
