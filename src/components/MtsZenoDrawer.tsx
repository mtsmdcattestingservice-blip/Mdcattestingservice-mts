import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { MTS_ZENO_PRODUCT } from '../integrations/botpress/botpressConfig';
import {
  closeMtsZenoDrawer,
  subscribeMtsZenoDrawer,
} from '../integrations/zenoDrawerBus';

interface ZenoChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  mtsSourcesUsed?: string[];
  timestamp: string;
}

const QUICK_ACTIONS = [
  { label: 'Explain competitive inhibition', prompt: 'Explain competitive inhibition.' },
  { label: 'Make 10 MCQs', prompt: 'Make 10 MCQs about Enzymes.' },
  { label: 'Analyze my mistakes', prompt: 'Analyze my mistakes.' },
  { label: 'Daily study plan', prompt: 'How should I revise today for MDCAT?' },
] as const;

const WELCOME_MESSAGE: ZenoChatMessage = {
  id: 'zeno-welcome',
  role: 'model',
  text: `${MTS_ZENO_PRODUCT.greeting}\n\n${MTS_ZENO_PRODUCT.supportingText}`,
  mtsSourcesUsed: ['MTS Digital Coursebook & PM&DC 2026 Syllabus'],
  timestamp: new Date().toISOString(),
};

function renderFormattedLine(line: string, idx: number): React.ReactNode {
  const trimmed = line.trim();
  if (!trimmed) return <div key={idx} className="h-2" />;
  if (trimmed.startsWith('### ')) {
    return (
      <h4 key={idx} className="text-sm font-bold text-[#071A3D] dark:text-[#F4B728] mt-1">
        {trimmed.replace(/^###\s+/, '').replace(/\*\*/g, '')}
      </h4>
    );
  }
  if (trimmed.startsWith('#### ')) {
    return (
      <h5 key={idx} className="text-xs font-bold uppercase tracking-wide text-[#0D47C9] dark:text-blue-300 mt-2">
        {trimmed.replace(/^####\s+/, '').replace(/\*\*/g, '')}
      </h5>
    );
  }

  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return (
    <p key={idx} className="text-xs sm:text-[13px] leading-relaxed text-[#111827] dark:text-slate-100">
      {parts.map((part, pIdx) =>
        part.startsWith('**') && part.endsWith('**') ? (
          <strong key={pIdx} className="font-semibold text-[#071A3D] dark:text-white">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <React.Fragment key={pIdx}>{part}</React.Fragment>
        )
      )}
    </p>
  );
}

export const MtsZenoDrawer: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ZenoChatMessage[]>([WELCOME_MESSAGE]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const messagesRef = useRef<ZenoChatMessage[]>(messages);
  messagesRef.current = messages;

  const sendPrompt = useCallback(async (promptText: string) => {
    const cleanText = promptText.trim();
    if (!cleanText) return;

    const userMsg: ZenoChatMessage = {
      id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: cleanText,
      timestamp: new Date().toISOString(),
    };

    const historyForApi = [...messagesRef.current.filter((m) => m.id !== 'zeno-welcome'), userMsg].map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setIsSending(true);

    try {
      const resp = await fetch('/api/zeno/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          messages: historyForApi,
          message: cleanText,
          mode: 'general',
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
        mtsSourcesUsed?: string[];
      };

      const replyText =
        resp.ok && typeof data.reply === 'string' && data.reply.trim()
          ? data.reply.trim()
          : 'I could not process that request right now. Please try rephrasing your MDCAT topic or question.';

      const botMsg: ZenoChatMessage = {
        id: `zeno_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role: 'model',
        text: replyText,
        mtsSourcesUsed: Array.isArray(data.mtsSourcesUsed) ? data.mtsSourcesUsed : [],
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `zeno_err_${Date.now()}`,
          role: 'model',
          text: 'Connection to MTS Zeno was interrupted. Please check your internet connection and try again.',
          mtsSourcesUsed: [],
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  }, []);

  useEffect(() => {
    return subscribeMtsZenoDrawer((event) => {
      setIsOpen(event.isOpen);
      if (event.isOpen && event.initialPrompt) {
        void sendPrompt(event.initialPrompt);
      }
    });
  }, [sendPrompt]);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen, messages, isSending]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMtsZenoDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSending || !inputValue.trim()) return;
    void sendPrompt(inputValue);
  };

  const handleReset = () => {
    setMessages([{ ...WELCOME_MESSAGE, timestamp: new Date().toISOString() }]);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#041028]/45 backdrop-blur-[2px] no-print"
      role="dialog"
      aria-modal="true"
      aria-label="MTS Zeno AI Study Assistant"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeMtsZenoDrawer();
        }
      }}
    >
      <div className="relative flex h-full w-full max-w-md sm:max-w-lg flex-col bg-white dark:bg-[#071A3D] shadow-2xl border-l border-slate-200 dark:border-slate-700">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 bg-[#071A3D] px-4 py-3.5 text-white border-b border-[#1E3A6D]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#041028] ring-2 ring-[#F4B728]/80 overflow-hidden shrink-0">
              {!avatarFailed ? (
                <img
                  src={MTS_ZENO_PRODUCT.avatarUrl}
                  alt="MTS Zeno"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-xs font-bold text-[#F4B728]">MTS</span>
              )}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white truncate">{MTS_ZENO_PRODUCT.name}</h2>
                <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 border border-emerald-400/40 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                  Live
                </span>
              </div>
              <p className="text-[11px] text-blue-200 truncate">{MTS_ZENO_PRODUCT.tagline}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              title="New conversation"
              aria-label="Start new Zeno conversation"
              className="rounded-lg p-2 text-blue-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={closeMtsZenoDrawer}
              title="Close MTS Zeno"
              aria-label="Close MTS Zeno chat"
              className="rounded-lg p-2 text-blue-200 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Action Bar */}
        <div className="flex items-center gap-2 overflow-x-auto bg-[#F6F8FC] dark:bg-[#0B1730] px-4 py-2.5 border-b border-slate-200 dark:border-slate-800">
          {QUICK_ACTIONS.map((action) => (
            <button
              key={action.label}
              type="button"
              disabled={isSending}
              onClick={() => void sendPrompt(action.prompt)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#101F3F] border border-slate-200 dark:border-slate-700 hover:border-[#0D47C9] dark:hover:border-[#F4B728] px-2.5 py-1.5 text-[11px] font-semibold text-[#071A3D] dark:text-slate-100 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3 h-3 text-[#0D47C9] dark:text-[#F4B728] shrink-0" />
              <span>{action.label}</span>
            </button>
          ))}
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[#F9FAFC] dark:bg-[#06142F]">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] rounded-2xl px-4 py-3 shadow-sm ${
                  msg.role === 'user'
                    ? 'bg-[#0D47C9] text-white rounded-br-sm'
                    : 'bg-white dark:bg-[#0E224A] border border-slate-200 dark:border-slate-700/80 text-[#111827] dark:text-slate-100 rounded-bl-sm space-y-1'
                }`}
              >
                {msg.role === 'user' ? (
                  <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                ) : (
                  <div className="space-y-1">
                    {msg.text.split('\n').map((line, i) => renderFormattedLine(line, i))}
                  </div>
                )}

                {msg.role === 'model' && msg.mtsSourcesUsed && msg.mtsSourcesUsed.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-700/80 flex flex-wrap items-center gap-1.5">
                    <BookOpen className="w-3 h-3 text-[#0D47C9] dark:text-[#F4B728] shrink-0" />
                    {msg.mtsSourcesUsed.slice(0, 2).map((src, sIdx) => (
                      <span
                        key={sIdx}
                        className="text-[10px] font-medium text-[#475569] dark:text-blue-200 bg-slate-100 dark:bg-[#071A3D] px-2 py-0.5 rounded"
                      >
                        {src}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {isSending && (
            <div className="flex items-start">
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm bg-white dark:bg-[#0E224A] border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-medium text-[#475569] dark:text-blue-200 shadow-sm">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0D47C9] dark:text-[#F4B728]" />
                <span>MTS Zeno is reviewing verified MDCAT sources...</span>
              </div>
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#071A3D] p-3 sm:p-4"
        >
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={isSending}
              placeholder="Ask about Biology, Chemistry, Physics, or your mistakes..."
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-600 bg-[#F6F8FC] dark:bg-[#0B1730] px-3.5 py-2.5 text-xs sm:text-sm text-[#111827] dark:text-white placeholder:text-slate-400 focus:border-[#0D47C9] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSending || !inputValue.trim()}
              aria-label="Send message to MTS Zeno"
              className="inline-flex items-center justify-center rounded-xl bg-[#0D47C9] hover:bg-[#0A3BA8] disabled:opacity-50 px-3.5 py-2.5 text-white transition-colors cursor-pointer shrink-0"
            >
              {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
          <p className="mt-1.5 text-[10px] text-slate-400 dark:text-slate-400 text-center">
            Grounded in MDCAT TESTING SERVICE Coursebooks, Verified QBank & PM&DC 2026 Syllabus
          </p>
        </form>
      </div>
    </div>
  );
};
