/**
 * Vercel Serverless — Stripe Checkout Session for CoatCraft deposits.
 * Secret key stays server-side (STRIPE_SECRET_KEY). Never expose sk_ in Vite.
 */
import Stripe from 'stripe'

function setCors(res, origin) {
  const configured = process.env.APP_FRONTEND_URL
  const allow = configured || origin || '*'
  res.setHeader('Access-Control-Allow-Origin', allow)
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
}

function toMinorUnits(amount) {
  const n = Number(amount)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.round(n * 100)
}

export default async function handler(req, res) {
  setCors(res, req.headers.origin)

  if (req.method === 'OPTIONS') {
    return res.status(204).end()
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const secret = process.env.STRIPE_SECRET_KEY
  if (!secret) {
    return res.status(503).json({
      error:
        'Stripe is not configured. Set STRIPE_SECRET_KEY in Vercel Environment Variables.',
    })
  }

  let body = req.body
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch {
      return res.status(400).json({ error: 'Invalid JSON body.' })
    }
  }

  const {
    amount,
    currency = 'usd',
    quoteId = '',
    clientName = 'Client',
    companyName = 'CoatCraft Painting',
    successUrl,
    cancelUrl,
  } = body || {}

  const unitAmount = toMinorUnits(amount)
  if (unitAmount < 50) {
    return res.status(400).json({
      error: 'Deposit amount must be at least 0.50 in the selected currency.',
    })
  }

  const currencyCode = String(currency || 'usd')
    .trim()
    .toLowerCase()
    .slice(0, 3)

  const proto = req.headers['x-forwarded-proto'] || 'https'
  const host = req.headers['x-forwarded-host'] || req.headers.host
  const fallbackOrigin = host ? `${proto}://${host}` : 'http://localhost:5173'
  const configuredOrigin = process.env.APP_FRONTEND_URL || fallbackOrigin

  const okUrl =
    successUrl ||
    `${configuredOrigin}/?payment=success&quote=${encodeURIComponent(quoteId)}`
  const noUrl =
    cancelUrl ||
    `${configuredOrigin}/?payment=cancelled&quote=${encodeURIComponent(quoteId)}`

  try {
    const stripe = new Stripe(secret)

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: currencyCode,
            unit_amount: unitAmount,
            product_data: {
              name: `Advance deposit — ${clientName}`,
              description: quoteId
                ? `${companyName} · Quote ${quoteId}`
                : `${companyName} painting deposit`,
            },
          },
        },
      ],
      success_url: okUrl.includes('{CHECKOUT_SESSION_ID}')
        ? okUrl
        : `${okUrl}${okUrl.includes('?') ? '&' : '?'}session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: noUrl,
      metadata: {
        quote_id: String(quoteId).slice(0, 200),
        client_name: String(clientName).slice(0, 200),
        source: 'coatcraft',
      },
      client_reference_id: String(quoteId || '').slice(0, 200) || undefined,
    })

    return res.status(200).json({
      sessionId: session.id,
      stripeCheckoutUrl: session.url,
      url: session.url,
    })
  } catch (err) {
    console.error('[create-checkout-session]', err)
    return res.status(500).json({
      error: err?.message || 'Failed to create Stripe Checkout session.',
    })
  }
}
