const STORAGE_KEY = 'smartquote_history_v2'
const LEGACY_KEY = 'smartquote_history_v1'

export function loadQuoteHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    }
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy) {
      const parsed = JSON.parse(legacy)
      if (Array.isArray(parsed) && parsed.length) {
        saveQuoteHistory(parsed)
        return parsed
      }
    }
    return []
  } catch (err) {
    console.error('Error parsing quote history from LocalStorage', err)
    return []
  }
}

export function saveQuoteHistory(history) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history))
}

export function addQuoteToHistory(quote, history) {
  const updated = [quote, ...history]
  saveQuoteHistory(updated)
  return updated
}

export function updateQuoteInHistory(id, patch, history) {
  const updated = history.map((q) => {
    if (q.id !== id && q.quoteId !== id) return q
    return { ...q, ...patch }
  })
  saveQuoteHistory(updated)
  return updated
}

export function deleteQuoteFromHistory(id, history) {
  const updated = history.filter((q) => q.id !== id && q.quoteId !== id)
  saveQuoteHistory(updated)
  return updated
}

/** Normalize a stored quote so EstimatePDFModal always gets a consistent shape. */
export function toModalEstimate(quote, companyNameFallback = 'CoatCraft Painting') {
  if (!quote) return null

  const quoteId = quote.quoteId || quote.id || `CC-${Date.now()}`
  const date =
    quote.date ||
    quote.createdAt ||
    new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })

  const rooms = Array.isArray(quote.rooms) ? quote.rooms : null
  const primary = rooms?.[0]

  return {
    ...quote,
    id: quote.id || quoteId,
    quoteId,
    date,
    companyName: quote.companyName || companyNameFallback,
    clientName: quote.clientName || 'Client',
    clientAddress: quote.clientAddress || '',
    clientPhone: quote.clientPhone || '',
    projectNotes: quote.projectNotes || quote.notes || '',
    notes: quote.notes || quote.projectNotes || '',
    rooms: rooms || undefined,
    roomCount: quote.roomCount || rooms?.length || 1,
    roomScopes: quote.roomScopes || [],
    length: Number(quote.length ?? primary?.length) || 0,
    width: Number(quote.width ?? primary?.width) || 0,
    height: Number(quote.height ?? primary?.height) || 0,
    doors: Number(quote.doors ?? primary?.doors) || 0,
    windows: Number(quote.windows ?? primary?.windows) || 0,
    totalSqFt: Number(quote.totalSqFt) || 0,
    country: quote.country || 'US',
    unit: quote.unit,
    areaUnit: quote.areaUnit,
    liquid: quote.liquid,
    paintNeeded: Number(quote.paintNeeded ?? quote.gallonsNeeded) || 0,
    gallonsNeeded: Number(quote.gallonsNeeded ?? quote.paintNeeded) || 0,
    coverage: Number(quote.coverage ?? quote.coverageRate) || undefined,
    coverageRate: Number(quote.coverageRate ?? quote.coverage) || undefined,
    paintCost: Number(quote.paintCost) || 0,
    laborCost: Number(quote.laborCost) || 0,
    addonsCost: Number(quote.addonsCost) || 0,
    addonsList: quote.addonsList || [],
    selectedAddons: quote.selectedAddons || {},
    addonPrices: quote.addonPrices || {},
    baseTotal: Number(quote.baseTotal) || 0,
    marginAmount: Number(quote.marginAmount) || 0,
    marginPercent: Number(quote.marginPercent) || 0,
    taxPercent: Number(quote.taxPercent) || 0,
    taxAmount: Number(quote.taxAmount) || 0,
    discountType: quote.discountType || 'flat',
    discountValue: Number(quote.discountValue) || 0,
    discountAmount: Number(quote.discountAmount) || 0,
    depositPercent: Number(quote.depositPercent) || 0,
    depositRequired: Number(quote.depositRequired) || 0,
    finalPrice: Number(quote.finalPrice) || 0,
    coats: Number(quote.coats ?? primary?.coats) || 2,
    surfaceTexture: Number(quote.surfaceTexture ?? primary?.texture) || 1,
    paintFinish: quote.paintFinish || primary?.finish || 'Satin',
    paintTierId: quote.paintTierId || 'prem',
    paintTierName: quote.paintTierName || 'Premium Tier',
    paintTierBrand: quote.paintTierBrand || '',
    bom: quote.bom || null,
    companyLogo: quote.companyLogo || null,
    brandPrimary: quote.brandPrimary || '#F59E0B',
    brandAccent: quote.brandAccent || '#3B82F6',
    licenseNumber: quote.licenseNumber || '',
    companyPhone: quote.companyPhone || '',
    paymentProvider: quote.paymentProvider || 'none',
    paypalHandle: quote.paypalHandle || '',
    stripePaymentLink: quote.stripePaymentLink || '',
    depositPaymentUrl: quote.depositPaymentUrl || null,
    signatureDataUrl: quote.signatureDataUrl || null,
    signedAt: quote.signedAt || null,
    signedBy: quote.signedBy || null,
    status: quote.status || (quote.signatureDataUrl ? 'accepted' : 'pending'),
  }
}
