import React, { useEffect, useState } from 'react';
import { MessageSquare, Loader2 } from 'lucide-react';
import {
  getZenoState,
  openZenoChat,
  subscribeZenoState,
  type ZenoRuntimeState,
} from '../integrations/botpress/botpressLoader';

export interface ZenoCTAProps {
  label?: string;
  variant?: 'primary' | 'secondary' | 'outline-light' | 'navy';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  onUnavailable?: () => void;
}

export const ZenoCTA: React.FC<ZenoCTAProps> = ({
  label = 'Ask Zeno AI',
  variant = 'primary',
  size = 'md',
  className = '',
  onUnavailable,
}) => {
  const [zenoState, setZenoState] = useState<ZenoRuntimeState>(() => getZenoState());
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    return subscribeZenoState(setZenoState);
  }, []);

  const handleClick = async () => {
    setOpening(true);
    try {
      const ok = await openZenoChat();
      if (!ok) {
        onUnavailable?.();
      }
    } finally {
      setOpening(false);
    }
  };

  const sizeClasses =
    size === 'sm'
      ? 'px-4 py-2 text-xs'
      : size === 'lg'
        ? 'px-6 py-3.5 text-sm'
        : 'px-5 py-2.5 text-xs';

  const variantClasses =
    variant === 'primary'
      ? 'bg-[#0D47C9] hover:bg-[#0A3BA8] text-white shadow-sm'
      : variant === 'navy'
        ? 'bg-[#071A3D] hover:bg-[#0D2857] text-white shadow-sm'
        : variant === 'outline-light'
          ? 'bg-white/5 hover:bg-white/15 text-white border border-white/30 hover:border-[#F4B728]'
          : 'bg-white hover:bg-[#F6F8FC] text-[#071A3D] border border-slate-200 shadow-sm';

  const isBusy = opening || zenoState.status === 'loading';

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={`${label} — Open MTS Zeno live chat`}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold tracking-wide transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] cursor-pointer ${sizeClasses} ${variantClasses} ${className}`}
    >
      {isBusy ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        <MessageSquare className="w-4 h-4 shrink-0 text-[#F4B728]" aria-hidden="true" />
      )}
      <span>{isBusy ? 'Connecting to Zeno...' : label}</span>
    </button>
  );
};
