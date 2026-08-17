/**
 * Deposit payment helpers:
 * - PayPal.me / static Stripe Payment Link (client-side, no secrets)
 * - Dynamic Stripe Checkout via Vercel API (`stripe_checkout`)
 */

import { createStripeCheckoutSession, isStripeCheckoutProvider } from './api'

export const PAYMENT_PROVIDERS = [
  { id: 'none', label: 'Off — hide Pay Deposit button' },
  { id: 'paypal', label: 'PayPal.me' },
  { id: 'stripe_link', label: 'Stripe Payment Link (fixed amount)' },
  { id: 'stripe_checkout', label: 'Stripe Checkout (dynamic deposit)' },
]

export function sanitizePaypalHandle(value) {
  return String(value || '')
    .trim()
    .replace(/^@/, '')
    .replace(/^https?:\/\/(www\.)?paypal\.me\//i, '')
    .replace(/\/.*$/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
}

/**
 * Sync URL builders only (PayPal / static Stripe link).
 * For `stripe_checkout`, returns null — call `resolveDepositPaymentUrl` instead.
 */
export function buildDepositPaymentUrl({
  provider = 'none',
  paypalHandle = '',
  stripePaymentLink = '',
  amount = 0,
  currencyCode = 'USD',
  quoteId = '',
  clientName = '',
}) {
  const dollars = Math.max(0, Number(amount) || 0)
  if (dollars <= 0 || provider === 'none') return null
  if (isStripeCheckoutProvider(provider)) return null

  if (provider === 'paypal') {
    const handle = sanitizePaypalHandle(paypalHandle)
    if (!handle) return null
    const amt = dollars.toFixed(2)
    return `https://paypal.me/${encodeURIComponent(handle)}/${amt}`
  }

  if (provider === 'stripe_link') {
    const base = String(stripePaymentLink || '').trim()
    if (!base.startsWith('http')) return null
    try {
      const url = new URL(base)
      if (quoteId) url.searchParams.set('client_reference_id', String(quoteId).slice(0, 200))
      url.searchParams.set('utm_source', 'coatcraft')
      url.searchParams.set('utm_content', 'deposit')
      url.searchParams.set('coatcraft_amount', dollars.toFixed(2))
      if (clientName) url.searchParams.set('coatcraft_client', String(clientName).slice(0, 80))
      if (currencyCode) url.searchParams.set('coatcraft_currency', currencyCode)
      return url.toString()
    } catch {
      return null
    }
  }

  return null
}

/**
 * Resolve a deposit URL, creating a Stripe Checkout Session when needed.
 */
export async function resolveDepositPaymentUrl({
  provider = 'none',
  paypalHandle = '',
  stripePaymentLink = '',
  amount = 0,
  currencyCode = 'USD',
  quoteId = '',
  clientName = '',
  companyName = 'CoatCraft Painting',
  existingUrl = null,
} = {}) {
  if (existingUrl && String(existingUrl).startsWith('http')) {
    return { url: existingUrl, source: 'cached' }
  }

  if (isStripeCheckoutProvider(provider)) {
    const session = await createStripeCheckoutSession({
      amount,
      currencyCode,
      quoteId,
      clientName,
      companyName,
    })
    return { url: session.url, source: 'stripe_checkout', sessionId: session.sessionId }
  }

  const syncUrl = buildDepositPaymentUrl({
    provider,
    paypalHandle,
    stripePaymentLink,
    amount,
    currencyCode,
    quoteId,
    clientName,
  })

  if (!syncUrl) return { url: null, source: 'none' }
  return { url: syncUrl, source: provider }
}

export function paymentProviderLabel(provider) {
  return PAYMENT_PROVIDERS.find((p) => p.id === provider)?.label || 'Payments'
}

export { isStripeCheckoutProvider }
