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

    const distributions = await prisma.moneyDistribution.findMany({
      where: { year },
      orderBy: [{ month: 'asc' }, { category: 'asc' }],
    })

    return NextResponse.json(distributions)
  } catch (error) {
    console.error('Failed to fetch distributions:', error)
    return NextResponse.json(
      { error: 'Failed to fetch distributions' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: {
      month: number
      year: number
      category: string
      percentage: number
      amount: number
      actualAmount?: number
    } = await request.json()

    const distribution = await prisma.moneyDistribution.upsert({
      where: {
        month_year_category: {
          month: body.month,
          year: body.year,
          category: body.category,
        },
      },
      update: {
        percentage: body.percentage,
        amount: body.amount,
        actualAmount: body.actualAmount ?? null,
      },
      create: {
        month: body.month,
        year: body.year,
        category: body.category,
        percentage: body.percentage,
        amount: body.amount,
        actualAmount: body.actualAmount ?? null,
      },
    })

    return NextResponse.json(distribution, { status: 201 })
  } catch (error) {
    console.error('Failed to create/update distribution:', error)
    return NextResponse.json(
      { error: 'Failed to create/update distribution' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body: {
      month: number
      year: number
      category: string
      actualAmount: number
    } = await request.json()

    const distribution = await prisma.moneyDistribution.upsert({
      where: {
        month_year_category: {
          month: body.month,
          year: body.year,
          category: body.category,
        },
      },
      update: {
        actualAmount: body.actualAmount,
      },
      create: {
        month: body.month,
        year: body.year,
        category: body.category,
        percentage: 0,
        amount: 0,
        actualAmount: body.actualAmount,
      },
    })

    return NextResponse.json(distribution)
  } catch (error) {
    console.error('Failed to update distribution:', error)
    return NextResponse.json(
      { error: 'Failed to update distribution' },
      { status: 500 }
    )
  }
}
