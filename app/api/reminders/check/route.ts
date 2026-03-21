import { prisma } from '@/src/lib/db'
import { NextResponse } from 'next/server'

export async function GET() {
  const today = new Date()
  const todayStr = today.toISOString().split('T')[0]

  // Get all enabled rules
  const rules = await prisma.reminderRule.findMany({ where: { enabled: true } })
  if (rules.length === 0) return NextResponse.json([])

  // Get upcoming orders (next 30 days)
  const futureDate = new Date(today)
  futureDate.setDate(futureDate.getDate() + 30)

  const orders = await prisma.order.findMany({
    where: {
      status: { not: 'Annulée' },
      orderDate: { gte: todayStr },
    }
  })

  const newAlerts: { orderId: number; ruleId: number; ruleName: string; alertDate: string; clientName: string; description: string; orderDate: string; message: string }[] = []

  for (const order of orders) {
    const orderDate = new Date(order.orderDate)
    const daysUntil = Math.ceil((orderDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

    for (const rule of rules) {
      // Check if this rule should trigger
      let shouldTrigger = false

      if (rule.type === 'flavor_pending') {
        // Trigger if goût is "En attente" and we're within daysBefore
        const hasEnAttente = order.description.includes('En attente')
        shouldTrigger = hasEnAttente && daysUntil <= rule.daysBefore
      } else if (rule.type === 'pickup_info') {
        // Trigger for all upcoming orders within daysBefore
        shouldTrigger = daysUntil <= rule.daysBefore && daysUntil >= 0
      } else {
        // Custom rules: trigger based on daysBefore
        shouldTrigger = daysUntil <= rule.daysBefore && daysUntil >= 0
      }

      if (shouldTrigger) {
        // Try to create alert if not already existing
        try {
          const existing = await prisma.reminderAlert.findUnique({
            where: { orderId_ruleId: { orderId: order.id, ruleId: rule.id } }
          })

          if (!existing) {
            await prisma.reminderAlert.create({
              data: {
                orderId: order.id,
                ruleId: rule.id,
                ruleName: rule.name,
                alertDate: todayStr,
                status: 'pending',
              }
            })
          }

          const message = rule.message
            .replace('{days}', String(daysUntil))
            .replace('{client}', order.clientName)
            .replace('{date}', order.orderDate)

          newAlerts.push({
            orderId: order.id,
            ruleId: rule.id,
            ruleName: rule.name,
            alertDate: todayStr,
            clientName: order.clientName,
            description: order.description,
            orderDate: order.orderDate,
            message,
          })
        } catch {
          // Alert already exists, skip
        }
      }
    }
  }

  // Also return existing pending alerts
  const pendingAlerts = await prisma.reminderAlert.findMany({
    where: { status: 'pending' }
  })

  // Enrich pending alerts with order info
  const enriched = await Promise.all(pendingAlerts.map(async (alert) => {
    const order = await prisma.order.findUnique({ where: { id: alert.orderId } })
    if (!order) return null

    const orderDate = new Date(order.orderDate)
    const daysUntil = Math.ceil((orderDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

    const rule = rules.find(r => r.id === alert.ruleId)
    const message = (rule?.message || alert.ruleName)
      .replace('{days}', String(daysUntil))
      .replace('{client}', order.clientName)
      .replace('{date}', order.orderDate)

    return {
      id: alert.id,
      orderId: alert.orderId,
      ruleId: alert.ruleId,
      ruleName: alert.ruleName,
      alertDate: alert.alertDate,
      status: alert.status,
      clientName: order.clientName,
      description: order.description,
      orderDate: order.orderDate,
      daysUntil,
      message,
    }
  }))

  return NextResponse.json(enriched.filter(Boolean))
}

// Dismiss an alert
export async function POST(req: Request) {
  const { id, action } = await req.json()

  if (action === 'dismiss') {
    await prisma.reminderAlert.update({
      where: { id },
      data: { status: 'dismissed', dismissedAt: new Date().toISOString().split('T')[0] }
    })
  } else if (action === 'done') {
    await prisma.reminderAlert.update({
      where: { id },
      data: { status: 'done', dismissedAt: new Date().toISOString().split('T')[0] }
    })
  }

  return NextResponse.json({ ok: true })
}
