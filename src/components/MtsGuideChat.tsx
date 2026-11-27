import React, { useState, useRef } from 'react';
import {
  Send,
  Volume2,
  Square,
  FileDown,
  BookOpen,
  Compass,
  CheckCircle2,
  Globe,
  HelpCircle,
} from 'lucide-react';
import type { CanonicalQuestion, SubjectId } from '../types/mts';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  intent?: 'CASUAL_GREETING' | 'EDUCATIONAL';
  mtsSourcesUsed?: string[];
  webSources?: { uri?: string; title?: string }[];
  relatedQuestions?: CanonicalQuestion[];
}

interface MtsGuideChatProps {
  initialPrompt?: string;
  onGenerateStudyPdf: (topicTitle: string, subjectId: SubjectId) => Promise<void>;
}

export const MtsGuideChat: React.FC<MtsGuideChatProps> = ({
  initialPrompt,
  onGenerateStudyPdf,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome_msg',
      role: 'model',
      intent: 'EDUCATIONAL',
      text: `Assalam-o-Alaikum! Welcome to **MTS Guide** — your dedicated MDCAT academic teacher.

I search the **424-page MTS Digital Coursebook**, **1998–2026 Past Paper Archive**, and **Official PM&DC 2026 Syllabus** first before answering any educational question, and I can explain concepts in **English, Urdu, or Roman Urdu**.

Try asking:
- *"I have a problem in Biotechnology."*
- *"Explain Michaelis-Menten enzyme inhibition (Km and Vmax) in Roman Urdu."*
- *"Make colorful study notes on Chemical Equilibrium & Haber Process."*`,
      mtsSourcesUsed: [
        'MTS Digital Coursebook (424 Pages · Biology, Chemistry, Physics, English, Logical Reasoning)',
        'PM&DC Official MDCAT Syllabus 2026 Baseline',
      ],
    },
  ]);

  const [input, setInput] = useState(initialPrompt || '');
  const [mode, setMode] = useState<'general' | 'complex' | 'fast'>('general');
  const [loading, setLoading] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const threadContainerRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    if (threadContainerRef.current) {
      threadContainerRef.current.scrollTop = threadContainerRef.current.scrollHeight;
    }
  };

  const renderFormattedText = (rawText: string) => {
    const lines = rawText.split('\n');
    const formatInlineBold = (str: string) => {
      const parts = str.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
      return parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('*') && part.endsWith('*')) {
          return (
            <em key={idx} className="italic">
              {part.slice(1, -1)}
            </em>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      });
    };

    return (
      <div className="space-y-2">
        {lines.map((line, i) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={i} className="h-1" />;
          if (trimmed.startsWith('### ')) {
            return (
              <h3 key={i} className="text-base font-bold text-slate-900 dark:text-white pt-1">
                {formatInlineBold(trimmed.slice(4))}
              </h3>
            );
          }
          if (trimmed.startsWith('#### ')) {
            return (
              <h4 key={i} className="text-xs font-bold uppercase tracking-wide text-teal-700 dark:text-teal-400 pt-2">
                {formatInlineBold(trimmed.slice(5))}
              </h4>
            );
          }
          if (trimmed.startsWith('- ')) {
            return (
              <div key={i} className="flex items-start gap-2 pl-1">
                <span className="text-teal-600 font-bold">•</span>
                <span>{formatInlineBold(trimmed.slice(2))}</span>
              </div>
            );
          }
          return <p key={i}>{formatInlineBold(line)}</p>;
        })}
      </div>
    );
  };

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    setTimeout(scrollToBottom, 50);

    try {
      const resp = await fetch('/api/mts-guide/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          mode,
        }),
      });
      const data = await resp.json();
      const modelMsg: ChatMessage = {
        id: `m_${Date.now()}`,
        role: 'model',
        intent: data.intent || 'EDUCATIONAL',
        text: data.reply || 'Here is the verified MTS explanation.',
        mtsSourcesUsed: data.mtsSourcesUsed || [],
        webSources: data.webSources || [],
        relatedQuestions: data.relatedQuestions || [],
      };
      setMessages((prev) => [...prev, modelMsg]);
      setTimeout(scrollToBottom, 80);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `m_err_${Date.now()}`,
          role: 'model',
          text: 'MTS Guide encountered a temporary connection issue. Please try your question again.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSpeakMessage = async (msg: ChatMessage) => {
    if (speakingMsgId === msg.id) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      window.speechSynthesis?.cancel();
      setSpeakingMsgId(null);
      return;
    }

    setSpeakingMsgId(msg.id);
    try {
      const resp = await fetch('/api/guide/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: msg.text.slice(0, 850),
          speakerStyle: 'Warm, articulate, patient MDCAT teacher',
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.base64Audio) throw new Error('TTS fallback');
      const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.base64Audio}`);
      audioRef.current = audio;
      audio.onended = () => setSpeakingMsgId(null);
      audio.onerror = () => setSpeakingMsgId(null);
      await audio.play();
    } catch {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(msg.text.replace(/[#*_`]/g, '').slice(0, 600));
        utter.onend = () => setSpeakingMsgId(null);
        utter.onerror = () => setSpeakingMsgId(null);
        window.speechSynthesis.speak(utter);
      } else {
        setSpeakingMsgId(null);
      }
    }
  };

  const handleQuickPdf = async (topic: string, subj: SubjectId) => {
    setPdfGenerating(true);
    try {
      await onGenerateStudyPdf(topic, subj);
    } finally {
      setPdfGenerating(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Main Multi-Turn Chat Thread */}
      <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[740px]">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Compass className="w-4 h-4 text-teal-600" />
              MTS Guide — Source-Grounded MDCAT Teacher
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Retrieves MTS Coursebook & Past Papers first · Supports English, Urdu & Roman Urdu
            </p>
          </div>

          {/* Reasoning Mode Selector */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(
              [
                { id: 'fast', label: 'Fast Recall' },
                { id: 'general', label: 'Standard Teacher' },
                { id: 'complex', label: 'Deep Analysis' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === m.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Message Thread */}
        <div ref={threadContainerRef} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-3xl rounded-xl p-4 text-sm leading-relaxed space-y-3 ${
                  msg.role === 'user'
                    ? 'bg-slate-900 text-white dark:bg-teal-600'
                    : 'bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                }`}
              >
                {msg.role === 'model' ? renderFormattedText(msg.text) : <div>{msg.text}</div>}

                {/* MTS Source Citations (only shown for educational queries, never for casual greetings) */}
                {msg.intent !== 'CASUAL_GREETING' && msg.mtsSourcesUsed && msg.mtsSourcesUsed.length > 0 && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-1">
                    <div className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5" />
                      Verified MTS Sources Retrieved:
                    </div>
                    {msg.mtsSourcesUsed.map((s, idx) => (
                      <div key={idx} className="text-xs text-slate-600 dark:text-slate-300">
                        • {s}
                      </div>
                    ))}
                  </div>
                )}

                {/* External Web Grounding Citations */}
                {msg.intent !== 'CASUAL_GREETING' && msg.webSources && msg.webSources.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1">
                    <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5" />
                      External Academic References:
                    </div>
                    {msg.webSources.map((w, idx) => (
                      <a
                        key={idx}
                        href={w.uri}
                        target="_blank"
                        rel="noreferrer"
                        className="block text-xs text-sky-600 dark:text-sky-400 underline truncate"
                      >
                        {w.title || w.uri}
                      </a>
                    ))}
                  </div>
                )}

                {/* Related MTS Practice Questions */}
                {msg.intent !== 'CASUAL_GREETING' && msg.relatedQuestions && msg.relatedQuestions.length > 0 && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Related MTS Practice MCQs:
                    </div>
                    {msg.relatedQuestions.slice(0, 2).map((rq) => (
                      <div
                        key={rq.id}
                        className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs space-y-1"
                      >
                        <div className="font-medium text-slate-900 dark:text-white">
                          {rq.questionText}
                        </div>
                        <div className="text-slate-600 dark:text-slate-400">
                          A) {rq.optionA} · B) {rq.optionB} · C) {rq.optionC} · D) {rq.optionD}
                        </div>
                        <div className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          Verified Key: {rq.correctOption} — {rq.explanation}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Voice Read-Aloud & PDF Export Controls on Educational Teacher Replies */}
                {msg.role === 'model' && msg.intent !== 'CASUAL_GREETING' && (
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSpeakMessage(msg)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 transition-colors"
                    >
                      {speakingMsgId === msg.id ? (
                        <>
                          <Square className="w-3 h-3 text-amber-600" />
                          Stop Audio
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3 h-3 text-teal-600" />
                          Listen to Explanation
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={pdfGenerating}
                      onClick={() => handleQuickPdf('Biotechnology & Recombinant DNA Technology', 'biology')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 transition-colors"
                    >
                      <FileDown className="w-3 h-3 text-teal-600" />
                      {pdfGenerating ? 'Generating PDF...' : 'Download Verified Study PDF'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2 w-fit">
              <Compass className="w-4 h-4 text-teal-600 animate-spin" />
              MTS Guide is preparing your response...
            </div>
          )}
        </div>


        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
        >
          <input
            type="text"
            aria-label="Ask MTS Guide a question in English, Urdu, or Roman Urdu"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask MTS Guide anything (e.g., 'I have a problem in Biotechnology' or Roman Urdu)..."
            className="flex-1 px-4 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            Ask MTS Guide
          </button>
        </form>
      </div>

      {/* Right Column: Mandatory Test Prompts & Instant PDF Study Note Generator */}
      <aside className="lg:col-span-4 space-y-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-teal-600" />
            High-Yield Diagnostic Prompts
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any topic to test MTS-first book retrieval, flowcharts, and board comparisons:
          </p>
          <div className="space-y-2">
            {[
              'I have a problem in Biotechnology.',
              'Explain Competitive vs Non-Competitive Enzyme Inhibition (Km & Vmax).',
              'How do I solve Henderson-Hasselbalch Buffer pH and Ksp numericals?',
              'Projectile Motion: Why do 30° and 60° launch angles give the same range?',
              'Subject-Verb Agreement rules for Neither...nor and Scarcely...when.',
            ].map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => sendPrompt(prompt)}
                className="w-full text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors"
              >
                “{prompt}”
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Instant Verified PDF Study Notes
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Generate and download an official MTS-watermarked PDF study guide with flowcharts, tables, and MCQs:
          </p>
          <div className="space-y-2">
            {(
              [
                { title: 'Biotechnology & Recombinant DNA Technology', subj: 'biology' as SubjectId },
                { title: 'Biological Molecules & Protein Hierarchy', subj: 'biology' as SubjectId },
                { title: 'Chemical Equilibrium & Buffer Systems', subj: 'chemistry' as SubjectId },
                { title: 'Kinematics & Projectile Motion', subj: 'physics' as SubjectId },
              ] as const
            ).map((item, idx) => (
              <button
                key={idx}
                type="button"
                disabled={pdfGenerating}
                onClick={() => handleQuickPdf(item.title, item.subj)}
                className="w-full flex items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 hover:bg-teal-50 dark:hover:bg-teal-950/40 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors"
              >
                <span className="truncate">{item.title}</span>
                <FileDown className="w-4 h-4 text-teal-600 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
};
