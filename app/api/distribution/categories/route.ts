import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/src/lib/db'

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
    const body = await request.json()

    const category = await prisma.distributionCategory.create({
      data: {
        name: body.name,
        percentage: body.percentage,
        order: body.order ?? 0,
      },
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
    const body: Array<{
      id: number
      name: string
      percentage: number
      order: number
    }> = await request.json()

    const results = await prisma.$transaction(
      body.map((cat) =>
        prisma.distributionCategory.upsert({
          where: { id: cat.id },
          update: {
            name: cat.name,
            percentage: cat.percentage,
            order: cat.order,
          },
          create: {
            name: cat.name,
            percentage: cat.percentage,
            order: cat.order,
          },
        })
      )
    )

    return NextResponse.json(results)
  } catch (error) {
    console.error('Failed to update categories:', error)
    return NextResponse.json(
      { error: 'Failed to update categories' },
      { status: 500 }
    )
  }
}
