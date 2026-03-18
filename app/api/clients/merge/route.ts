import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/src/lib/db'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { sourceId, targetId } = body

    if (!sourceId || !targetId) {
      return NextResponse.json(
        { error: 'sourceId and targetId are required' },
        { status: 400 }
      )
    }

    if (sourceId === targetId) {
      return NextResponse.json(
        { error: 'Cannot merge a client into itself' },
        { status: 400 }
      )
    }

    const [source, target] = await Promise.all([
      prisma.client.findUnique({ where: { id: sourceId } }),
      prisma.client.findUnique({ where: { id: targetId } }),
    ])

    if (!source) {
      return NextResponse.json(
        { error: 'Source client not found' },
        { status: 404 }
      )
    }

    if (!target) {
      return NextResponse.json(
        { error: 'Target client not found' },
        { status: 404 }
      )
    }

    // Merge aliases: target aliases + source name + source aliases (deduplicated)
    const targetAliases: string[] = JSON.parse(target.aliases || '[]')
    const sourceAliases: string[] = JSON.parse(source.aliases || '[]')
    const mergedAliasSet = new Set([
      ...targetAliases,
      source.name,
      ...sourceAliases,
    ])
    // Remove target's own name from aliases
    mergedAliasSet.delete(target.name)
    const mergedAliases = Array.from(mergedAliasSet)

    // Reassign all orders from source to target
    await prisma.order.updateMany({
      where: { clientId: sourceId },
      data: { clientId: targetId },
    })

    // Update target with merged aliases and any missing fields
    await prisma.client.update({
      where: { id: targetId },
      data: {
        aliases: JSON.stringify(mergedAliases),
        phone: target.phone || source.phone,
        instagram: target.instagram || source.instagram,
        notes: target.notes && source.notes
          ? `${target.notes}\n---\n${source.notes}`
          : target.notes || source.notes,
      },
    })

    // Delete the source client
    await prisma.client.delete({
      where: { id: sourceId },
    })

    // Return the updated target
    const merged = await prisma.client.findUnique({
      where: { id: targetId },
    })

    return NextResponse.json({
      ...merged,
      aliases: JSON.parse(merged!.aliases || '[]'),
    })
  } catch (error) {
    console.error('Failed to merge clients:', error)
    return NextResponse.json(
      { error: 'Failed to merge clients' },
      { status: 500 }
    )
  }
}
