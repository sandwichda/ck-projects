import { useState } from 'react';
import { BottomNav, type Tab } from './components/BottomNav';
import { MiniPlayer } from './components/MiniPlayer';
import { DiscoverView } from './views/DiscoverView';
import { PlaylistsView } from './views/PlaylistsView';

export function App() {
  const [tab, setTab] = useState<Tab>('discover');

  return (
    <div className="flex h-[100dvh] flex-col">
      <main className="flex-1 overflow-y-auto">
        {tab === 'discover' ? <DiscoverView /> : <PlaylistsView />}
      </main>
      <MiniPlayer />
      <BottomNav tab={tab} onChange={setTab} />
    </div>
  );
}
