import { supabase, isSupabaseConfigured } from './supabase'
import { loadQuoteHistory, saveQuoteHistory } from './quoteHistory'

function quoteToRow(quote, userId) {
  const localId = String(quote.id || quote.quoteId)
  return {
    user_id: userId,
    local_id: localId,
    quote_code: quote.quoteId || quote.id || localId,
    client_name: quote.clientName || 'Client',
    client_phone: quote.clientPhone || '',
    client_address: quote.clientAddress || '',
    country: quote.country || 'US',
    status: quote.status === 'accepted' ? 'accepted' : 'pending',
    final_price: Number(quote.finalPrice) || 0,
    deposit_required: Number(quote.depositRequired) || 0,
    signed_at: quote.signedAt || null,
    signed_by: quote.signedBy || null,
    payload: quote,
    updated_at: new Date().toISOString(),
  }
}

function rowToQuote(row) {
  const payload = row.payload && typeof row.payload === 'object' ? row.payload : {}
  return {
    ...payload,
    id: row.local_id || payload.id,
    quoteId: row.quote_code || payload.quoteId || row.local_id,
    clientName: row.client_name || payload.clientName,
    clientPhone: row.client_phone ?? payload.clientPhone,
    clientAddress: row.client_address ?? payload.clientAddress,
    country: row.country || payload.country || 'US',
    status: row.status || payload.status || 'pending',
    finalPrice: Number(row.final_price ?? payload.finalPrice) || 0,
    depositRequired: Number(row.deposit_required ?? payload.depositRequired) || 0,
    signedAt: row.signed_at || payload.signedAt || null,
    signedBy: row.signed_by || payload.signedBy || null,
    _cloudUpdatedAt: row.updated_at,
  }
}

export async function getSessionUser() {
  if (!supabase) return null
  const { data } = await supabase.auth.getUser()
  return data?.user || null
}

export async function upsertQuoteToCloud(quote) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, reason: 'not_configured' }
  const user = await getSessionUser()
  if (!user) return { ok: false, reason: 'not_authenticated' }

  const row = quoteToRow(quote, user.id)
  const { error } = await supabase.from('quotes').upsert(row, {
    onConflict: 'user_id,local_id',
  })

  if (error) {
    console.warn('Cloud quote upsert failed:', error.message)
    return { ok: false, reason: error.message }
  }
  return { ok: true }
}

export async function deleteQuoteFromCloud(localId) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, reason: 'not_configured' }
  const user = await getSessionUser()
  if (!user) return { ok: false, reason: 'not_authenticated' }

  const { error } = await supabase
    .from('quotes')
    .delete()
    .eq('user_id', user.id)
    .eq('local_id', String(localId))

  if (error) {
    console.warn('Cloud quote delete failed:', error.message)
    return { ok: false, reason: error.message }
  }
  return { ok: true }
}

/**
 * Pull cloud quotes and merge with local history (newer updated_at wins).
 */
export async function syncQuotesFromCloud() {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, reason: 'not_configured', history: loadQuoteHistory() }
  }
  const user = await getSessionUser()
  if (!user) {
    return { ok: false, reason: 'not_authenticated', history: loadQuoteHistory() }
  }

  const { data, error } = await supabase
    .from('quotes')
    .select('*')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })

  if (error) {
    console.warn('Cloud quote fetch failed:', error.message)
    return { ok: false, reason: error.message, history: loadQuoteHistory() }
  }

  const local = loadQuoteHistory()
  const byId = new Map()

  for (const q of local) {
    const id = String(q.id || q.quoteId)
    byId.set(id, { ...q, _localUpdatedAt: q._cloudUpdatedAt || q.createdAt || '' })
  }

  for (const row of data || []) {
    const remote = rowToQuote(row)
    const id = String(remote.id || remote.quoteId)
    const existing = byId.get(id)
    if (!existing) {
      byId.set(id, remote)
      continue
    }
    const remoteTs = Date.parse(row.updated_at || '') || 0
    const localTs = Date.parse(existing._cloudUpdatedAt || existing.updatedAt || '') || 0
    byId.set(id, remoteTs >= localTs ? remote : existing)
  }

  const merged = Array.from(byId.values()).sort((a, b) => {
    const ta = Date.parse(a._cloudUpdatedAt || a.createdAt || a.date || '') || 0
    const tb = Date.parse(b._cloudUpdatedAt || b.createdAt || b.date || '') || 0
    return tb - ta
  })

  saveQuoteHistory(merged)
  return { ok: true, history: merged, count: merged.length }
}

/**
 * Push all local quotes that aren't yet on the cloud (best-effort).
 */
export async function pushLocalQuotesToCloud(history) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, reason: 'not_configured' }
  const user = await getSessionUser()
  if (!user) return { ok: false, reason: 'not_authenticated' }

  const list = Array.isArray(history) ? history : loadQuoteHistory()
  let pushed = 0
  for (const quote of list) {
    const result = await upsertQuoteToCloud(quote)
    if (result.ok) pushed += 1
  }
  return { ok: true, pushed }
}

export async function upsertProfileSettings(settings) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, reason: 'not_configured' }
  const user = await getSessionUser()
  if (!user) return { ok: false, reason: 'not_authenticated' }

  const patch = {
    id: user.id,
    email: user.email,
    company_name: settings.companyName,
    company_phone: settings.companyPhone,
    company_logo: settings.companyLogo,
    brand_primary: settings.brandPrimary,
    brand_accent: settings.brandAccent,
    license_number: settings.licenseNumber,
    payment_provider: settings.paymentProvider,
    paypal_handle: settings.paypalHandle,
    stripe_payment_link: settings.stripePaymentLink,
    country: settings.country,
    settings: {
      paintPrice: settings.paintPrice,
      laborRate: settings.laborRate,
      marginPercent: settings.marginPercent,
      depositPercent: settings.depositPercent,
      taxPercent: settings.taxPercent,
      discountValue: settings.discountValue,
      discountType: settings.discountType,
      selectedTier: settings.selectedTier,
      addonPrices: settings.addonPrices,
    },
  }

  const { error } = await supabase.from('profiles').upsert(patch, { onConflict: 'id' })
  if (error) {
    console.warn('Profile sync failed:', error.message)
    return { ok: false, reason: error.message }
  }
  return { ok: true }
}

export async function loadProfileSettings() {
  if (!isSupabaseConfigured || !supabase) return null
  const user = await getSessionUser()
  if (!user) return null

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle()

  if (error || !data) return null

  return {
    companyName: data.company_name,
    companyPhone: data.company_phone,
    companyLogo: data.company_logo,
    brandPrimary: data.brand_primary,
    brandAccent: data.brand_accent,
    licenseNumber: data.license_number,
    paymentProvider: data.payment_provider,
    paypalHandle: data.paypal_handle,
    stripePaymentLink: data.stripe_payment_link,
    country: data.country,
    ...(data.settings || {}),
  }
}
