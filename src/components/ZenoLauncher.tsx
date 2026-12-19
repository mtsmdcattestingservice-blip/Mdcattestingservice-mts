import React, { useEffect, useState } from 'react';
import { MTS_ZENO_PRODUCT } from '../integrations/botpress/botpressConfig';
import {
  isMtsZenoDrawerOpen,
  openMtsZenoDrawer,
  subscribeMtsZenoDrawer,
} from '../integrations/zenoDrawerBus';
import { MtsZenoDrawer } from './MtsZenoDrawer';

export interface ZenoLauncherProps {
  offsetForBottomNav?: boolean;
}

export const ZenoLauncher: React.FC<ZenoLauncherProps> = ({ offsetForBottomNav = false }) => {
  const [drawerOpen, setDrawerOpen] = useState<boolean>(() => isMtsZenoDrawerOpen());
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    return subscribeMtsZenoDrawer((event) => {
      setDrawerOpen(event.isOpen);
    });
  }, []);

  return (
    <>
      <MtsZenoDrawer />
      {!drawerOpen && (
        <div
          className={`fixed ${
            offsetForBottomNav ? 'bottom-20 right-3' : 'bottom-5 right-4'
          } lg:bottom-6 lg:right-6 z-40 flex flex-col items-end gap-3 no-print`}
          style={{
            paddingBottom: 'env(safe-area-inset-bottom, 0px)',
            paddingRight: 'env(safe-area-inset-right, 0px)',
          }}
        >
          <button
            type="button"
            onClick={() => openMtsZenoDrawer()}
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
      )}
    </>
  );
};
