import { prisma } from '@/src/lib/db'
import { NextResponse } from 'next/server'

export async function GET() {
  const flavors = await prisma.flavor.findMany({ orderBy: { position: 'asc' } })
  return NextResponse.json(flavors)
}

export async function POST(req: Request) {
  const { name } = await req.json()
  if (!name?.trim()) return NextResponse.json({ error: 'Nom requis' }, { status: 400 })

  const maxPos = await prisma.flavor.aggregate({ _max: { position: true } })
  const flavor = await prisma.flavor.create({
    data: { name: name.trim(), position: (maxPos._max.position ?? -1) + 1 }
  })
  return NextResponse.json(flavor)
}

export async function DELETE(req: Request) {
  const { id } = await req.json()
  await prisma.flavor.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}

export async function PUT(req: Request) {
  const flavors: { id: number; name: string; position: number }[] = await req.json()
  for (const f of flavors) {
    await prisma.flavor.update({ where: { id: f.id }, data: { name: f.name, position: f.position } })
  }
  return NextResponse.json({ ok: true })
}
