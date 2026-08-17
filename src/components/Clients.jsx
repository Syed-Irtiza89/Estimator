import { MapPin, Phone, Plus } from 'lucide-react'

const SAMPLE = [
  { name: 'The Hart Residence', city: 'Austin, TX', jobs: 3 },
  { name: 'Willow Clinic', city: 'Manchester, UK', jobs: 1 },
  { name: 'Oak & Pine HOA', city: 'Denver, CO', jobs: 6 },
]

export default function Clients() {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-8 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6 lg:px-8 lg:pt-10">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Directory
          </p>
          <h1 className="mt-1 text-[28px] font-extrabold tracking-tight text-white lg:text-4xl">
            Clients
          </h1>
        </div>
        <button
          type="button"
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500 text-slate-950 transition active:scale-95"
          aria-label="Add client"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {SAMPLE.map((client) => (
          <li
            key={client.name}
            className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4"
          >
            <p className="text-lg font-bold tracking-tight text-slate-100">{client.name}</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin className="h-3.5 w-3.5" />
              {client.city}
            </p>
            <div className="mt-4 flex items-center justify-between">
              <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">
                {client.jobs} estimate{client.jobs === 1 ? '' : 's'}
              </span>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-slate-500">
                <Phone className="h-4 w-4" />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
