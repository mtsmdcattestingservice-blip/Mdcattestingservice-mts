import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Box,
  CheckCircle2,
  ClipboardList,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { AnatomyOrganRecord, CanonicalQuestion, PublishedNoteDocument, StudentAccount } from '../types/mts';
import { Anatomy3DViewport } from './Anatomy3DViewport';
import { NotesReaderModal } from './NotesReaderModal';

interface AnatomyExplorerProps {
  student: StudentAccount;
  onJumpToChapterQBank?: (chapterTitle: string) => void;
}

type EnrichedOrgan = AnatomyOrganRecord & {
  linkedMcqCount?: number;
  linkedNotesCount?: number;
};

type OrganWorkspaceTab = '3d' | 'physiology' | 'notes' | 'mcqs' | 'ai';

const AI_QUICK_ACTIONS = [
  'Explain Simply',
  'Explain Deeply',
  'Why?',
  'Compare',
  'Quiz Me',
  'Test Me',
  'Exam Trap',
  'Memory Trick',
  'Teach Me',
] as const;

export const AnatomyExplorer: React.FC<AnatomyExplorerProps> = ({
  student,
  onJumpToChapterQBank,
}) => {
  const [organs, setOrgans] = useState<EnrichedOrgan[]>([]);
  const [systems, setSystems] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSystem, setSelectedSystem] = useState('all');
  const [selectedClassLevel, setSelectedClassLevel] = useState<'all' | 'Class 11' | 'Class 12'>('all');

  const [activeOrganId, setActiveOrganId] = useState<string>('');
  const [selectedStructureId, setSelectedStructureId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<OrganWorkspaceTab>('3d');
  const [viewportMode, setViewportMode] = useState<'full-body' | 'organ'>('full-body');
  const [focusRequestToken, setFocusRequestToken] = useState(0);
  const [autoPlayPhysiologyToken, setAutoPlayPhysiologyToken] = useState(0);

  // Linked Chapter Notes & MCQs
  const [chapterNotes, setChapterNotes] = useState<PublishedNoteDocument[]>([]);
  const [activeReaderDoc, setActiveReaderDoc] = useState<PublishedNoteDocument | null>(null);
  const [chapterMcqs, setChapterMcqs] = useState<CanonicalQuestion[]>([]);
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [loadingLinked, setLoadingLinked] = useState(false);

  // Contextual AI Tutor State
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessages, setAiMessages] = useState<
    Array<{ role: 'student' | 'tutor'; action?: string; text: string; sources?: string[] }>
  >([]);

  const loadOrgans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/anatomy/organs');
      if (res.ok) {
        const data = await res.json();
        const list: EnrichedOrgan[] = Array.isArray(data.organs) ? data.organs : [];
        setOrgans(list);
        setSystems(Array.isArray(data.systems) ? data.systems : []);
        if (!activeOrganId && list[0]) {
          setActiveOrganId(list[0].modelId);
          setSelectedStructureId(list[0].structures[0]?.id || '');
        }
      }
    } finally {
      setLoading(false);
    }
  }, [activeOrganId]);

  useEffect(() => {
    loadOrgans();
  }, [loadOrgans]);

  const filteredOrgans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return organs.filter((o) => {
      if (selectedSystem !== 'all' && o.system !== selectedSystem) return false;
      if (selectedClassLevel !== 'all' && o.classLevel !== selectedClassLevel) return false;
      if (!q) return true;
      return (
        o.organ.toLowerCase().includes(q) ||
        o.system.toLowerCase().includes(q) ||
        o.chapterTitle.toLowerCase().includes(q) ||
        o.aliases.some((a) => a.toLowerCase().includes(q)) ||
        o.topicKeywords.some((k) => k.toLowerCase().includes(q)) ||
        o.structures.some((s) => s.name.toLowerCase().includes(q))
      );
    });
  }, [organs, searchQuery, selectedSystem, selectedClassLevel]);

  // Auto-select & camera-focus the matching organ when the student searches e.g. "Lungs" or "Heart"
  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || filteredOrgans.length === 0) return;
    const exactMatch =
      filteredOrgans.find(
        (o) =>
          o.organ.toLowerCase() === q ||
          o.slug.toLowerCase() === q ||
          o.aliases.some((a) => a.toLowerCase() === q)
      ) || filteredOrgans[0];
    if (exactMatch && exactMatch.modelId !== activeOrganId) {
      setActiveOrganId(exactMatch.modelId);
      setSelectedStructureId(exactMatch.structures[0]?.id || '');
      setFocusRequestToken((t) => t + 1);
    }
  }, [searchQuery, filteredOrgans, activeOrganId]);

  const activeOrgan = useMemo(
    () => organs.find((o) => o.modelId === activeOrganId) || filteredOrgans[0] || organs[0] || null,
    [organs, filteredOrgans, activeOrganId]
  );

  useEffect(() => {
    if (!activeOrgan) return;
    if (!activeOrgan.structures.some((s) => s.id === selectedStructureId)) {
      setSelectedStructureId(activeOrgan.structures[0]?.id || '');
    }
  }, [activeOrgan, selectedStructureId]);

  const selectedStructure = useMemo(
    () => activeOrgan?.structures.find((s) => s.id === selectedStructureId) || activeOrgan?.structures[0] || null,
    [activeOrgan, selectedStructureId]
  );

  // Load real linked Notes & MCQs for the selected organ's Biology chapter
  useEffect(() => {
    if (!activeOrgan) return;
    let cancelled = false;
    setLoadingLinked(true);
    Promise.all([
      fetch('/api/notes/catalog').then((r) => (r.ok ? r.json() : { notes: [] })),
      fetch(
        `/api/questions?subjectId=biology&chapterTitle=${encodeURIComponent(activeOrgan.chapterTitle)}&limit=12`
      ).then((r) => (r.ok ? r.json() : { questions: [] })),
    ])
      .then(([notesRes, qRes]) => {
        if (cancelled) return;
        const allNotes: PublishedNoteDocument[] = Array.isArray(notesRes.notes) ? notesRes.notes : [];
        const chLower = activeOrgan.chapterTitle.toLowerCase();
        const searchTerms = [
          chLower,
          activeOrgan.organ.toLowerCase(),
          activeOrgan.system.toLowerCase().replace(' system', ''),
          ...activeOrgan.aliases.map((a) => a.toLowerCase()),
          ...activeOrgan.topicKeywords.map((k) => k.toLowerCase()),
        ].filter((t) => t.length > 3);
        const matchingNotes = allNotes.filter((n) => {
          if (n.subjectId !== 'biology') return false;
          const hay = `${n.chapterTitle} ${n.title}`.toLowerCase();
          return (
            hay.includes(chLower) ||
            chLower.includes(n.chapterTitle.toLowerCase()) ||
            searchTerms.some((term) => hay.includes(term))
          );
        });
        setChapterNotes(matchingNotes.length > 0 ? matchingNotes : allNotes.filter((n) => n.subjectId === 'biology').slice(0, 4));
        const mcqList = Array.isArray(qRes.items)
          ? qRes.items
          : Array.isArray(qRes.questions)
            ? qRes.questions
            : [];
        setChapterMcqs(mcqList);
      })
      .finally(() => {
        if (!cancelled) setLoadingLinked(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeOrgan]);

  const askAnatomyAi = async (action: string, customPrompt?: string) => {
    if (!activeOrgan) return;
    const textPrompt = (customPrompt ?? aiQuestion).trim();
    setAiLoading(true);
    setAiMessages((prev) => [
      ...prev,
      {
        role: 'student',
        action,
        text: textPrompt || `${action}: ${selectedStructure?.name || activeOrgan.organ} (${activeOrgan.chapterTitle})`,
      },
    ]);
    if (!customPrompt) setAiQuestion('');

    try {
      const res = await fetch('/api/anatomy/ai-tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelId: activeOrgan.modelId,
          structureId: selectedStructure?.id || '',
          action,
          question: textPrompt,
        }),
      });
      const data = await res.json();
      setAiMessages((prev) => [
        ...prev,
        {
          role: 'tutor',
          action,
          text: data.reply || 'Unable to retrieve a verified MTS response right now.',
          sources: Array.isArray(data.sources) ? data.sources : [],
        },
      ]);
    } catch {
      setAiMessages((prev) => [
        ...prev,
        { role: 'tutor', text: 'Connection interrupted. Please retry your Biology question.' },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Searchable Explorer Bar (Section 49–50) */}
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-[#071A3D] via-[#0B2A61] to-[#0E4A5C] p-5 text-white shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-amber-300">
              <Box className="w-4 h-4" /> PM&amp;DC MDCAT Biology · Class 11 &amp; 12 Interactive Lab
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold mt-0.5">
              3D Anatomy, Physiology &amp; Contextual MTS Tutor
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 mt-1">
              Rotate, zoom, isolate, and click 3D anatomical structures—directly connected to verified MTS Notes, Chapter MCQs, and AI explanations.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-emerald-200">
            <ShieldCheck className="w-4 h-4" /> {organs.length} Verified Models Live
          </span>
        </div>

        {/* Search, Body System Filter & Class 11/12 Filter */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Lungs, Heart, Kidney, Brain, Liver, Stomach, Pancreas, Eye, Ear, Skin, Skeletal..."
              className="w-full rounded-xl bg-white text-slate-900 pl-9 pr-3 py-2.5 text-xs sm:text-sm font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4B728]"
            />
          </div>
          <select
            aria-label="Filter by Class Level"
            value={selectedClassLevel}
            onChange={(e) => setSelectedClassLevel(e.target.value as 'all' | 'Class 11' | 'Class 12')}
            className="rounded-xl bg-white text-slate-900 px-3 py-2.5 text-xs sm:text-sm font-semibold sm:w-36"
          >
            <option value="all">Class 11 &amp; 12</option>
            <option value="Class 11">Class 11</option>
            <option value="Class 12">Class 12</option>
          </select>
          <select
            aria-label="Filter by Human Body System"
            value={selectedSystem}
            onChange={(e) => setSelectedSystem(e.target.value)}
            className="rounded-xl bg-white text-slate-900 px-3 py-2.5 text-xs sm:text-sm font-semibold sm:w-52"
          >
            <option value="all">All Body Systems ({organs.length})</option>
            {systems.map((sys) => (
              <option key={sys} value={sys}>
                {sys}
              </option>
            ))}
          </select>
        </div>

        {/* Organ Quick-Switch Strip */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {filteredOrgans.map((o) => {
            const active = activeOrgan?.modelId === o.modelId;
            return (
              <button
                key={o.modelId}
                type="button"
                onClick={() => {
                  setActiveOrganId(o.modelId);
                  setSelectedStructureId(o.structures[0]?.id || '');
                  setFocusRequestToken((t) => t + 1);
                  setAiMessages([]);
                }}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-[#F4B728] text-[#071A3D] shadow-xs'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {o.organ}
                <span className={`ml-1.5 text-[10px] ${active ? 'text-[#071A3D]/80' : 'text-blue-200'}`}>
                  ({o.classLevel.replace('Class ', 'C')})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {loading || !activeOrgan ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading interactive 3D Anatomy &amp; Physiology catalog...
        </div>
      ) : (
        <div className="space-y-4">
          {/* 5 Connected Learning Workspace Tabs (Section 52) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: '3d', label: '3D Anatomy', icon: Box },
                  { id: 'physiology', label: `Physiology (${activeOrgan.physiologyStages.length})`, icon: Activity },
                  { id: 'notes', label: `Notes (${Math.max(activeOrgan.linkedNotesCount ?? 0, chapterNotes.length)})`, icon: BookOpen },
                  { id: 'mcqs', label: `MCQs (${activeOrgan.linkedMcqCount ?? chapterMcqs.length})`, icon: ClipboardList },
                  { id: 'ai', label: 'Ask AI About This Organ', icon: MessageSquare },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? 'bg-[#071A3D] text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="text-xs text-slate-500 font-medium px-2">
              Mapped Chapter: <strong className="text-[#071A3D]">{activeOrgan.chapterTitle}</strong> ({activeOrgan.classLevel})
            </div>
          </div>

          {/* TAB 1: 3D ANATOMY + CLICKABLE STRUCTURE INSPECTOR */}
          {activeTab === '3d' && (
            <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
              <div className="space-y-3">
                <Anatomy3DViewport
                  organ={activeOrgan}
                  allOrgans={organs}
                  selectedStructureId={selectedStructureId}
                  onSelectStructure={setSelectedStructureId}
                  onSelectOrgan={(modelId) => {
                    setActiveOrganId(modelId);
                    const matched = organs.find((o) => o.modelId === modelId);
                    if (matched) setSelectedStructureId(matched.structures[0]?.id || '');
                    setFocusRequestToken((t) => t + 1);
                  }}
                  sceneMode={viewportMode}
                  onSceneModeChange={setViewportMode}
                  focusRequestToken={focusRequestToken}
                  autoPlayPhysiologyToken={autoPlayPhysiologyToken}
                />

                {/* Clickable Structure Chips */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
                  <div className="text-xs font-extrabold text-[#071A3D]">
                    Select Labeled Anatomical Part ({activeOrgan.structures.length} Structures)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeOrgan.structures.map((st) => {
                      const active = st.id === selectedStructure?.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setSelectedStructureId(st.id)}
                          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                            active
                              ? 'border-[#0D47C9] bg-blue-50 text-[#071A3D] ring-1 ring-[#0D47C9]'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: st.colorHex }}
                          />
                          {st.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Structure Detail Inspector (Section 50) */}
              {selectedStructure && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                  <div className="border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-slate-300"
                        style={{ backgroundColor: selectedStructure.colorHex }}
                      />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#0D47C9]">
                        {activeOrgan.system} · {activeOrgan.chapterTitle}
                      </span>
                    </div>
                    <h2 className="text-lg font-extrabold text-[#071A3D] mt-1">{selectedStructure.name}</h2>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{selectedStructure.definition}</p>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                      <div className="font-bold text-[#071A3D]">Anatomical Location</div>
                      <p className="text-slate-700 mt-0.5 leading-relaxed">{selectedStructure.location}</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                      <div className="font-bold text-[#071A3D]">Histology &amp; Structure</div>
                      <p className="text-slate-700 mt-0.5 leading-relaxed">{selectedStructure.structure}</p>
                    </div>
                    <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3">
                      <div className="font-bold text-emerald-900">Primary Function &amp; Physiology</div>
                      <p className="text-emerald-950 mt-0.5 leading-relaxed">{selectedStructure.function}</p>
                      <p className="text-emerald-900 mt-1 leading-relaxed">{selectedStructure.physiology}</p>
                    </div>

                    <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3 space-y-1">
                      <div className="font-bold text-[#071A3D] flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-[#0D47C9]" /> High-Yield MDCAT Facts
                      </div>
                      {selectedStructure.highYieldFacts.map((fact, idx) => (
                        <div key={idx} className="text-slate-800 leading-relaxed">
                          • {fact}
                        </div>
                      ))}
                    </div>

                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
                      <div className="font-bold text-amber-900 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> Common MDCAT Confusion / Trap
                      </div>
                      <p className="text-amber-950 mt-0.5 leading-relaxed">{selectedStructure.commonConfusion}</p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setViewportMode('organ');
                          setAutoPlayPhysiologyToken((t) => t + 1);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#071A3D] hover:bg-[#0D47C9] px-2.5 py-1.5 text-[11px] font-bold text-white transition"
                      >
                        <Box className="w-3.5 h-3.5" /> View 3D
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('notes')}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 hover:bg-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-800 transition"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#0D47C9]" /> Open Notes
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('physiology')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 transition"
                      >
                        <Activity className="w-3.5 h-3.5" /> Physiology
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('mcqs')}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 hover:bg-amber-100 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 transition"
                      >
                        <ClipboardList className="w-3.5 h-3.5" /> MCQs
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('ai');
                          askAnatomyAi('Explain Simply');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0D47C9] hover:bg-[#071A3D] px-2.5 py-1.5 text-[11px] font-bold text-white transition"
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> Ask AI
                      </button>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {activeOrgan.license}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PHYSIOLOGY STAGE-BY-STAGE MECHANISMS */}
          {activeTab === 'physiology' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-[#071A3D]">
                    {activeOrgan.organ} — Verified MDCAT Physiology &amp; Mechanisms ({activeOrgan.classLevel})
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">{activeOrgan.overview}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('3d');
                    setViewportMode('organ');
                    setAutoPlayPhysiologyToken((t) => t + 1);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition"
                >
                  <Activity className="w-4 h-4" /> Play Live 3D Physiology Animation
                </button>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {activeOrgan.physiologyStages.map((stage, idx) => (
                  <div
                    key={stage.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                        Physiology Stage {idx + 1}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">{activeOrgan.chapterTitle}</span>
                    </div>
                    <h3 className="text-base font-extrabold text-[#071A3D]">{stage.title}</h3>
                    <p className="text-xs text-slate-700 leading-relaxed">{stage.summary}</p>
                    <ol className="space-y-1.5 text-xs text-slate-800 list-decimal pl-4">
                      {stage.mechanismSteps.map((step, i) => (
                        <li key={i} className="leading-relaxed">
                          {step}
                        </li>
                      ))}
                    </ol>
                    {stage.keyValues.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {stage.keyValues.map((kv, i) => (
                          <div
                            key={i}
                            className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1 text-[11px]"
                          >
                            <span className="text-slate-500">{kv.label}: </span>
                            <strong className="text-[#071A3D] font-mono-tabular">{kv.value}</strong>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950">
                      <strong>MDCAT Exam Trap:</strong> {stage.examTrap}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: LINKED OFFICIAL MTS NOTES */}
          {activeTab === 'notes' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-[#071A3D]">
                    Linked Official MTS Notes — {activeOrgan.chapterTitle}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Open directly in the enhanced Mobile &amp; Desktop Notes Reader or download the branded A4 PDF.
                  </p>
                </div>
              </div>

              {loadingLinked ? (
                <div className="text-xs text-slate-500 py-6">Loading linked Biology chapter notes...</div>
              ) : chapterNotes.length === 0 ? (
                <div className="text-xs text-slate-500 py-6">No published notes matched this chapter yet.</div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {chapterNotes.map((doc) => (
                    <div
                      key={doc.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <span className="font-mono text-[10px] font-bold text-[#0D47C9]">{doc.notesDocumentId}</span>
                        <h3 className="text-sm font-extrabold text-[#071A3D] mt-1">{doc.chapterTitle}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {doc.subjectName} · {doc.edition} · {doc.pageCount} pages
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveReaderDoc(doc)}
                        className="w-full rounded-xl bg-[#071A3D] hover:bg-[#0D47C9] px-3 py-2 text-xs font-bold text-white transition"
                      >
                        Open Mobile &amp; Desktop Reader
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: LINKED VERIFIED CHAPTER MCQs */}
          {activeTab === 'mcqs' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-[#071A3D]">
                    Verified Chapter MCQs — {activeOrgan.chapterTitle} ({activeOrgan.linkedMcqCount ?? chapterMcqs.length}{' '}
                    in Database)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Practice authentic PM&amp;DC MCQs directly linked to {activeOrgan.organ} ({activeOrgan.system}).
                  </p>
                </div>
                {onJumpToChapterQBank && (
                  <button
                    type="button"
                    onClick={() => onJumpToChapterQBank(activeOrgan.chapterTitle)}
                    className="rounded-xl bg-[#0D47C9] hover:bg-[#071A3D] px-4 py-2 text-xs font-bold text-white transition"
                  >
                    Open Full Chapter QBank
                  </button>
                )}
              </div>

              {loadingLinked ? (
                <div className="text-xs text-slate-500 py-6">Loading linked Biology MCQs...</div>
              ) : (
                <div className="space-y-3">
                  {chapterMcqs.slice(0, 8).map((q, idx) => {
                    const picked = mcqAnswers[q.id];
                    return (
                      <div key={q.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                        <div className="text-sm font-bold text-[#071A3D]">
                          Q{idx + 1}. {q.questionText}
                        </div>
                        <div className="grid sm:grid-cols-2 gap-2">
                          {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                            const txt =
                              opt === 'A'
                                ? q.optionA
                                : opt === 'B'
                                  ? q.optionB
                                  : opt === 'C'
                                    ? q.optionC
                                    : q.optionD;
                            const isPicked = picked === opt;
                            const isRight = Boolean(picked) && q.correctOption === opt;
                            const isWrong = isPicked && q.correctOption !== opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setMcqAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                                className={`text-left rounded-lg border px-3 py-2 text-xs font-medium transition ${
                                  isRight
                                    ? 'border-emerald-500 bg-emerald-50 text-emerald-950 font-bold'
                                    : isWrong
                                      ? 'border-rose-500 bg-rose-50 text-rose-950 font-bold'
                                      : 'border-slate-200 bg-white text-slate-800 hover:border-[#0D47C9]'
                                }`}
                              >
                                <strong className="mr-1.5">{opt}.</strong> {txt}
                              </button>
                            );
                          })}
                        </div>
                        {picked && (
                          <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-slate-800">
                            <span className="font-bold text-emerald-700 inline-flex items-center gap-1 mr-2">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Verified Answer: {q.correctOption}
                            </span>
                            {q.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: CONTEXTUAL AI TUTOR ABOUT THIS ORGAN (Section 53) */}
          {activeTab === 'ai' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#0D47C9]">
                  Context-Aware MTS Biology Tutor
                </div>
                <h2 className="text-base font-extrabold text-[#071A3D] mt-0.5">
                  Studying: {activeOrgan.organ}
                  {selectedStructure ? ` -> ${selectedStructure.name}` : ''} ({activeOrgan.chapterTitle})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Answers are grounded strictly in verified PM&amp;DC 2026 MTS Biology notes, structure data, and approved QBank MCQs.
                </p>
              </div>

              {/* All 9 Required Quick Tutor Buttons */}
              <div className="flex flex-wrap gap-1.5">
                {AI_QUICK_ACTIONS.map((act) => (
                  <button
                    key={act}
                    type="button"
                    disabled={aiLoading}
                    onClick={() => askAnatomyAi(act)}
                    className="rounded-lg border border-blue-200 bg-blue-50 hover:bg-[#0D47C9] hover:text-white px-3 py-1.5 text-xs font-bold text-[#071A3D] transition disabled:opacity-45"
                  >
                    {act}
                  </button>
                ))}
              </div>

              {/* Conversation Transcript */}
              <div className="max-h-[380px] overflow-y-auto space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                {aiMessages.length === 0 ? (
                  <div className="text-xs text-slate-600 text-center py-6">
                    Click any tutor action above (e.g., <strong>Explain Simply</strong>, <strong>Exam Trap</strong>,{' '}
                    <strong>Quiz Me</strong>, or <strong>Memory Trick</strong>) or type your own question about{' '}
                    <strong>{selectedStructure?.name || activeOrgan.organ}</strong> below.
                  </div>
                ) : (
                  aiMessages.map((msg, i) => (
                    <div
                      key={i}
                      className={`rounded-xl p-3.5 text-xs leading-relaxed whitespace-pre-wrap ${
                        msg.role === 'student'
                          ? 'bg-[#071A3D] text-white ml-8'
                          : 'bg-white border border-slate-200 text-slate-800 mr-4'
                      }`}
                    >
                      {msg.text}
                      {msg.sources && msg.sources.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-slate-100 text-[10px] font-semibold text-emerald-700">
                          Verified Sources: {msg.sources.join(' · ')}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!aiQuestion.trim()) return;
                  askAnatomyAi('Explain Simply', aiQuestion);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                  placeholder={`Ask about ${selectedStructure?.name || activeOrgan.organ} (e.g., why does surfactant prevent alveolar collapse?)...`}
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:border-[#0D47C9] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={aiLoading || !aiQuestion.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#071A3D] hover:bg-[#0D47C9] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-45 transition"
                >
                  <Send className="w-3.5 h-3.5" /> {aiLoading ? 'Thinking...' : 'Ask'}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {activeReaderDoc && (
        <NotesReaderModal
          doc={activeReaderDoc}
          allDocs={chapterNotes}
          studentId={student.studentId}
          studentName={student.name}
          onSelectDoc={(next) => setActiveReaderDoc(next)}
          onClose={() => setActiveReaderDoc(null)}
        />
      )}
    </div>
  );
};
