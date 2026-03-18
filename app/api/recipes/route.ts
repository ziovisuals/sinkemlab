import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/src/lib/db'

export async function GET() {
  try {
    const recipes = await prisma.recipe.findMany({
      orderBy: [{ cakeType: 'asc' }, { ingredient: 'asc' }],
    })

    return NextResponse.json(recipes)
  } catch (error) {
    console.error('Failed to fetch recipes:', error)
    return NextResponse.json(
      { error: 'Failed to fetch recipes' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const recipe = await prisma.recipe.create({
      data: {
        cakeType: body.cakeType,
        ingredient: body.ingredient,
        quantity: body.quantity,
        unit: body.unit,
      },
    })

    return NextResponse.json(recipe, { status: 201 })
  } catch (error) {
    console.error('Failed to create recipe:', error)
    return NextResponse.json(
      { error: 'Failed to create recipe' },
      { status: 500 }
    )
  }
}
