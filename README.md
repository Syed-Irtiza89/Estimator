# Estimator (CoatCraft)

Mobile-first B2B painting estimator PWA for contractors — multi-room quotes, PDF invoices, e-sign, BOM, branding, and optional Supabase cloud sync + Stripe Checkout.

## Stack

- React + Vite + Tailwind CSS
- html2pdf.js · react-signature-canvas · Supabase Auth
- Vercel serverless Stripe Checkout (`api/create-checkout-session.js`)

## Setup

```bash
npm install
cp .env.example .env
npm run dev
```

### Environment

See `.env.example`:

- `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` — cloud sync
- `STRIPE_SECRET_KEY` / `APP_FRONTEND_URL` — dynamic deposit Checkout (Vercel)

Run `supabase/schema.sql` in the Supabase SQL Editor before using Sync.

## Live

https://smartquote-roan.vercel.app
