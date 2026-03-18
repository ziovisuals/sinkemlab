import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/src/lib/db'

export async function GET() {
  try {
    const templates = await prisma.messageTemplate.findMany({
      orderBy: { position: 'asc' },
    })
    return NextResponse.json(templates)
  } catch (error) {
    console.error('Failed to fetch templates:', error)
    return NextResponse.json({ error: 'Failed to fetch templates' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, trigger, template, position } = body

    if (!name || !trigger || !template) {
      return NextResponse.json({ error: 'name, trigger, and template are required' }, { status: 400 })
    }

    const maxPos = await prisma.messageTemplate.aggregate({
      _max: { position: true },
    })
    const newPosition = position ?? ((maxPos._max.position ?? 0) + 1)

    const created = await prisma.messageTemplate.create({
      data: { name, trigger, template, position: newPosition },
    })
    return NextResponse.json(created)
  } catch (error) {
    console.error('Failed to create template:', error)
    return NextResponse.json({ error: 'Failed to create template' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, name, trigger, template, position } = body

    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 })
    }

    const updateData: Record<string, unknown> = {}
    if (name !== undefined) updateData.name = name
    if (trigger !== undefined) updateData.trigger = trigger
    if (template !== undefined) updateData.template = template
    if (position !== undefined) updateData.position = position

    const updated = await prisma.messageTemplate.update({
      where: { id },
      data: updateData,
    })
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Failed to update template:', error)
    return NextResponse.json({ error: 'Failed to update template' }, { status: 500 })
  }
}
