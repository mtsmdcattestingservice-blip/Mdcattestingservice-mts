import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import {
  MTS_ZENO_PRODUCT,
  ZENO_FEATURE_CARDS,
  ZENO_QUICK_PROMPTS,
} from '../integrations/botpress/botpressConfig';
import {
  getZenoState,
  openZenoChat,
  subscribeZenoState,
  type ZenoRuntimeState,
} from '../integrations/botpress/botpressLoader';
import { ZenoCTA } from './ZenoCTA';

export const ZenoSection: React.FC = () => {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [zenoState, setZenoState] = useState<ZenoRuntimeState>(() => getZenoState());
  const [unavailableHint, setUnavailableHint] = useState(false);

  useEffect(() => {
    return subscribeZenoState((next) => {
      setZenoState(next);
      if (next.status === 'ready') {
        setUnavailableHint(false);
      }
    });
  }, []);

  const handleQuickPromptClick = async () => {
    const opened = await openZenoChat();
    if (!opened) {
      setUnavailableHint(true);
    }
  };

  return (
    <section
      id="ask-zeno"
      aria-labelledby="zeno-section-heading"
      className="bg-white dark:bg-[#0B1730] border-b border-slate-200 dark:border-slate-800 py-16 lg:py-20"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-12 space-y-12">
        {/* Top Asymmetric Showcase: MTS Zeno Identity + Value Proposition */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left: MTS Zeno Product Card */}
          <div className="lg:col-span-5 bg-[#071A3D] rounded-2xl p-6 sm:p-8 text-white border border-[#1E3A6D] shadow-lg flex flex-col items-center text-center gap-5">
            <div className="w-40 h-40 sm:w-48 sm:h-48 rounded-2xl overflow-hidden bg-[#041028] ring-2 ring-[#F4B728]/70 shadow-md flex items-center justify-center shrink-0">
              {!avatarFailed ? (
                <img
                  src={MTS_ZENO_PRODUCT.avatarUrl}
                  alt="MTS Zeno — Your AI-Powered MDCAT Guide"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center p-4 text-center">
                  <span className="text-3xl font-bold text-[#F4B728] font-display">MTS</span>
                  <span className="text-xs font-semibold text-blue-200 mt-1">MTS Zeno</span>
                </div>
              )}
            </div>

            <div className="space-y-2 max-w-sm">
              <div className="text-xs font-semibold text-[#F4B728] tracking-wide">
                {MTS_ZENO_PRODUCT.brand} · {MTS_ZENO_PRODUCT.motto}
              </div>
              <h3 className="font-display text-2xl font-bold text-white">
                {MTS_ZENO_PRODUCT.name}
              </h3>
              <p className="text-xs font-medium text-blue-200">
                {MTS_ZENO_PRODUCT.tagline}
              </p>
              <p className="text-sm text-slate-200 leading-relaxed pt-2">
                {MTS_ZENO_PRODUCT.greeting}
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                {MTS_ZENO_PRODUCT.supportingText}
              </p>
            </div>

            <div className="w-full pt-1">
              <ZenoCTA
                label="Ask Zeno Now"
                variant="primary"
                size="lg"
                className="w-full"
                onUnavailable={() => setUnavailableHint(true)}
              />
            </div>

            {unavailableHint && zenoState.status === 'error' && (
              <p role="status" className="text-xs text-amber-300">
                {zenoState.userMessage || MTS_ZENO_PRODUCT.unavailableMessage}
              </p>
            )}
          </div>

          {/* Right: Editorial Overview & 6 Feature Cards */}
          <div className="lg:col-span-7 space-y-7">
            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#0D47C9] dark:text-[#60A5FA]">
                Zeno by MTS · Your AI-Powered MDCAT Guide
              </div>
              <h2
                id="zeno-section-heading"
                className="font-display text-3xl sm:text-4xl font-bold text-[#111827] dark:text-white leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Meet Zeno — Your MTS AI Guide
              </h2>
              <p className="text-sm sm:text-base text-[#64748B] dark:text-slate-300 leading-relaxed max-w-2xl">
                Need help with MDCAT preparation? Ask Zeno. Get guidance across subjects, understand difficult concepts, review your preparation strategy, and navigate MTS resources through one intelligent assistant.
              </p>
            </div>

            {/* 6 Academic Capability Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {ZENO_FEATURE_CARDS.map((card) => (
                <div
                  key={card.id}
                  className="bg-[#F6F8FC] dark:bg-[#101F3F] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5 transition-colors hover:border-[#2563EB]/60"
                >
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono-tabular text-xs font-semibold text-[#0D47C9] dark:text-[#F4B728]">
                      {card.number}.
                    </span>
                    <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                      {card.title}
                    </h3>
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed">
                    {card.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Quick AI Prompts Bar — Opens Real Botpress Webchat */}
        <div className="rounded-2xl bg-[#F6F8FC] dark:bg-[#101F3F] border border-slate-200 dark:border-slate-800 p-6 sm:p-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#111827] dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#0D47C9] dark:text-[#F4B728]" aria-hidden="true" />
                <span>Start a Conversation with MTS Zeno</span>
              </h3>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                Select a study topic below to open the live MTS Zeno AI chat and ask your question.
              </p>
            </div>
            <ZenoCTA
              label="Ask Zeno Now"
              variant="navy"
              size="sm"
              onUnavailable={() => setUnavailableHint(true)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ZENO_QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt.id}
                type="button"
                onClick={handleQuickPromptClick}
                aria-label={`${prompt.label} — Open MTS Zeno chat`}
                className="group flex items-center justify-between gap-3 rounded-xl bg-white dark:bg-[#071A3D] border border-slate-200 dark:border-slate-700 hover:border-[#0D47C9] dark:hover:border-[#F4B728] px-4 py-3 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[#64748B] dark:text-blue-200">
                    {prompt.category}
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-[#111827] dark:text-white truncate">
                    {prompt.label}
                  </div>
                </div>
                <ArrowUpRight
                  className="w-4 h-4 text-[#0D47C9] dark:text-[#F4B728] shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
