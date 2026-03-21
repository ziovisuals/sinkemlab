/**
 * Unified description parsing and formatting for orders.
 * Used across dashboard, calendar, month page, etc.
 */

export type ParsedDescription = {
  type: string
  parts: string | null
  genoise: string | null
  flavors: string[]
  extras: string[]
  theme: string | null
  cupcakes: { qty: string; flavors: string[] } | null
}

export function parseDescriptionDisplay(desc: string): ParsedDescription {
  if (!desc) return { type: '', parts: null, genoise: null, flavors: [], extras: [], theme: null, cupcakes: null }
  let remaining = desc.trim()
  let theme: string | null = null
  let parts: string | null = null
  let genoise: string | null = null
  const extras: string[] = []
  let flavors: string[] = []
  let cupcakes: { qty: string; flavors: string[] } | null = null

  // 1. Extract theme after "—"
  const dashIdx = remaining.indexOf('—')
  if (dashIdx !== -1) { theme = remaining.slice(dashIdx + 1).trim(); remaining = remaining.slice(0, dashIdx).trim() }

  // 2. Extract "Déco+"
  const hasDeco = remaining.includes('Déco+')
  if (hasDeco) remaining = remaining.replace('Déco+', '').trim()

  // 3. Remove old [Cupcakes: ...] format if present
  const oldCupcakeFormat = remaining.match(/\[Cupcakes?:\s*(.+?)\]/i)
  if (oldCupcakeFormat) {
    const cf = oldCupcakeFormat[1].trim().split(/\s*\/\s*/).map(s => s.trim()).filter(Boolean)
    remaining = remaining.replace(oldCupcakeFormat[0], '').replace(/\|\s*$/, '').replace(/\s*\|\s*\|/, '|').trim()
    if (!cupcakes) cupcakes = { qty: '', flavors: cf }
  }

  // 4. Extract parts "12pt"
  const partsMatch = remaining.match(/(\d+)\s*pt\b/i) || remaining.match(/\((\d+(?:\/\d+)?\s*parts?)\)/i)
  if (partsMatch) { parts = partsMatch[1].replace(/\s*parts?/i, ''); remaining = remaining.replace(partsMatch[0], '').trim() }

  // 5. Extract "génoise X" or "génoise X/Y" — before "|" separator or end
  const genoiseMatch = remaining.match(/génoise\s+(.+?)(?:\s*\|\s*(.*)$|$)/i)
  if (genoiseMatch) {
    genoise = genoiseMatch[1].trim()
    const afterPipe = genoiseMatch[2]
    remaining = remaining.replace(/génoise\s+.+$/i, '').trim()
    if (afterPipe) {
      flavors = afterPipe.split(/\s*\/\s*/).map(s => s.trim()).filter(Boolean)
    }
  }

  // 6. Split by "+" for multi-type
  const plusParts = remaining.split(/\s*\+\s*/)
  const mainTypeNames: string[] = []

  for (const part of plusParts) {
    const trimmed = part.trim()
    if (!trimmed) continue

    const cupcakeMatch = trimmed.match(/cupcakes?\s*x?(\d+)?/i)
    if (cupcakeMatch) {
      const qty = cupcakeMatch[1] || ''
      const afterCupcake = trimmed.slice(cupcakeMatch.index! + cupcakeMatch[0].length).trim()
      const parenMatch = afterCupcake.match(/^\((.+?)\)/)
      let cupcakeFlavors: string[]
      if (parenMatch) {
        cupcakeFlavors = parenMatch[1].split(/\s*\/\s*/).map(s => s.trim()).filter(Boolean)
      } else if (afterCupcake) {
        cupcakeFlavors = afterCupcake.split(/\s*\/\s*/).map(s => s.trim()).filter(Boolean)
      } else {
        cupcakeFlavors = cupcakes?.flavors || []
      }
      cupcakes = { qty, flavors: cupcakeFlavors }
      continue
    }

    const knownTypes = ['layer cake', 'bento cake', 'bento box', 'bento', 'entremets', 'pièce montée', 'pièce-montée', 'number cake', 'short cake', 'wedding cake']
    let matched = false
    const partLower = trimmed.toLowerCase()
    for (const kt of knownTypes) {
      if (partLower.includes(kt)) {
        const ktIdx = partLower.indexOf(kt)
        const typeName = trimmed.slice(ktIdx, ktIdx + kt.length)
        mainTypeNames.push(typeName.charAt(0).toUpperCase() + typeName.slice(1))
        const afterType = trimmed.slice(ktIdx + kt.length).trim()
        if (afterType && flavors.length === 0) {
          flavors = afterType.split(/\s*\/\s*/).map(s => s.trim()).filter(Boolean)
        }
        matched = true
        break
      }
    }
    if (!matched && trimmed) mainTypeNames.push(trimmed)
  }

  const type = mainTypeNames.length > 0 ? mainTypeNames.join(' + ') : (cupcakes ? 'Cupcakes' : remaining)
  if (hasDeco) extras.push('Déco avancée')

  return { type, parts, genoise, flavors, extras, theme, cupcakes }
}

export function parseDescriptionShort(desc: string): string {
  if (!desc) return ''
  const p = parseDescriptionDisplay(desc)
  let mainType = p.type
  if (p.parts) mainType += ` ${p.parts}pt`
  if (p.cupcakes) {
    const cupcakeLabel = `Cupcakes${p.cupcakes.qty ? ' x' + p.cupcakes.qty : ''}`
    if (p.type && !p.type.toLowerCase().includes('cupcake')) {
      mainType += ` + ${cupcakeLabel}`
    } else if (!p.type || p.type === 'Cupcakes') {
      mainType = cupcakeLabel
    }
  }
  return mainType
}
