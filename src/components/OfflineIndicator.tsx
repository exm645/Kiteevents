import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 bg-[#2E143B] border border-[#F3BF48]/45 text-[#F6F1F8] px-4 py-2.5 text-xs shadow-2xl max-w-[92vw]"
    >
      <WifiOff className="w-4 h-4 text-[#F3BF48] shrink-0" aria-hidden="true" />
      <span>You are offline — showing saved Jashnika Events data.</span>
    </div>
  );
}
