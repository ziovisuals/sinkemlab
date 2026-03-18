import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/src/lib/db'

export async function GET(_request: NextRequest) {
  try {
    const cakeTypes = await prisma.cakeType.findMany()

    const orders = await prisma.order.findMany({
      where: {
        status: {
          notIn: ['X', 'Annulé'],
        },
      },
    })

    const analytics = cakeTypes.map((cake) => {
      const matchingOrders = orders.filter((order) =>
        order.description.toLowerCase().includes(cake.name.toLowerCase())
      )

      const nbSold = matchingOrders.length
      const avgPrice =
        nbSold > 0
          ? matchingOrders.reduce((sum, o) => sum + o.total, 0) / nbSold
          : 0
      const avgCost = cake.estimatedCost + cake.packagingCost
      const avgMargin = avgPrice - avgCost
      const marginRate = avgPrice > 0 ? (avgMargin / avgPrice) * 100 : 0
      const timeMinutes = cake.timeMinutes
      const eurPerHour =
        timeMinutes > 0 ? avgMargin / (timeMinutes / 60) : 0

      return {
        id: cake.id,
        name: cake.name,
        basePrice: cake.basePrice,
        defaultServings: cake.defaultServings,
        nbSold,
        avgPrice,
        avgCost,
        avgMargin,
        marginRate,
        timeMinutes,
        eurPerHour,
      }
    })

    analytics.sort((a, b) => b.nbSold - a.nbSold)

    const totalOrders = orders.length
    const totalRevenue = orders.reduce((sum, o) => sum + o.total, 0)

    const totalEstimatedCost = analytics.reduce(
      (sum, a) => sum + a.avgCost * a.nbSold,
      0
    )

    const overallMarginRate =
      totalRevenue > 0
        ? ((totalRevenue - totalEstimatedCost) / totalRevenue) * 100
        : 0

    return NextResponse.json({
      analytics,
      totals: {
        totalOrders,
        totalRevenue,
        totalEstimatedCost,
        overallMarginRate,
      },
    })
  } catch (error) {
    console.error('Failed to fetch margin analytics:', error)
    return NextResponse.json(
      { error: 'Failed to fetch margin analytics' },
      { status: 500 }
    )
  }
}
