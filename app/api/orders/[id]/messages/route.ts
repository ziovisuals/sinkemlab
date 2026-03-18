import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/src/lib/db'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const orderId = parseInt(id)

  try {
    const messages = await prisma.orderMessage.findMany({
      where: { orderId },
      orderBy: { createdAt: 'desc' },
    })

    // Join with template names
    const templateIds = [...new Set(messages.map(m => m.templateId))]
    const templates = templateIds.length > 0
      ? await prisma.messageTemplate.findMany({
          where: { id: { in: templateIds } },
        })
      : []
    const templateMap = new Map(templates.map(t => [t.id, t.name]))

    const messagesWithTemplate = messages.map(m => ({
      ...m,
      templateName: templateMap.get(m.templateId) || 'Inconnu',
    }))

    return NextResponse.json(messagesWithTemplate)
  } catch (error) {
    console.error('Failed to fetch messages:', error)
    return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const orderId = parseInt(id)
  const body = await request.json()
  const { templateId, content, status } = body

  try {
    // If content is provided directly (e.g., marking as sent), just save
    if (content && status) {
      const message = await prisma.orderMessage.create({
        data: {
          orderId,
          templateId,
          content,
          status,
        },
      })
      return NextResponse.json(message)
    }

    // Generate message from template
    const template = await prisma.messageTemplate.findUnique({
      where: { id: templateId },
    })
    if (!template) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
    })
    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    }

    // Format the order date for display
    let formattedDate = order.orderDate
    if (order.orderDate.includes('-')) {
      const parts = order.orderDate.split('-')
      formattedDate = `${parts[2]}/${parts[1]}/${parts[0]}`
    }

    // Replace variables in template
    const generatedContent = template.template
      .replace(/\{clientName\}/g, order.clientName)
      .replace(/\{description\}/g, order.description)
      .replace(/\{orderDate\}/g, formattedDate)
      .replace(/\{total\}/g, String(order.total))
      .replace(/\{firstPayment\}/g, String(order.firstPayment))
      .replace(/\{remaining\}/g, String(order.remaining))
      .replace(/\{price\}/g, String(order.price))
      .replace(/\{deliveryFee\}/g, String(order.deliveryFee))

    // Save the generated message
    const message = await prisma.orderMessage.create({
      data: {
        orderId,
        templateId,
        content: generatedContent,
        status: 'not_sent',
      },
    })

    return NextResponse.json({
      ...message,
      templateName: template.name,
    })
  } catch (error) {
    console.error('Failed to create message:', error)
    return NextResponse.json({ error: 'Failed to create message' }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: _orderId } = await params
  const body = await request.json()
  const { messageId, status, content } = body

  try {
    const updateData: Record<string, string> = {}
    if (status) updateData.status = status
    if (content) updateData.content = content

    const message = await prisma.orderMessage.update({
      where: { id: messageId },
      data: updateData,
    })
    return NextResponse.json(message)
  } catch (error) {
    console.error('Failed to update message:', error)
    return NextResponse.json({ error: 'Failed to update message' }, { status: 500 })
  }
}
