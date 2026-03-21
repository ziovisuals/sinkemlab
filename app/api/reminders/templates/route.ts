import { prisma } from '@/src/lib/db'
import { NextResponse } from 'next/server'

export async function GET() {
  const templates = await prisma.reminderTemplate.findMany()
  return NextResponse.json(templates)
}

export async function PUT(req: Request) {
  const templates: { ruleType: string; template: string }[] = await req.json()
  for (const t of templates) {
    await prisma.reminderTemplate.upsert({
      where: { ruleType: t.ruleType },
      create: { ruleType: t.ruleType, template: t.template },
      update: { template: t.template },
    })
  }
  return NextResponse.json({ ok: true })
}
