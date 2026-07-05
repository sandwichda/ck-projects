export type Tab = 'discover' | 'playlists';

function CompassIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8}>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" fill={active ? 'currentColor' : 'none'} strokeLinejoin="round" />
    </svg>
  );
}

function ListIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round">
      <path d="M8 7h12M8 12h12M8 17h8" />
      <circle cx="4" cy="7" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="17" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function BottomNav({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  const items: { id: Tab; label: string; icon: (a: boolean) => React.ReactNode }[] = [
    { id: 'discover', label: 'Discover', icon: (a) => <CompassIcon active={a} /> },
    { id: 'playlists', label: 'Playlists', icon: (a) => <ListIcon active={a} /> },
  ];
  return (
    <nav className="flex border-t border-cream-300 bg-cream-100/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      {items.map((item) => {
        const active = tab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-semibold transition-colors ${
              active ? 'text-sage-700' : 'text-bark-400 hover:text-bark-600'
            }`}
          >
            {item.icon(active)}
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
