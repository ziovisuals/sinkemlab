import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/src/lib/db'

type RouteParams = { params: Promise<{ id: string }> }

const ALLOWED_FIELDS = [
  'orderDate', 'clientName', 'description', 'price', 'deliveryFee',
  'firstPayment', 'firstPaymentMethod', 'remaining', 'balancePaid',
  'balancePaymentMethod', 'status', 'total', 'notes', 'month', 'year',
  'parts', 'shape',
  // Cancellation fields
  'cancellationReason', 'cancellationDate', 'depositKept', 'refundAmount',
  'refundDate', 'refundMethod',
]

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const body = await request.json()

    // Only allow whitelisted fields
    const data: Record<string, unknown> = {}
    for (const key of ALLOWED_FIELDS) {
      if (key in body) {
        data[key] = body[key]
      }
    }

    const order = await prisma.order.update({
      where: { id: parseInt(id) },
      data,
    })

    return NextResponse.json(order)
  } catch (error) {
    console.error('Failed to update order:', error)
    return NextResponse.json(
      { error: 'Failed to update order' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params

    await prisma.order.delete({
      where: { id: parseInt(id) },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to delete order:', error)
    return NextResponse.json(
      { error: 'Failed to delete order' },
      { status: 500 }
    )
  }
}
