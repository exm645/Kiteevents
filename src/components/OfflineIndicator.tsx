import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 bg-[#1F1A15] border border-[#E9B95C]/45 text-[#FAF5EE] px-4 py-2.5 text-xs shadow-2xl max-w-[92vw]"
    >
      <WifiOff className="w-4 h-4 text-[#E9B95C] shrink-0" aria-hidden="true" />
      <span>You are offline — showing saved Jashnika Events data.</span>
    </div>
  );
}
