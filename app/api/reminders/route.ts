import { prisma } from '@/src/lib/db'
import { NextResponse } from 'next/server'

export async function GET() {
  const rules = await prisma.reminderRule.findMany({ orderBy: { position: 'asc' } })
  return NextResponse.json(rules)
}

export async function POST(req: Request) {
  const data = await req.json()
  const maxPos = await prisma.reminderRule.aggregate({ _max: { position: true } })
  const rule = await prisma.reminderRule.create({
    data: {
      name: data.name || 'Nouvelle relance',
      type: data.type || 'custom',
      daysBefore: data.daysBefore ?? 3,
      enabled: data.enabled ?? true,
      message: data.message || '',
      position: (maxPos._max.position ?? -1) + 1,
    }
  })
  return NextResponse.json(rule)
}

export async function PUT(req: Request) {
  const rules: { id: number; name: string; type: string; daysBefore: number; enabled: boolean; message: string; position: number }[] = await req.json()
  for (const r of rules) {
    await prisma.reminderRule.update({
      where: { id: r.id },
      data: { name: r.name, type: r.type, daysBefore: r.daysBefore, enabled: r.enabled, message: r.message, position: r.position }
    })
  }
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: Request) {
  const { id } = await req.json()
  await prisma.reminderRule.delete({ where: { id } })
  // Also delete associated alerts
  await prisma.reminderAlert.deleteMany({ where: { ruleId: id } })
  return NextResponse.json({ ok: true })
}
