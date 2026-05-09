import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/src/lib/db'

type CategoryInput = {
  id?: number
  name: string
  percentage: number
  order: number
  amountType?: 'PCT' | 'FIXED'
  fixedAmount?: number | null
  scope?: 'ALL' | 'MONTH'
  scopeMonth?: number | null
  scopeYear?: number | null
}

function normalizeCategoryFields(c: CategoryInput) {
  const amountType = c.amountType === 'FIXED' ? 'FIXED' : 'PCT'
  const scope = c.scope === 'MONTH' ? 'MONTH' : 'ALL'
  return {
    name: c.name,
    percentage: amountType === 'PCT' ? Number(c.percentage) || 0 : 0,
    order: c.order ?? 0,
    amountType,
    fixedAmount: amountType === 'FIXED' ? (Number(c.fixedAmount) || 0) : null,
    scope,
    scopeMonth: scope === 'MONTH' ? (c.scopeMonth ?? null) : null,
    scopeYear: scope === 'MONTH' ? (c.scopeYear ?? null) : null,
  }
}

export async function GET() {
  try {
    const categories = await prisma.distributionCategory.findMany({
      orderBy: { order: 'asc' },
    })
    return NextResponse.json(categories)
  } catch (error) {
    console.error('Failed to fetch categories:', error)
    return NextResponse.json(
      { error: 'Failed to fetch categories' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as CategoryInput
    const category = await prisma.distributionCategory.create({
      data: normalizeCategoryFields(body),
    })
    return NextResponse.json(category, { status: 201 })
  } catch (error) {
    console.error('Failed to create category:', error)
    return NextResponse.json(
      { error: 'Failed to create category' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body: CategoryInput[] = await request.json()

    // PUT replaces the full set: delete categories not in the body, upsert the rest.
    const incomingIds = body.map(c => c.id).filter((id): id is number => typeof id === 'number' && id > 0)

    await prisma.$transaction([
      prisma.distributionCategory.deleteMany({
        where: incomingIds.length > 0 ? { NOT: { id: { in: incomingIds } } } : {},
      }),
      ...body.map((cat) => {
        const data = normalizeCategoryFields(cat)
        return prisma.distributionCategory.upsert({
          where: { id: cat.id && cat.id > 0 ? cat.id : -1 },
          update: data,
          create: data,
        })
      }),
    ])

    const results = await prisma.distributionCategory.findMany({ orderBy: { order: 'asc' } })
    return NextResponse.json(results)
  } catch (error) {
    console.error('Failed to update categories:', error)
    return NextResponse.json(
      { error: 'Failed to update categories' },
      { status: 500 }
    )
  }
}
