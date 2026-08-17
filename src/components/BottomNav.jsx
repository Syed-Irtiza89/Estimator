import { ClipboardList, Home, Settings, Users } from 'lucide-react'

const ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'estimates', label: 'Estimates', icon: ClipboardList },
  { id: 'clients', label: 'Clients', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export default function BottomNav({ active, onChange }) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-800 bg-slate-900/95 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-xl"
      aria-label="Primary"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = active === id
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onChange(id)}
                className="flex h-14 w-full flex-col items-center justify-center gap-0.5 transition active:scale-95"
              >
                <Icon
                  className={`h-6 w-6 ${isActive ? 'text-emerald-400' : 'text-slate-500'}`}
                  strokeWidth={isActive ? 2.4 : 1.8}
                />
                <span
                  className={`text-[11px] font-semibold ${
                    isActive ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  {label}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
