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

    const expenses = await prisma.expense.findMany({
      where: { ...where, reimbursed: false },
      select: { paymentMethod: true, amount: true },
    })

    // Income by payment method
    const incomeByMethod: Record<string, number> = {}
    for (const o of orders) {
      if (o.firstPayment > 0 && o.firstPaymentMethod !== 'X') {
        incomeByMethod[o.firstPaymentMethod] = (incomeByMethod[o.firstPaymentMethod] || 0) + o.firstPayment
      }
      if (o.balancePaid && o.balancePaymentMethod !== 'X') {
        const balanceAmount = o.total - o.firstPayment
        if (balanceAmount > 0) {
          incomeByMethod[o.balancePaymentMethod] = (incomeByMethod[o.balancePaymentMethod] || 0) + balanceAmount
        }
      }
    }

    // Expenses by payment method (non-reimbursed only)
    const expenseByMethod: Record<string, number> = {}
    for (const e of expenses) {
      if (!e.paymentMethod || e.paymentMethod === 'X') continue
      expenseByMethod[e.paymentMethod] = (expenseByMethod[e.paymentMethod] || 0) + e.amount
    }

    // Net per method = income - expenses (clamped to 0; can't distribute what's already spent)
    const byMethod: Record<string, number> = {}
    for (const method of new Set([...Object.keys(incomeByMethod), ...Object.keys(expenseByMethod)])) {
      const net = (incomeByMethod[method] || 0) - (expenseByMethod[method] || 0)
      if (net > 0) byMethod[method] = net
    }

    const profit = Object.values(byMethod).reduce((s, v) => s + v, 0)

    // Filter categories applicable to this period:
    //  - scope=ALL → always
    //  - scope=MONTH → only when scopeMonth/scopeYear match the requested period
    const applicableCategories = categories.filter(cat => {
      if (cat.scope !== 'MONTH') return true
      if (month <= 0) return false // year-wide view doesn't show month-scoped categories
      return cat.scopeMonth === month && cat.scopeYear === year
    })

    // Fixed categories take their amount off the top of the profit; PCT splits the remainder.
    const fixedCategories = applicableCategories.filter(c => c.amountType === 'FIXED')
    const pctCategories = applicableCategories.filter(c => c.amountType !== 'FIXED')
    const totalFixed = fixedCategories.reduce((s, c) => s + (c.fixedAmount || 0), 0)
    const remainingForPct = Math.max(0, profit - totalFixed)

    const categoryNeeds = applicableCategories.map(cat => {
      if (cat.amountType === 'FIXED') {
        return {
          name: cat.name,
          percentage: 0,
          amount: Math.round(cat.fixedAmount || 0),
          amountType: 'FIXED' as const,
          scope: cat.scope,
        }
      }
      return {
        name: cat.name,
        percentage: cat.percentage,
        amount: Math.round(remainingForPct * cat.percentage / 100),
        amountType: 'PCT' as const,
        scope: cat.scope,
      }
    })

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
      profit: Math.round(profit),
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
