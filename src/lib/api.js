/**
 * CoatCraft frontend → Vercel serverless API helpers.
 * Stripe secret never leaves the server (`/api/create-checkout-session`).
 */

function apiBase() {
  const fromEnv = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
  return fromEnv
}

/**
 * Create a Stripe Checkout Session for the quote deposit.
 * @returns {Promise<{ url: string, sessionId?: string, stripeCheckoutUrl?: string }>}
 */
export async function createStripeCheckoutSession({
  amount,
  currencyCode = 'USD',
  quoteId = '',
  clientName = 'Client',
  companyName = 'CoatCraft Painting',
  successUrl,
  cancelUrl,
} = {}) {
  const path = `${apiBase()}/api/create-checkout-session`
  const origin = typeof window !== 'undefined' ? window.location.origin : ''

  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amount,
      currency: currencyCode,
      quoteId,
      clientName,
      companyName,
      successUrl:
        successUrl ||
        `${origin}/?payment=success&quote=${encodeURIComponent(quoteId)}`,
      cancelUrl:
        cancelUrl ||
        `${origin}/?payment=cancelled&quote=${encodeURIComponent(quoteId)}`,
    }),
  })

  let data = null
  try {
    data = await res.json()
  } catch {
    data = null
  }

  if (!res.ok) {
    const msg =
      data?.error ||
      (res.status === 503
        ? 'Stripe checkout is not configured on the server yet.'
        : 'Failed to create deposit checkout link.')
    throw new Error(msg)
  }

  const url = data?.url || data?.stripeCheckoutUrl
  if (!url) throw new Error('Checkout session did not return a payment URL.')

  return {
    url,
    sessionId: data.sessionId,
    stripeCheckoutUrl: url,
  }
}

export function isStripeCheckoutProvider(provider) {
  return provider === 'stripe_checkout'
}
