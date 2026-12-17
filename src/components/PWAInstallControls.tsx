import React from 'react';
import { Download, WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { canInstall, promptInstall } = usePWAInstall();
  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => void promptInstall()}
      className={`inline-flex items-center gap-1.5 rounded-lg bg-[#F4B728] hover:bg-amber-400 text-[#071A3D] font-bold transition shadow-xs ${
        compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
      }`}
      title="Install MTS MDCAT App to your Home Screen"
    >
      <Download className="w-3.5 h-3.5" />
      <span>{compact ? 'Install App' : 'Install MTS App'}</span>
    </button>
  );
};

export const OfflineIndicator: React.FC = () => {
  const { isOnline } = usePWAInstall();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 lg:bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-xl bg-amber-600 text-white px-3.5 py-2 text-xs font-bold shadow-lg"
    >
      <WifiOff className="w-4 h-4" />
      Offline Mode — Cached notes &amp; study tools remain available
    </div>
  );
};
