import React, { useEffect, useState } from 'react';
import { AlertCircle, RefreshCw, X } from 'lucide-react';
import { MTS_ZENO_PRODUCT } from '../integrations/botpress/botpressConfig';
import {
  getZenoState,
  initializeZeno,
  openZenoChat,
  retryZenoInitialization,
  subscribeZenoState,
  type ZenoRuntimeState,
} from '../integrations/botpress/botpressLoader';

export interface ZenoLauncherProps {
  offsetForBottomNav?: boolean;
}

export const ZenoLauncher: React.FC<ZenoLauncherProps> = ({ offsetForBottomNav = false }) => {
  const [zenoState, setZenoState] = useState<ZenoRuntimeState>(() => getZenoState());
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [showUnavailableNotice, setShowUnavailableNotice] = useState(false);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeZenoState((next) => {
      setZenoState(next);
      if (next.status === 'ready') {
        setShowUnavailableNotice(false);
      }
    });

    // Mark custom launcher active so Botpress's default launcher button does not duplicate behind it
    document.documentElement.classList.add('mts-zeno-launcher-mounted');

    // Defer Botpress initialization slightly so initial page paint is completely unblocked
    const timer = window.setTimeout(() => {
      void initializeZeno();
    }, 150);

    return () => {
      window.clearTimeout(timer);
      unsubscribe();
      document.documentElement.classList.remove('mts-zeno-launcher-mounted');
    };
  }, []);

  const handleOpen = async () => {
    if (zenoState.status === 'error') {
      setShowUnavailableNotice(true);
      return;
    }
    const opened = await openZenoChat();
    if (!opened) {
      setShowUnavailableNotice(true);
    }
  };

  const handleRetry = async () => {
    setRetrying(true);
    try {
      const instance = await retryZenoInitialization();
      if (instance) {
        setShowUnavailableNotice(false);
        await openZenoChat();
      } else {
        setShowUnavailableNotice(true);
      }
    } finally {
      setRetrying(false);
    }
  };

  // Hide custom floating launcher while the real Botpress Webchat window is open
  if (zenoState.isOpen) {
    return null;
  }

  return (
    <div
      className={`fixed ${
        offsetForBottomNav ? 'bottom-20 right-3' : 'bottom-5 right-4'
      } lg:bottom-6 lg:right-6 z-40 flex flex-col items-end gap-3 no-print`}
      style={{
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
    >
      {/* Non-destructive failure notice if Botpress is temporarily unreachable */}
      {showUnavailableNotice && zenoState.status === 'error' && (
        <div
          role="status"
          aria-live="polite"
          className="w-[290px] sm:w-[320px] rounded-xl bg-white dark:bg-[#071A3D] border border-slate-200 dark:border-slate-700 shadow-xl p-4 text-left"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#0D47C9] dark:text-[#F4B728] mt-0.5 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <div className="text-xs font-bold text-[#111827] dark:text-white">
                  {MTS_ZENO_PRODUCT.name}
                </div>
                <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed">
                  {zenoState.userMessage || MTS_ZENO_PRODUCT.unavailableMessage}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowUnavailableNotice(false)}
              aria-label="Dismiss Zeno availability notice"
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-md transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleRetry}
              disabled={retrying}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D47C9] hover:bg-[#0A3BA8] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{retrying ? 'Retrying...' : 'Try Again'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Floating Ask Zeno Launcher Button */}
      <button
        type="button"
        onClick={handleOpen}
        aria-label="Ask Zeno — Open MTS Zeno AI MDCAT Guide"
        title="Ask Zeno — Your AI-Powered MDCAT Guide"
        className="mts-zeno-launcher-btn group inline-flex items-center gap-3 rounded-full bg-[#071A3D] hover:bg-[#0D47C9] text-white border border-[#F4B728]/50 shadow-lg hover:shadow-xl p-1.5 sm:pr-5 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4B728] cursor-pointer"
      >
        <span className="relative flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-[#071A3D] ring-2 ring-[#F4B728]/80 overflow-hidden shrink-0">
          {!avatarFailed ? (
            <img
              src={MTS_ZENO_PRODUCT.avatarUrl}
              alt="MTS Zeno AI avatar"
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-xs font-bold tracking-wider text-[#F4B728]">MTS</span>
          )}
        </span>

        <span className="hidden sm:flex flex-col items-start text-left leading-tight">
          <span className="text-sm font-bold text-white whitespace-nowrap">Ask Zeno</span>
          <span className="text-[11px] font-medium text-blue-200 whitespace-nowrap">
            MTS AI Guide
          </span>
        </span>
      </button>
    </div>
  );
};
