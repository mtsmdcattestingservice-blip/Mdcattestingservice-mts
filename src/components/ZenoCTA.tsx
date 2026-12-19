import React from 'react';
import { MessageSquare } from 'lucide-react';
import { openMtsZenoDrawer } from '../integrations/zenoDrawerBus';

export interface ZenoCTAProps {
  label?: string;
  variant?: 'primary' | 'secondary' | 'outline-light' | 'navy';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  initialPrompt?: string;
  onUnavailable?: () => void;
}

export const ZenoCTA: React.FC<ZenoCTAProps> = ({
  label = 'Ask Zeno AI',
  variant = 'primary',
  size = 'md',
  className = '',
  initialPrompt,
}) => {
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

  return (
    <button
      type="button"
      onClick={() => openMtsZenoDrawer(initialPrompt)}
      aria-label={`${label} — Open MTS Zeno live chat`}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold tracking-wide transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] cursor-pointer ${sizeClasses} ${variantClasses} ${className}`}
    >
      <MessageSquare className="w-4 h-4 shrink-0 text-[#F4B728]" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
};
