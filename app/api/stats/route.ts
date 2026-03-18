import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/src/lib/db'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const yearParam = searchParams.get('year')

    if (!yearParam) {
      return NextResponse.json(
        { error: 'year parameter is required' },
        { status: 400 }
      )
    }

    const year = parseInt(yearParam)

    const months = Array.from({ length: 12 }, (_, i) => i + 1)

    const monthlySummaries = await Promise.all(
      months.map(async (month) => {
        const orders = await prisma.order.findMany({
          where: { year, month },
        })

        const expenses = await prisma.expense.findMany({
          where: { year, month },
        })

        const orderCount = orders.filter((o) => o.status !== 'X').length
        const revenue = orders.reduce((sum, o) => sum + o.total, 0)
        const expenseTotal = expenses
          .filter((e) => !e.reimbursed)
          .reduce((sum, e) => sum + e.amount, 0)
        const profit = revenue - expenseTotal

        return {
          month,
          orderCount,
          revenue: Math.round(revenue * 100) / 100,
          expenses: Math.round(expenseTotal * 100) / 100,
          profit: Math.round(profit * 100) / 100,
        }
      })
    )

    return NextResponse.json(monthlySummaries)
  } catch (error) {
    console.error('Failed to fetch stats:', error)
    return NextResponse.json(
      { error: 'Failed to fetch stats' },
      { status: 500 }
    )
  }
}
