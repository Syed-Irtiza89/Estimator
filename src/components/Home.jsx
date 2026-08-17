import { ArrowRight, ClipboardList, Sparkles } from 'lucide-react'

export default function Home({ onNewEstimate, companyName }) {
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })

  return (
    <div className="mx-auto max-w-3xl px-4 pb-8 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6 lg:px-8 lg:pt-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
        {today}
      </p>
      <h1 className="mt-1 text-[28px] font-extrabold leading-tight tracking-tight text-white lg:text-4xl">
        Ready for the next room?
      </h1>
      <p className="mt-2 text-base text-slate-400">{companyName}</p>

      <button
        type="button"
        onClick={onNewEstimate}
        className="mt-8 flex h-14 w-full items-center justify-between rounded-2xl bg-emerald-500 px-5 text-left text-slate-950 shadow-xl shadow-emerald-500/20 transition active:scale-[0.98] lg:max-w-md"
      >
        <span className="flex items-center gap-3 text-lg font-bold">
          <ClipboardList className="h-5 w-5" />
          New estimate
        </span>
        <ArrowRight className="h-5 w-5" />
      </button>

      <section className="mt-8">
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-bold text-slate-200">On-site workflow</h2>
        </div>
        <ul className="space-y-2.5">
          {[
            { step: '01', title: 'Measure the room', copy: 'Length, width, and ceiling height.' },
            { step: '02', title: 'Tune coverage', copy: 'Adjust for texture, primer, and paint type.' },
            { step: '03', title: 'Send the quote', copy: 'PDF + WhatsApp in one tap.' },
          ].map((item) => (
            <li
              key={item.step}
              className="flex gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-4"
            >
              <span className="text-sm font-bold text-slate-600">{item.step}</span>
              <div>
                <p className="font-semibold text-slate-100">{item.title}</p>
                <p className="mt-0.5 text-sm text-slate-500">{item.copy}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
