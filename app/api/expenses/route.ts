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

    const expenses = await prisma.expense.findMany({
      where,
      orderBy: { expenseDate: 'desc' },
    })

    return NextResponse.json(expenses)
  } catch (error) {
    console.error('Failed to fetch expenses:', error)
    return NextResponse.json(
      { error: 'Failed to fetch expenses' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const expense = await prisma.expense.create({
      data: {
        expenseDate: body.expenseDate,
        store: body.store ?? '',
        item: body.item ?? '',
        paymentMethod: body.paymentMethod ?? '',
        amount: body.amount ?? 0,
        reimbursed: body.reimbursed ?? false,
        month: body.month,
        year: body.year,
      },
    })

    return NextResponse.json(expense, { status: 201 })
  } catch (error) {
    console.error('Failed to create expense:', error)
    return NextResponse.json(
      { error: 'Failed to create expense' },
      { status: 500 }
    )
  }
}
