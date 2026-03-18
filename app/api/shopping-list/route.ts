import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/src/lib/db'

// Convert raw recipe quantities to practical purchasing units
function toPurchaseFormat(ingredient: string, totalQty: number, unit: string): string {
  const name = ingredient.toLowerCase()

  // Eggs - always by count
  if (name.includes('oeuf') || name.includes('œuf')) {
    const count = Math.ceil(totalQty)
    return `${count} ${count > 1 ? 'oeufs' : 'oeuf'}`
  }

  // Butter (plaquettes de 250g)
  if (name.includes('beurre')) {
    if (unit === 'kg') {
      const plaquettes = Math.ceil((totalQty * 1000) / 250)
      return `${plaquettes} plaquette${plaquettes > 1 ? 's' : ''} de beurre (250g)`
    }
    if (unit === 'g') {
      const plaquettes = Math.ceil(totalQty / 250)
      return `${plaquettes} plaquette${plaquettes > 1 ? 's' : ''} de beurre (250g)`
    }
  }

  // Cream (briques de 20cl or 50cl)
  if (name.includes('crème') || name.includes('creme')) {
    if (unit === 'cl') {
      if (totalQty <= 25) return `1 brique de crème (25cl)`
      const briques = Math.ceil(totalQty / 50)
      return `${briques} brique${briques > 1 ? 's' : ''} de crème (50cl)`
    }
    if (unit === 'ml') {
      const briques = Math.ceil(totalQty / 500)
      return `${briques} brique${briques > 1 ? 's' : ''} de crème (50cl)`
    }
    if (unit === 'L') {
      const briques = Math.ceil(totalQty * 2)
      return `${briques} brique${briques > 1 ? 's' : ''} de crème (50cl)`
    }
  }

  // Milk
  if (name.includes('lait')) {
    if (unit === 'L') {
      const bottles = Math.ceil(totalQty)
      return `${bottles} litre${bottles > 1 ? 's' : ''} de lait`
    }
    if (unit === 'cl') {
      const bottles = Math.ceil(totalQty / 100)
      return `${bottles} litre${bottles > 1 ? 's' : ''} de lait`
    }
    if (unit === 'ml') {
      const bottles = Math.ceil(totalQty / 1000)
      return `${bottles} litre${bottles > 1 ? 's' : ''} de lait`
    }
  }

  // Flour, sugar, etc. (packets of 1kg)
  if (name.includes('farine') || name.includes('sucre') || name.includes('maïzena') || name.includes('maizena')) {
    if (unit === 'g') {
      if (totalQty <= 500) return `1 paquet de ${ingredient}`
      const paquets = Math.ceil(totalQty / 1000)
      return `${paquets} paquet${paquets > 1 ? 's' : ''} de ${ingredient} (1kg)`
    }
    if (unit === 'kg') {
      const paquets = Math.ceil(totalQty)
      return `${paquets} paquet${paquets > 1 ? 's' : ''} de ${ingredient} (1kg)`
    }
  }

  // Mascarpone, cream cheese (pots of 250g or 500g)
  if (name.includes('mascarpone') || name.includes('fromage') || name.includes('philadelphia') || name.includes('cream cheese')) {
    if (unit === 'g') {
      const pots = Math.ceil(totalQty / 250)
      return `${pots} pot${pots > 1 ? 's' : ''} de ${ingredient} (250g)`
    }
    if (unit === 'pot') {
      return `${Math.ceil(totalQty)} pot${totalQty > 1 ? 's' : ''} de ${ingredient}`
    }
  }

  // Chocolate (tablettes de 200g)
  if (name.includes('chocolat')) {
    if (unit === 'g') {
      const tablettes = Math.ceil(totalQty / 200)
      return `${tablettes} tablette${tablettes > 1 ? 's' : ''} de ${ingredient} (200g)`
    }
  }

  // Vanilla extract, colorants, etc.
  if (name.includes('vanille') || name.includes('extrait') || name.includes('colorant') || name.includes('arôme')) {
    if (unit === 'c.à.c' || unit === 'c.à.s') {
      return `${ingredient} (vérifier le stock)`
    }
  }

  // Generic fallback: just show the total with unit
  if (unit === 'pièce' || unit === 'piece') {
    return `${Math.ceil(totalQty)} ${ingredient}`
  }
  if (unit === 'pot' || unit === 'plaquette' || unit === 'sachet') {
    return `${Math.ceil(totalQty)} ${unit}${totalQty > 1 ? 's' : ''} de ${ingredient}`
  }

  // Default: round and show
  const rounded = Math.ceil(totalQty * 10) / 10
  return `${rounded} ${unit} de ${ingredient}`
}

// Extract special items from order descriptions (toppers, decorations, etc.)
function extractSpecialItems(orders: Array<{ clientName: string; description: string }>): Array<{ item: string; forOrder: string }> {
  const items: Array<{ item: string; forOrder: string }> = []
  const keywords = ['topper', 'décor', 'decor', 'figurine', 'bougie', 'plaque', 'ruban', 'boîte', 'boite', 'emballage', 'packaging']

  for (const order of orders) {
    const desc = order.description
    // Look for keywords in description
    for (const kw of keywords) {
      if (desc.toLowerCase().includes(kw)) {
        items.push({
          item: `${desc}`,
          forOrder: order.clientName,
        })
        break // Don't add same order twice
      }
    }

    // Also extract parenthetical details that might be specific items
    const parenthetical = desc.match(/\(([^)]+)\)/g)
    if (parenthetical) {
      for (const match of parenthetical) {
        const content = match.slice(1, -1).toLowerCase()
        if (keywords.some(kw => content.includes(kw))) {
          // Already captured above
          continue
        }
        if (content.includes('thème') || content.includes('theme') || content.includes('modèle') || content.includes('modele')) {
          items.push({
            item: `Déco/thème: ${match.slice(1, -1)}`,
            forOrder: order.clientName,
          })
        }
      }
    }
  }

  return items
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const period = searchParams.get('period') || 'week'

    const now = new Date()
    const todayStr = now.toISOString().slice(0, 10)
    const where: Record<string, unknown> = { status: { notIn: ['OK', 'X', 'Annulé'] } }

    if (period === 'week') {
      const weekFromNow = new Date(now)
      weekFromNow.setDate(weekFromNow.getDate() + 7)
      where.orderDate = { gte: todayStr, lte: weekFromNow.toISOString().slice(0, 10) }
    } else if (period === 'month') {
      where.month = now.getMonth() + 1
      where.year = now.getFullYear()
    }

    const pendingOrders = await prisma.order.findMany({
      where,
      orderBy: { orderDate: 'asc' },
    })

    const recipes = await prisma.recipe.findMany()

    const recipeMap = new Map<
      string,
      Array<{ ingredient: string; quantity: number; unit: string; unitCost: number }>
    >()
    for (const recipe of recipes) {
      if (!recipeMap.has(recipe.cakeType)) {
        recipeMap.set(recipe.cakeType, [])
      }
      recipeMap.get(recipe.cakeType)!.push({
        ingredient: recipe.ingredient,
        quantity: recipe.quantity,
        unit: recipe.unit,
        unitCost: recipe.unitCost,
      })
    }

    const ingredientSources = new Map<string, { quantity: number; unit: string; unitCost: number; orders: Set<string>; breakdown: string[] }>()

    let matchedCount = 0

    // Smart matching: finds the best recipe match and calculates a multiplier
    // e.g., "Layer cake (7 parts)" with a "Layer cake" recipe = 1× multiplier
    // e.g., "Cupcakes x12" with "Cupcakes x6" recipe = 2× multiplier
    // e.g., "2 Bento cakes" = 2× multiplier
    function findMatchAndMultiplier(description: string, cakeTypes: string[]): Array<{ cakeType: string; multiplier: number }> {
      const desc = description.toLowerCase().trim()
      const results: Array<{ cakeType: string; multiplier: number }> = []

      // Sort cake types by length descending to match most specific first
      const sorted = [...cakeTypes].sort((a, b) => b.length - a.length)

      for (const cakeType of sorted) {
        const ctLower = cakeType.toLowerCase()

        // Direct match
        if (desc.includes(ctLower)) {
          let multiplier = 1

          // Check for quantity prefix: "2 Bento cake", "3 Layer cakes"
          const prefixMatch = desc.match(new RegExp(`(\\d+)\\s*${ctLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i'))
          if (prefixMatch) {
            multiplier = parseInt(prefixMatch[1]) || 1
          }

          // Handle cupcake multipliers: if recipe is "Cupcakes x6" and order is "Cupcakes x12"
          const recipeQtyMatch = ctLower.match(/x(\d+)/)
          const orderQtyMatch = desc.match(/x(\d+)/)
          if (recipeQtyMatch && orderQtyMatch) {
            const recipeQty = parseInt(recipeQtyMatch[1])
            const orderQty = parseInt(orderQtyMatch[1])
            if (recipeQty > 0) {
              multiplier = orderQty / recipeQty
            }
          } else if (!recipeQtyMatch && orderQtyMatch) {
            // Recipe has no "x" quantity but order does (e.g., recipe "Cupcakes" order "Cupcakes x30")
            // Just use direct multiplier
          }

          results.push({ cakeType, multiplier })
          break // Use best (longest) match
        }
      }

      return results
    }

    for (const order of pendingOrders) {
      const matches = findMatchAndMultiplier(order.description, [...recipeMap.keys()])
      let matched = false

      for (const { cakeType, multiplier } of matches) {
        const ings = recipeMap.get(cakeType)
        if (!ings) continue
        matched = true

        for (const ing of ings) {
          const scaledQty = ing.quantity * multiplier
          const key = `${ing.ingredient}__${ing.unit}`
          const existing = ingredientSources.get(key)
          const label = multiplier !== 1
            ? `${scaledQty}${ing.unit} (${order.clientName} - ${cakeType} ×${multiplier})`
            : `${ing.quantity}${ing.unit} (${order.clientName} - ${cakeType})`

          if (existing) {
            existing.quantity += scaledQty
            existing.orders.add(order.clientName)
            existing.breakdown.push(label)
          } else {
            ingredientSources.set(key, {
              quantity: scaledQty,
              unit: ing.unit,
              unitCost: ing.unitCost,
              orders: new Set([order.clientName]),
              breakdown: [label],
            })
          }
        }
      }
      if (matched) matchedCount++
    }

    const shoppingList = Array.from(ingredientSources.entries())
      .map(([key, value]) => {
        const ingredient = key.split('__')[0]
        const totalQty = Math.round(value.quantity * 100) / 100
        return {
          ingredient,
          totalQuantity: totalQty,
          unit: value.unit,
          purchaseLabel: toPurchaseFormat(ingredient, totalQty, value.unit),
          breakdown: value.breakdown,
          estimatedCost: Math.round(value.unitCost * value.quantity * 100) / 100,
          orders: Array.from(value.orders),
        }
      })
      .sort((a, b) => a.ingredient.localeCompare(b.ingredient))

    const specialItems = extractSpecialItems(
      pendingOrders.map(o => ({ clientName: o.clientName, description: o.description }))
    )

    const totalEstimatedCost = shoppingList.reduce((sum, item) => sum + item.estimatedCost, 0)

    return NextResponse.json({
      shoppingList,
      specialItems,
      upcomingOrders: pendingOrders.map(o => ({
        id: o.id,
        orderDate: o.orderDate,
        clientName: o.clientName,
        description: o.description,
        status: o.status,
        total: o.total,
      })),
      totalEstimatedCost: Math.round(totalEstimatedCost * 100) / 100,
      matchedCount,
      unmatchedCount: pendingOrders.length - matchedCount,
    })
  } catch (error) {
    console.error('Failed to compute shopping list:', error)
    return NextResponse.json(
      { error: 'Failed to compute shopping list' },
      { status: 500 },
    )
  }
}
