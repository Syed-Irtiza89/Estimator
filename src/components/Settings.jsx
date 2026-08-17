import { getRegion, regionSettings } from '../lib/regions'

const fieldClass =
  'h-14 w-full appearance-none rounded-2xl border border-slate-800 bg-slate-950 px-4 text-lg font-semibold text-slate-100 outline-none transition focus:border-emerald-500'

export default function Settings({
  companyName,
  onCompanyNameChange,
  country,
  onCountryChange,
  defaultPaintPrice,
  defaultLaborRate,
  onPaintPriceChange,
  onLaborRateChange,
}) {
  const region = getRegion(country)

  return (
    <div className="mx-auto max-w-2xl px-4 pb-8 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6 lg:px-8 lg:pt-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
        Preferences
      </p>
      <h1 className="mt-1 text-[28px] font-extrabold tracking-tight text-white lg:text-4xl">
        Settings
      </h1>

      <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <label htmlFor="company" className="block">
          <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Company name
          </span>
          <input
            id="company"
            type="text"
            value={companyName}
            onChange={(e) => onCompanyNameChange(e.target.value)}
            className={fieldClass}
          />
        </label>
      </section>

      <section className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <label htmlFor="country" className="block">
          <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Country standard
          </span>
          <select
            id="country"
            value={country}
            onChange={(e) => onCountryChange(e.target.value)}
            className={fieldClass}
          >
            {Object.keys(regionSettings).map((key) => (
              <option key={key} value={key} className="bg-slate-900">
                {regionSettings[key].label}
              </option>
            ))}
          </select>
        </label>
        <p className="mt-3 text-sm text-slate-500">
          {region.unit === 'ft'
            ? 'Imperial: feet, gallons, 350 sq ft coverage.'
            : 'Metric: metres, litres, 10 sq m coverage.'}
        </p>
      </section>

      <section className="mt-4 space-y-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <h2 className="text-[15px] font-bold text-slate-100">Default rates</h2>
        <p className="text-sm text-slate-500">Applied when you change country or start fresh.</p>
        <label className="block">
          <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Paint ({region.currency} / {region.liquidShort})
          </span>
          <input
            type="number"
            inputMode="decimal"
            value={defaultPaintPrice}
            onChange={(e) => onPaintPriceChange(e.target.value)}
            className={fieldClass}
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Labor ({region.currency} / hr)
          </span>
          <input
            type="number"
            inputMode="decimal"
            value={defaultLaborRate}
            onChange={(e) => onLaborRateChange(e.target.value)}
            className={fieldClass}
          />
        </label>
      </section>

      <p className="mt-6 text-center text-xs text-slate-600">CoatCraft Pro · v1.0</p>
    </div>
  )
}
