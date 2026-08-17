import { getRegion } from './regions'

export const SURFACE_OPTIONS = [
  { label: 'Smooth Drywall', value: 1 },
  { label: 'Textured Wall', value: 1.25 },
  { label: 'Rough Brick', value: 1.4 },
]

export const FINISH_OPTIONS = ['Flat/Matte', 'Eggshell', 'Satin', 'Semi-Gloss']

export const ADDON_OPTIONS = [
  { key: 'ceiling', name: 'Ceiling Painting', price: 150, emoji: '🎨' },
  { key: 'trim', name: 'Trim & Baseboards', price: 120, emoji: '🪜' },
  { key: 'drywall', name: 'Drywall Patch & Repair', price: 90, emoji: '🛠️' },
  { key: 'powerwash', name: 'Pressure Washing', price: 200, emoji: '🧼' },
]

export function defaultAddonPrices() {
  return Object.fromEntries(ADDON_OPTIONS.map((a) => [a.key, a.price]))
}

/** US/CA gallon tiers; metric regions get liter-scaled defaults via getPaintTiers(). */
const PAINT_TIERS_IMPERIAL = [
  {
    id: 'eco',
    name: 'Economy Tier',
    brand: 'Behr / Glidden',
    pricePerUnit: 30,
    badge: 'Economy',
  },
  {
    id: 'prem',
    name: 'Premium Tier',
    brand: 'Sherwin-Williams SuperPaint',
    pricePerUnit: 55,
    badge: 'Premium',
  },
  {
    id: 'ultra',
    name: 'Ultra-Lux Tier',
    brand: 'Benjamin Moore Emerald',
    pricePerUnit: 85,
    badge: 'Ultra-Lux',
  },
]

const PAINT_TIERS_METRIC = [
  {
    id: 'eco',
    name: 'Economy Tier',
    brand: 'Standard / Trade Quality',
    pricePerUnit: 12,
    badge: 'Economy',
  },
  {
    id: 'prem',
    name: 'Premium Tier',
    brand: 'Dulux / Dulux Trade',
    pricePerUnit: 22,
    badge: 'Premium',
  },
  {
    id: 'ultra',
    name: 'Ultra-Lux Tier',
    brand: 'Benjamin Moore Emerald',
    pricePerUnit: 35,
    badge: 'Ultra-Lux',
  },
]

export function getPaintTiers(country = 'US') {
  const region = getRegion(country)
  return region.unit === 'ft' ? PAINT_TIERS_IMPERIAL : PAINT_TIERS_METRIC
}

export function getPaintTier(id, country = 'US') {
  return getPaintTiers(country).find((t) => t.id === id) || getPaintTiers(country)[1]
}

export const ROOM_PRESETS_FT = [
  { name: 'Small Bedroom', length: 10, width: 10, height: 8, doors: 1, windows: 1 },
  { name: 'Master Suite', length: 16, width: 20, height: 9, doors: 2, windows: 3 },
  { name: 'Open Living Room', length: 20, width: 25, height: 10, doors: 2, windows: 4 },
  { name: 'Kitchen', length: 12, width: 14, height: 9, doors: 1, windows: 1 },
]

export function getRoomPresets(country = 'US') {
  const region = getRegion(country)
  if (region.unit === 'ft') return ROOM_PRESETS_FT
  return ROOM_PRESETS_FT.map((p) => ({
    ...p,
    length: Number((p.length * 0.3048).toFixed(1)),
    width: Number((p.width * 0.3048).toFixed(1)),
    height: Number((p.height * 0.3048).toFixed(1)),
  }))
}

export function createDefaultRoom(country = 'US', overrides = {}) {
  const region = getRegion(country)
  return {
    id: `room-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: 'Living Room',
    length: region.defLength,
    width: region.defWidth,
    height: region.defHeight,
    doors: '1',
    windows: '2',
    coats: '2',
    texture: '1',
    finish: 'Satin',
    needsPrimer: false,
    photos: [],
    ...overrides,
  }
}

export function toNumber(value) {
  if (value === '' || value === null || value === undefined) return 0
  const n = typeof value === 'number' ? value : Number.parseFloat(value)
  return Number.isFinite(n) ? n : 0
}

/** Merge contractor custom prices onto catalog add-ons. */
export function resolveAddons(selectedAddons = {}, addonPrices = {}) {
  return ADDON_OPTIONS.filter((a) => selectedAddons[a.key]).map((a) => ({
    ...a,
    price: Math.max(0, toNumber(addonPrices[a.key] ?? a.price)),
  }))
}

/** Single-room wall calc (used by multi-room aggregator). */
export function computeRoomScope(room, country = 'US', coverageRate) {
  const region = getRegion(country)
  const L = Math.max(0, toNumber(room.length))
  const W = Math.max(0, toNumber(room.width))
  const H = Math.max(0, toNumber(room.height))
  const D = Math.max(0, toNumber(room.doors))
  const Win = Math.max(0, toNumber(room.windows))
  const coatCount = Math.max(1, Math.min(3, Math.round(toNumber(room.coats) || 1)))
  const texture = Math.max(1, toNumber(room.texture ?? room.surfaceTexture) || 1)
  const coverage = Math.max(0.01, toNumber(coverageRate) || region.coverage)

  const totalWallArea = (L + W) * 2 * H
  const perimeter = (L + W) * 2
  const floorArea = L * W
  const deductions = D * region.doorDeduct + Win * region.windowDeduct
  const netArea = Math.max(0, totalWallArea - deductions)
  const billableArea = netArea * texture
  const paintNeeded = (billableArea / coverage) * coatCount
  const laborCoatMultiplier = 1 + (coatCount - 1) * 0.75
  const laborHours = (billableArea / region.laborDivisor) * laborCoatMultiplier

  return {
    id: room.id,
    name: room.name || 'Room',
    finish: room.finish || 'Satin',
    coats: coatCount,
    texture,
    needsPrimer: Boolean(room.needsPrimer),
    totalWallArea,
    perimeter,
    floorArea,
    netArea,
    billableArea,
    paintNeeded,
    laborHours,
  }
}

/**
 * Multi-room enterprise estimate:
 * rooms → area/paint/labor → add-ons → margin → tax → discount → deposit
 */
export function computeMultiRoomEstimate({
  rooms = [],
  paintPrice,
  laborRate,
  country = 'US',
  coverageRate,
  marginPercent = 0,
  depositPercent = 0,
  taxPercent = 0,
  discountValue = 0,
  discountType = 'flat', // 'flat' | 'percent'
  selectedAddons = {},
  addonPrices = {},
}) {
  const region = getRegion(country)
  const paint = Math.max(0, toNumber(paintPrice))
  const labor = Math.max(0, toNumber(laborRate))
  const coverage = Math.max(0.01, toNumber(coverageRate) || region.coverage)
  const marginPct = Math.max(0, toNumber(marginPercent))
  const depositPct = Math.max(0, toNumber(depositPercent))
  const taxPct = Math.max(0, toNumber(taxPercent))
  const discountRaw = Math.max(0, toNumber(discountValue))

  const roomScopes = (rooms.length ? rooms : [createDefaultRoom(country)]).map((room) =>
    computeRoomScope(room, country, coverage),
  )

  const billableArea = roomScopes.reduce((sum, r) => sum + r.billableArea, 0)
  const paintNeeded = roomScopes.reduce((sum, r) => sum + r.paintNeeded, 0)
  const laborHours = roomScopes.reduce((sum, r) => sum + r.laborHours, 0)

  const paintCost = paintNeeded * paint
  const laborCost = laborHours * labor

  const addonsList = resolveAddons(selectedAddons, addonPrices)
  const addonsCost = addonsList.reduce((sum, a) => sum + a.price, 0)

  const baseTotal = paintCost + laborCost + addonsCost
  const marginAmount = baseTotal * (marginPct / 100)
  const afterMargin = baseTotal + marginAmount
  const taxAmount = afterMargin * (taxPct / 100)
  const preDiscount = afterMargin + taxAmount

  const discountAmount =
    discountType === 'percent'
      ? preDiscount * (Math.min(discountRaw, 100) / 100)
      : Math.min(discountRaw, preDiscount)

  const finalPrice = Math.max(0, preDiscount - discountAmount)
  const depositRequired = finalPrice * (depositPct / 100)

  const bom = computeBillOfMaterials({
    rooms: rooms.length ? rooms : [createDefaultRoom(country)],
    roomScopes,
    paintNeeded,
    country,
    coverage,
  })

  return {
    roomScopes,
    roomCount: roomScopes.length,
    billableArea,
    totalSqFt: billableArea,
    paintNeeded,
    gallonsNeeded: paintNeeded,
    laborHours,
    paintCost,
    laborCost,
    addonsCost,
    addonsList,
    bom,
    baseTotal,
    marginAmount,
    afterMargin,
    taxAmount,
    discountAmount,
    discountType,
    discountValue: discountRaw,
    preDiscount,
    finalPrice,
    depositRequired,
    coverageUsed: coverage,
    marginPercent: marginPct,
    depositPercent: depositPct,
    taxPercent: taxPct,
  }
}

/**
 * Store shopping list from paint volume + room geometry.
 * Imperial: 5-gal buckets + 1-gal cans
 * Metric: 10 L pails + 1 L cans
 */
export function computeBillOfMaterials({
  rooms = [],
  roomScopes = [],
  paintNeeded = 0,
  country = 'US',
  coverage,
}) {
  const region = getRegion(country)
  const isImperial = region.unit === 'ft'
  const coverageRate = Math.max(0.01, toNumber(coverage) || region.coverage)
  const scopes =
    roomScopes.length > 0
      ? roomScopes
      : rooms.map((r) => computeRoomScope(r, country, coverageRate))

  const paintExact = Math.max(0, toNumber(paintNeeded))
  const paintRounded = Math.ceil(paintExact * 100) / 100

  // Package sizes
  const bulkSize = isImperial ? 5 : 10
  const unitSize = 1
  const bulkLabel = isImperial ? '5-Gallon Buckets' : '10 L Pails'
  const unitLabel = isImperial ? '1-Gallon Cans' : '1 L Cans'
  const liquidShort = isImperial ? 'gal' : 'L'

  // Buy enough whole unit containers, packed into bulk first
  const unitsNeeded = Math.max(0, Math.ceil(paintExact - 1e-9))
  let bulkCount = Math.floor(unitsNeeded / bulkSize)
  let unitCount = unitsNeeded - bulkCount * bulkSize
  // If remainder is almost a full bulk (e.g. 4 of 5), prefer one more bulk to cut SKUs
  if (unitCount >= bulkSize - 1 && unitCount > 0) {
    bulkCount += 1
    unitCount = 0
  }

  const totalPerimeter = scopes.reduce((sum, r) => sum + (r.perimeter || 0), 0)
  const totalFloor = scopes.reduce((sum, r) => sum + (r.floorArea || 0), 0)

  // ~55 ft / ~18 m masking tape per roll (one pass around walls + openings buffer)
  const tapePerRoll = isImperial ? 55 : 18
  const tapeRolls = Math.max(1, Math.ceil(totalPerimeter / tapePerRoll))

  // ~120 sq ft / ~12 sq m per canvas drop cloth
  const clothCoverage = isImperial ? 120 : 12
  const dropCloths = Math.max(
    scopes.length,
    Math.ceil(Math.max(totalFloor, 1) / clothCoverage),
  )

  // Primer only for rooms with explicit "Apply Primer Coat" toggle
  const primerRooms = scopes.filter((r) => r.needsPrimer)
  const primerArea = primerRooms.reduce((sum, r) => sum + (r.billableArea || 0), 0)
  const primerExact = primerArea / coverageRate
  const primerGallons = primerExact > 0 ? Math.max(1, Math.ceil(primerExact)) : 0

  const items = [
    {
      key: 'bulk_paint',
      emoji: '🪣',
      name: bulkLabel,
      qty: bulkCount,
      detail: `${bulkSize} ${liquidShort} each · finish coat packaging`,
    },
    {
      key: 'unit_paint',
      emoji: '🧴',
      name: unitLabel,
      qty: unitCount,
      detail: `${unitSize} ${liquidShort} each · touch-up / remainder`,
    },
    {
      key: 'tape',
      emoji: '🧻',
      name: "Painter's Tape Rolls",
      qty: tapeRolls,
      detail: `Based on ${Math.round(totalPerimeter)} ${region.unit} perimeter`,
    },
    {
      key: 'cloths',
      emoji: '🛡️',
      name: 'Drop Cloths',
      qty: dropCloths,
      detail: `Covers ~${Math.round(totalFloor)} ${region.areaUnit} floor area`,
    },
  ]

  if (primerGallons > 0) {
    items.push({
      key: 'primer',
      emoji: '🧪',
      name: isImperial ? 'Primer Gallons' : 'Primer Liters',
      qty: primerGallons,
      detail: `Primer coat · ${primerRooms.length} room(s)`,
    })
  }

  return {
    paintExact: paintRounded,
    paintUnitsRounded: unitsNeeded,
    bulkSize,
    unitSize,
    bulkLabel,
    unitLabel,
    bulkCount,
    unitCount,
    tapeRolls,
    dropCloths,
    primerGallons,
    primerNeeded: primerGallons > 0,
    smoothRoomCount: primerRooms.length,
    totalPerimeter,
    totalFloor,
    liquidShort,
    items: items.filter((i) => i.qty > 0 || i.key === 'tape' || i.key === 'cloths'),
  }
}

/** @deprecated Prefer computeMultiRoomEstimate — kept for single-room callers. */
export function computeEstimate(input) {
  const {
    length,
    width,
    height,
    doors,
    windows,
    coats = 2,
    surfaceTexture = 1,
    paintFinish = 'Satin',
    ...rest
  } = input

  return computeMultiRoomEstimate({
    ...rest,
    rooms: [
      {
        id: 'legacy',
        name: 'Room',
        length,
        width,
        height,
        doors,
        windows,
        coats,
        texture: surfaceTexture,
        finish: paintFinish,
      },
    ],
  })
}

export function formatCurrency(value, countryOrRegion = 'US') {
  const region =
    typeof countryOrRegion === 'string' ? getRegion(countryOrRegion) : countryOrRegion
  const amount = Number.isFinite(Number(value)) ? Number(value) : 0
  return new Intl.NumberFormat(region.locale || 'en-US', {
    style: 'currency',
    currency: region.currencyCode || 'USD',
    maximumFractionDigits: 2,
  }).format(amount)
}

export function formatArea(value, countryOrRegion = 'US') {
  const region =
    typeof countryOrRegion === 'string' ? getRegion(countryOrRegion) : countryOrRegion
  const formatted = new Intl.NumberFormat(region.locale || 'en-US', {
    maximumFractionDigits: 1,
  }).format(value || 0)
  return `${formatted} ${region.areaUnit}`
}

export function formatPaintVolume(value) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value || 0)
}

export const formatGallons = formatPaintVolume

export function formatHours(value) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value)
}

export function makeQuoteId(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const seq = String(date.getHours() * 60 + date.getMinutes()).padStart(4, '0')
  return `CC-${y}${m}${d}-${seq}`
}

export function buildWhatsAppSummary({
  clientName,
  rooms,
  calc,
  country,
  paintTierName,
  companyName = 'CoatCraft',
}) {
  const region = getRegion(country)
  const roomNames = (rooms || []).map((r) => r.name).filter(Boolean).join(', ')
  const bomLines =
    calc.bom?.items?.length > 0
      ? `\n🛒 *BOM:* ${calc.bom.items.map((i) => `${i.name} ×${i.qty}`).join(' · ')}\n`
      : ''
  return (
    `🎨 *${companyName} — Painting Estimate*\n` +
    `--------------------------------\n` +
    `👤 Client: ${clientName || 'Valued Client'}\n` +
    `🏠 Rooms: ${calc.roomCount} (${roomNames || 'Scoped rooms'})\n` +
    `📐 Total Area: ${Math.round(calc.billableArea)} ${region.areaUnit}\n` +
    `🖌️ Paint: ${paintTierName || 'Premium'} · ~${formatPaintVolume(calc.paintNeeded)} ${region.liquid}\n` +
    (calc.addonsList?.length
      ? `✨ Add-ons: ${calc.addonsList.map((a) => a.name).join(', ')}\n`
      : '') +
    bomLines +
    `--------------------------------\n` +
    `💰 *Total: ${formatCurrency(calc.finalPrice, country)}*\n` +
    `🛡️ Deposit (${calc.depositPercent}%): ${formatCurrency(calc.depositRequired, country)}\n\n` +
    `Reply to approve this quote!`
  )
}
