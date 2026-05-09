import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/src/lib/db'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const month = searchParams.get('month')
    const year = searchParams.get('year')

    const where: Record<string, number> = {}
    if (month) where.month = parseInt(month)
    if (year) where.year = parseInt(year)

    const orders = await prisma.order.findMany({
      where,
      orderBy: { orderDate: 'asc' },
    })

    return NextResponse.json(orders)
  } catch (error) {
    console.error('Failed to fetch orders:', error)
    return NextResponse.json(
      { error: 'Failed to fetch orders' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const order = await prisma.order.create({
      data: {
        orderDate: body.orderDate,
        clientName: body.clientName,
        description: body.description ?? '',
        price: body.price ?? 0,
        deliveryFee: body.deliveryFee ?? 0,
        firstPayment: body.firstPayment ?? 0,
        firstPaymentMethod: body.firstPaymentMethod ?? 'X',
        remaining: body.remaining ?? 0,
        balancePaid: body.balancePaid ?? false,
        balancePaymentMethod: body.balancePaymentMethod ?? 'X',
        status: body.status ?? 'A faire',
        total: body.total ?? 0,
        notes: body.notes ?? '',
        month: body.month,
        year: body.year,
        parts: body.parts ?? null,
        shape: body.shape ?? null,
      },
    })

    return NextResponse.json(order, { status: 201 })
  } catch (error) {
    console.error('Failed to create order:', error)
    return NextResponse.json(
      { error: 'Failed to create order' },
      { status: 500 }
    )
  }
}
