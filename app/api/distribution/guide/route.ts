import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/src/lib/db'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const year = parseInt(searchParams.get('year') || '2026')
  const month = parseInt(searchParams.get('month') || '0')

  try {
    // Get categories
    const categories = await prisma.distributionCategory.findMany({
      orderBy: { order: 'asc' },
    })

    // Get orders for the period
    const where: Record<string, unknown> = { year }
    if (month > 0) where.month = month

    const orders = await prisma.order.findMany({
      where: {
        ...where,
        status: { notIn: ['X', 'Annulé'] },
      },
      select: {
        firstPayment: true,
        firstPaymentMethod: true,
        balancePaid: true,
        balancePaymentMethod: true,
        total: true,
        remaining: true,
      },
    })

    // Calculate income by payment method
    const byMethod: Record<string, number> = {}
    for (const o of orders) {
      if (o.firstPayment > 0 && o.firstPaymentMethod !== 'X') {
        byMethod[o.firstPaymentMethod] = (byMethod[o.firstPaymentMethod] || 0) + o.firstPayment
      }
      if (o.balancePaid && o.balancePaymentMethod !== 'X') {
        const balanceAmount = o.total - o.firstPayment
        if (balanceAmount > 0) {
          byMethod[o.balancePaymentMethod] = (byMethod[o.balancePaymentMethod] || 0) + balanceAmount
        }
      }
    }

    const totalIncome = Object.values(byMethod).reduce((s, v) => s + v, 0)

    // Calculate what each category needs
    const categoryNeeds = categories.map(cat => ({
      name: cat.name,
      percentage: cat.percentage,
      amount: Math.round(totalIncome * cat.percentage / 100),
    }))

    // Smart allocation: prioritize Espèce for savings-type categories
    // Build allocation instructions
    const instructions: Array<{ action: string; from: string; amount: number; to: string }> = []
    const remaining: Record<string, number> = { ...byMethod }
    const categoryRemaining = categoryNeeds.map(c => ({ ...c, left: c.amount }))

    // Priority order for allocation:
    // 1. Espèce -> Épargne first (physical cash to savings)
    // 2. Then allocate digital payments to remaining categories
    const savingsCategories = categoryRemaining.filter(c =>
      c.name.toLowerCase().includes('épargne') || c.name.toLowerCase().includes('epargne')
    )
    const otherCategories = categoryRemaining.filter(c =>
      !c.name.toLowerCase().includes('épargne') && !c.name.toLowerCase().includes('epargne')
    )

    // Step 1: Allocate Espèce to savings first
    if (remaining['Espèce'] && remaining['Espèce'] > 0) {
      for (const cat of savingsCategories) {
        if (cat.left <= 0) continue
        const alloc = Math.min(remaining['Espèce'], cat.left)
        if (alloc > 0) {
          instructions.push({
            action: 'Mettre de côté',
            from: 'Espèce',
            amount: Math.round(alloc),
            to: cat.name,
          })
          remaining['Espèce'] -= alloc
          cat.left -= alloc
        }
      }
    }

    // Step 2: Allocate remaining Espèce to other categories
    if (remaining['Espèce'] && remaining['Espèce'] > 0) {
      for (const cat of otherCategories) {
        if (cat.left <= 0) continue
        const alloc = Math.min(remaining['Espèce'], cat.left)
        if (alloc > 0) {
          instructions.push({
            action: 'Mettre de côté',
            from: 'Espèce',
            amount: Math.round(alloc),
            to: cat.name,
          })
          remaining['Espèce'] -= alloc
          cat.left -= alloc
        }
      }
    }

    // Step 3: Allocate digital payments to remaining needs
    const digitalMethods = Object.keys(remaining).filter(m => m !== 'Espèce' && remaining[m] > 0)
    const allCats = [...savingsCategories, ...otherCategories]

    for (const cat of allCats) {
      if (cat.left <= 0) continue
      for (const method of digitalMethods) {
        if (remaining[method] <= 0 || cat.left <= 0) continue
        const alloc = Math.min(remaining[method], cat.left)
        if (alloc > 0) {
          instructions.push({
            action: 'Virer',
            from: method,
            amount: Math.round(alloc),
            to: cat.name,
          })
          remaining[method] -= alloc
          cat.left -= alloc
        }
      }
    }

    return NextResponse.json({
      totalIncome: Math.round(totalIncome),
      byMethod,
      categoryNeeds,
      instructions,
      unallocated: Object.entries(remaining)
        .filter(([, v]) => v > 0)
        .map(([method, amount]) => ({ method, amount: Math.round(amount) })),
    })
  } catch (error) {
    console.error('Failed to compute distribution guide:', error)
    return NextResponse.json({ error: 'Failed to compute' }, { status: 500 })
  }
}
