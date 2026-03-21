import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/src/lib/db'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params
    const clientId = parseInt(id)

    const client = await prisma.client.findUnique({
      where: { id: clientId },
    })

    if (!client) {
      return NextResponse.json(
        { error: 'Client not found' },
        { status: 404 }
      )
    }

    const orders = await prisma.order.findMany({
      where: { clientId },
      orderBy: { orderDate: 'desc' },
    })

    const validOrders = orders.filter(o => o.status !== 'Annulé' && o.status !== 'X')
    const totalSpent = validOrders.reduce((s, o) => s + o.total, 0)
    const averageBasket = validOrders.length > 0 ? totalSpent / validOrders.length : 0

    return NextResponse.json({
      ...client,
      aliases: JSON.parse(client.aliases || '[]'),
      orders,
      totalSpent,
      averageBasket,
      orderCount: validOrders.length,
    })
  } catch (error) {
    console.error('Failed to fetch client:', error)
    return NextResponse.json(
      { error: 'Failed to fetch client' },
      { status: 500 }
    )
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params
    const clientId = parseInt(id)
    const body = await request.json()

    const existing = await prisma.client.findUnique({
      where: { id: clientId },
    })

    if (!existing) {
      return NextResponse.json(
        { error: 'Client not found' },
        { status: 404 }
      )
    }

    const data: Record<string, unknown> = {}
    if (body.name !== undefined) data.name = body.name.trim()
    if (body.aliases !== undefined) data.aliases = JSON.stringify(body.aliases)
    if (body.phone !== undefined) data.phone = body.phone
    if (body.instagram !== undefined) data.instagram = body.instagram
    if (body.notes !== undefined) data.notes = body.notes

    const client = await prisma.client.update({
      where: { id: clientId },
      data,
    })

    return NextResponse.json({
      ...client,
      aliases: JSON.parse(client.aliases || '[]'),
    })
  } catch (error) {
    console.error('Failed to update client:', error)
    return NextResponse.json(
      { error: 'Failed to update client' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params
    const clientId = parseInt(id)

    const existing = await prisma.client.findUnique({
      where: { id: clientId },
    })

    if (!existing) {
      return NextResponse.json(
        { error: 'Client not found' },
        { status: 404 }
      )
    }

    // Unlink orders from this client (set clientId to null)
    await prisma.order.updateMany({
      where: { clientId },
      data: { clientId: null },
    })

    await prisma.client.delete({
      where: { id: clientId },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to delete client:', error)
    return NextResponse.json(
      { error: 'Failed to delete client' },
      { status: 500 }
    )
  }
}
