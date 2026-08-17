export function NumberField({
  id,
  label,
  unit,
  value,
  onChange,
  prefix,
  min = 0,
  step = 'any',
  compact = false,
}) {
  return (
    <label htmlFor={id} className="block min-w-0">
      <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
        {label}
      </span>
      <div className="relative">
        {prefix ? (
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold text-stone-400">
            {prefix}
          </span>
        ) : null}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          step={step}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`h-14 w-full rounded-2xl border border-stone-200/80 bg-white text-lg font-semibold text-stone-950 shadow-[0_1px_2px_rgba(12,10,9,0.04)] outline-none transition placeholder:text-stone-300 focus:border-stone-900 focus:ring-4 focus:ring-stone-900/10 ${
            prefix ? (prefix.length > 1 ? 'pl-12 pr-16' : 'pl-9 pr-16') : compact ? 'px-3 pr-9' : unit && String(unit).includes(' ') ? 'px-4 pr-16' : 'px-4 pr-14'
          }`}
        />
        {unit ? (
          <span
            className={`pointer-events-none absolute top-1/2 -translate-y-1/2 font-medium text-stone-400 ${
              compact ? 'right-2.5 text-xs' : 'right-4 text-sm'
            }`}
          >
            {unit}
          </span>
        ) : null}
      </div>
    </label>
  )
}

export function StepperField({ label, value, onChange, min = 0, max = 99 }) {
  const n = Number.parseInt(value, 10) || 0

  const bump = (delta) => {
    const next = Math.min(max, Math.max(min, n + delta))
    onChange(String(next))
  }

  return (
    <div className="rounded-2xl border border-stone-200/80 bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(12,10,9,0.04)]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">
        {label}
      </p>
      <div className="mt-3 flex items-center justify-between gap-3">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          onClick={() => bump(-1)}
          disabled={n <= min}
          className="flex h-12 w-12 items-center justify-center rounded-xl bg-stone-100 text-2xl font-medium text-stone-900 transition active:scale-95 disabled:opacity-30"
        >
          −
        </button>
        <span className="tabular min-w-8 text-center text-2xl font-bold tracking-tight text-stone-950">
          {n}
        </span>
        <button
          type="button"
          aria-label={`Increase ${label}`}
          onClick={() => bump(1)}
          disabled={n >= max}
          className="flex h-12 w-12 items-center justify-center rounded-xl bg-stone-900 text-2xl font-medium text-white transition active:scale-95 disabled:opacity-30"
        >
          +
        </button>
      </div>
    </div>
  )
}

export function SectionCard({ index, title, hint, children }) {
  return (
    <section className="rounded-[1.5rem] border border-stone-200/70 bg-white/80 p-5 shadow-[0_8px_30px_rgba(12,10,9,0.04)] backdrop-blur-sm">
      <header className="mb-5 flex items-start gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-950 text-[11px] font-bold tracking-wide text-white">
          {index}
        </span>
        <div>
          <h2 className="text-[15px] font-bold tracking-tight text-stone-950">{title}</h2>
          {hint ? <p className="mt-0.5 text-sm text-stone-500">{hint}</p> : null}
        </div>
      </header>
      {children}
    </section>
  )
}
