import React, { useState, useRef, useEffect } from 'react';
import {
  BookOpen,
  Bookmark,
  CheckCircle2,
  Volume2,
  Square,
  Search,
  FileText,
  ArrowRight,
  Compass,
  ShieldCheck,
  AlertTriangle,
  Lock,
  Dna,
  ExternalLink,
  Sliders,
} from 'lucide-react';
import type { BiomoleculeReport, BookSection, CanonicalQuestion, SubjectId } from '../types/mts';

interface MtsBookReaderProps {
  sections: BookSection[];
  questions: CanonicalQuestion[];
  bookmarkedIds: string[];
  completedIds: string[];
  onToggleBookmark: (sectionId: string) => void;
  onToggleComplete: (sectionId: string) => void;
  onAskGuide: (prompt: string) => void;
  onGeneratePdfNote: (topicTitle: string, subjectId: SubjectId) => void;
  onPracticeTopic?: (subjectId: SubjectId, chapterId: string, topicTitle: string) => void;
}

export const MtsBookReader: React.FC<MtsBookReaderProps> = ({
  sections,
  questions,
  bookmarkedIds,
  completedIds,
  onToggleBookmark,
  onToggleComplete,
  onAskGuide,
  onGeneratePdfNote,
  onPracticeTopic,
}) => {
  const [selectedSubject, setSelectedSubject] = useState<SubjectId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSectionId, setActiveSectionId] = useState<string>(sections[0]?.id || 'bio-ch-21');
  const [activeBoardTab, setActiveBoardTab] = useState<'sindh' | 'punjab' | 'federal'>('punjab');
  const [showProtectedPageViewer, setShowProtectedPageViewer] = useState(false);
  const [ttsStatus, setTtsStatus] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Bioscience Molecular Explorer state (UniProt / AlphaFold / PubChem)
  const [selectedBiomoleculeId, setSelectedBiomoleculeId] = useState<string>('P68871');
  const [biomolecule, setBiomolecule] = useState<BiomoleculeReport | null>(null);
  const [loadingBiomolecule, setLoadingBiomolecule] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    const loadBio = async () => {
      setLoadingBiomolecule(true);
      try {
        const resp = await fetch(`/api/science/biomolecule?q=${encodeURIComponent(selectedBiomoleculeId)}`);
        const data = await resp.json();
        if (!cancelled && data.biomolecule) {
          setBiomolecule(data.biomolecule);
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoadingBiomolecule(false);
      }
    };
    loadBio();
    return () => {
      cancelled = true;
    };
  }, [selectedBiomoleculeId]);

  const filteredSections = sections.filter((s) => {
    const matchesSubj = selectedSubject === 'all' || s.subjectId === selectedSubject;
    const matchesSearch =
      !searchQuery.trim() ||
      s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.descriptiveNotes.some((n) => n.content.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSubj && matchesSearch;
  });

  const activeSection =
    sections.find((s) => s.id === activeSectionId) || filteredSections[0] || sections[0];

  const chapterQuestions = questions
    .filter((q) => q.chapterId === activeSection?.id)
    .slice(0, 6);

  const handleListenChapter = async () => {
    if (ttsStatus === 'playing') {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      window.speechSynthesis?.cancel();
      setTtsStatus('idle');
      return;
    }

    if (!activeSection) return;
    setTtsError(null);
    setTtsStatus('loading');

    const narrationText = `${activeSection.subjectName}, Chapter ${activeSection.chapterNumber}: ${activeSection.title}. ${activeSection.descriptiveNotes
      .map((n) => `${n.heading}. ${n.content}`)
      .join(' ')} High yield summary: ${activeSection.highYieldPoints.join(' ')}`;

    try {
      const resp = await fetch('/api/guide/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: narrationText.slice(0, 850),
          speakerStyle: 'Clear, authoritative, encouraging medical professor',
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.base64Audio) {
        throw new Error(data.error || 'TTS fallback');
      }
      const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.base64Audio}`);
      audioRef.current = audio;
      audio.onended = () => setTtsStatus('idle');
      audio.onerror = () => setTtsStatus('idle');
      await audio.play();
      setTtsStatus('playing');
    } catch {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(narrationText.slice(0, 600));
        utter.rate = 0.98;
        utter.onend = () => setTtsStatus('idle');
        utter.onerror = () => setTtsStatus('idle');
        window.speechSynthesis.speak(utter);
        setTtsStatus('playing');
      } else {
        setTtsStatus('idle');
        setTtsError('Audio narration requires GEMINI_API_KEY in Settings > Secrets.');
      }
    }
  };

  if (!activeSection) return null;

  const isBookmarked = bookmarkedIds.includes(activeSection.id);
  const isCompleted = completedIds.includes(activeSection.id);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Chapter Explorer Sidebar */}
      <aside className="lg:col-span-4 xl:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col gap-4 h-fit">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">MTS Digital Coursebook</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">424-Page Protected Edition · 74 Chapters</p>
          </div>
          <button
            type="button"
            onClick={() => setShowProtectedPageViewer((v) => !v)}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {showProtectedPageViewer ? 'Interactive Notes' : 'Read Online Pages'}
          </button>
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            aria-label="Search MTS Book chapters and concepts"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chapters, enzymes, PCR..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        {/* Subject Filter Tabs */}
        <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'biology', label: 'Biology' },
              { id: 'chemistry', label: 'Chemistry' },
              { id: 'physics', label: 'Physics' },
              { id: 'english', label: 'English' },
              { id: 'logical-reasoning', label: 'Logic' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedSubject(tab.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                selectedSubject === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Chapter List */}
        <div className="flex flex-col gap-1.5 max-h-[520px] overflow-y-auto pr-1">
          {filteredSections.map((sec) => {
            const active = sec.id === activeSection.id;
            const done = completedIds.includes(sec.id);
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  setActiveSectionId(sec.id);
                  setShowProtectedPageViewer(false);
                }}
                className={`w-full text-left p-3 rounded-lg border transition-all flex items-start justify-between gap-2 ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-teal-600 dark:border-teal-500'
                    : 'bg-white dark:bg-slate-900/50 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="min-w-0">
                  <div className={`text-[11px] ${active ? 'text-slate-300 dark:text-teal-100' : 'text-slate-500 dark:text-slate-400'}`}>
                    {sec.subjectName} · Ch {sec.chapterNumber} · pp. {sec.sourcePageStart}–{sec.sourcePageEnd}
                  </div>
                  <div className="text-xs font-semibold truncate mt-0.5">{sec.title}</div>
                </div>
                {done && (
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 mt-0.5 ${active ? 'text-emerald-300' : 'text-emerald-600'}`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Coursebook Reader Stage */}
      <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-6">
        {showProtectedPageViewer ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col gap-4 select-none">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-teal-600" />
                  MDCAT BOOK DANISH MTS — Protected Online Reader
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Read Online Only · Direct Coursebook Download Disabled for Copyright Protection · Currently viewing pp. {activeSection.sourcePageStart}–{activeSection.sourcePageEnd}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-lg">
                <Lock className="w-3.5 h-3.5" />
                Protected Coursebook (Read Online Only)
              </span>
            </div>
            <iframe
              title="MTS Coursebook Protected Online Reader"
              src={`/assets/aistudio/MDCAT_BOOK_DANISH_MTS_ad50ba70.pdf#page=${activeSection.sourcePageStart}&toolbar=0&navpanes=0`}
              className="w-full h-[720px] rounded-lg border border-slate-200 dark:border-slate-800"
            />
          </div>
        ) : (
          <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 md:p-8 flex flex-col gap-8">
            {/* Chapter Header */}
            <div className="flex flex-col gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{activeSection.partLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>Chapter {activeSection.chapterNumber}</span>
                  <span aria-hidden="true">·</span>
                  <span>MTS Book pp. {activeSection.sourcePageStart}–{activeSection.sourcePageEnd}</span>
                  <span aria-hidden="true">·</span>
                  <span>Read Online Protected Edition</span>
                </div>
                <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 dark:text-white mt-2">
                  {activeSection.title}
                </h1>
              </div>

              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleListenChapter}
                  disabled={ttsStatus === 'loading'}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    ttsStatus === 'playing'
                      ? 'bg-amber-600 text-white hover:bg-amber-700'
                      : 'bg-teal-600 text-white hover:bg-teal-700'
                  }`}
                >
                  {ttsStatus === 'playing' ? (
                    <>
                      <Square className="w-3.5 h-3.5" />
                      Stop Audio Narration
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      {ttsStatus === 'loading' ? 'Synthesizing Voice...' : 'Listen (MTS Voice)'}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleBookmark(activeSection.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    isBookmarked
                      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 text-amber-800 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  {isBookmarked ? 'Bookmarked' : 'Bookmark'}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleComplete(activeSection.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    isCompleted
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 text-emerald-800 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {isCompleted ? 'Section Read ✓' : 'Mark Section Read'}
                </button>

                {onPracticeTopic && (
                  <button
                    type="button"
                    onClick={() => onPracticeTopic(activeSection.subjectId, activeSection.id, activeSection.title)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-teal-500 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors whitespace-nowrap"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    Practice This Topic
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onGeneratePdfNote(activeSection.title, activeSection.subjectId)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Generate Topic Study Note PDF
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onAskGuide(`Explain ${activeSection.title} (${activeSection.subjectName}) with MDCAT exam traps and flowcharts.`)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Ask MTS Guide
                </button>
              </div>
            </div>


            {ttsError && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                {ttsError}
              </div>
            )}

            {/* Official PM&DC Learning Objectives */}
            <section className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-teal-600" />
                Official PM&DC Syllabus Learning Objectives
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                {activeSection.learningObjectives.map((obj, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="font-mono-tabular text-xs font-semibold text-teal-600 dark:text-teal-400 mt-0.5">
                      0{idx + 1}.
                    </span>
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Descriptive Notes */}
            <section className="space-y-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Descriptive Coursebook Notes
              </h2>
              {activeSection.descriptiveNotes.map((block, idx) => (
                <div
                  key={idx}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-2"
                >
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {block.heading}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {block.content}
                  </p>
                </div>
              ))}
            </section>

            {/* Interactive Visual Process Flowchart */}
            {activeSection.flowcharts.map((fc, idx) => (
              <section
                key={idx}
                className="p-6 rounded-xl border border-teal-200/80 dark:border-teal-900/60 bg-teal-50/40 dark:bg-teal-950/20 space-y-4"
              >
                <div>
                  <div className="text-xs font-medium text-teal-700 dark:text-teal-400">
                    MTS Visual Learning Engine · Mechanism Flowchart
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                    {fc.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{fc.caption}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                  {(fc.steps || []).map((st, sIdx) => (
                    <div
                      key={sIdx}
                      className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-center justify-between text-xs font-mono-tabular text-teal-600 dark:text-teal-400">
                        <span>STEP 0{sIdx + 1}</span>
                        {sIdx < (fc.steps || []).length - 1 && <ArrowRight className="w-3.5 h-3.5" />}
                      </div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {st.label}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {st.detail}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}

            {/* Structured Comparison Tables */}
            {activeSection.tables.map((tbl, idx) => (
              <section key={idx} className="space-y-3">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Table {idx + 1}: {tbl.title}
                </h3>
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200">
                        {tbl.headers.map((h, hIdx) => (
                          <th key={hIdx} className="py-3 px-4 font-semibold border-b border-slate-200 dark:border-slate-700">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {tbl.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`py-3 px-4 text-slate-700 dark:text-slate-300 ${
                                cIdx === 0 ? 'font-semibold text-slate-900 dark:text-white' : ''
                              }`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}

            {/* Provincial Textbook Board Focus Points (Sindh, Punjab, Federal) */}
            <section className="border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    MDCAT Provincial Board Focus Points
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Cross-referenced textbook statements from STBB (Sindh), PTBB (Punjab), and NBF (Federal)
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  {(
                    [
                      { id: 'punjab', label: 'Punjab Board (PTBB)' },
                      { id: 'sindh', label: 'Sindh Board (STBB)' },
                      { id: 'federal', label: 'Federal Board (NBF)' },
                    ] as const
                  ).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setActiveBoardTab(b.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        activeBoardTab === b.id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                {activeSection.boardFocus[activeBoardTab].map((pt, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="text-teal-600 font-bold">➤</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Memory Locks & Common Examiner Traps */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  <Lock className="w-4 h-4" />
                  MTS Memory Locks & High-Yield Rules
                </div>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {[...activeSection.memoryLocks, ...activeSection.highYieldPoints].map((m, idx) => (
                    <li key={idx}>• {m}</li>
                  ))}
                </ul>
              </div>

              <div className="p-5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4" />
                  Common MDCAT Examiner Traps
                </div>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {activeSection.commonTraps.map((t, idx) => (
                    <li key={idx}>• {t}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Bioscience Molecular & Chemical Explorer (UniProtKB, AlphaFold DB, PubChem PUG REST) */}
            <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <div className="text-xs font-semibold text-teal-600 dark:text-teal-400 flex items-center gap-1.5">
                    <Dna className="w-4 h-4" />
                    BIOSCIENCE MOLECULAR & CHEMICAL STRUCTURE EXPLORER
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                    Live UniProtKB, AlphaFold DB & PubChem PUG REST Reference
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Inspect experimentally determined and AlphaFold-predicted 3D structural metadata, amino acid sequences, and physicochemical properties for high-yield MDCAT biomolecules:
                  </p>
                </div>

                {/* Quick-Try Biomolecule Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'P68871', label: 'Hemoglobin β (P68871)' },
                    { id: 'P01308', label: 'Human Insulin (P01308)' },
                    { id: 'P04040', label: 'Catalase Enzyme (P04040)' },
                    { id: '5793', label: 'D-Glucose (CID 5793)' },
                    { id: '5957', label: 'ATP (CID 5957)' },
                  ].map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setSelectedBiomoleculeId(chip.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        selectedBiomoleculeId === chip.id
                          ? 'bg-teal-600 text-white'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              {loadingBiomolecule || !biomolecule ? (
                <div className="py-6 text-xs text-slate-500">Querying scientific structural repository...</div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-7 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">{biomolecule.name}</span>
                      <span className="font-mono-tabular text-xs px-2 py-0.5 rounded-md bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-semibold">
                        [{biomolecule.provenanceBadge}]
                      </span>
                      <span className="font-mono-tabular text-xs text-slate-500">
                        {biomolecule.accessionOrCid}
                      </span>
                    </div>

                    <div className="text-xs text-teal-700 dark:text-teal-400 font-medium">
                      PM&DC Syllabus Link: {biomolecule.mdcatSyllabusLink}
                    </div>

                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {biomolecule.functionSummary}
                    </p>

                    {biomolecule.sequencePreview && (
                      <div className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono-tabular text-[11px] space-y-1">
                        <div className="text-teal-400 font-semibold">
                          FASTA Primary Sequence ({biomolecule.sequenceLengthOrWeight}):
                        </div>
                        <div className="break-all leading-relaxed">{biomolecule.sequencePreview}</div>
                      </div>
                    )}

                    {biomolecule.chemicalProperties && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono-tabular">
                        <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                          <div className="text-[10px] text-slate-500">Mol. Weight</div>
                          <div className="font-bold">{biomolecule.chemicalProperties.molecularWeight}</div>
                        </div>
                        <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                          <div className="text-[10px] text-slate-500">TPSA / XLogP</div>
                          <div className="font-bold">
                            {biomolecule.chemicalProperties.tpsa} Å² / {biomolecule.chemicalProperties.xLogP}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                          <div className="text-[10px] text-slate-500">H-Bond D / A</div>
                          <div className="font-bold">
                            {biomolecule.chemicalProperties.hBondDonors} / {biomolecule.chemicalProperties.hBondAcceptors}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                          <div className="text-[10px] text-slate-500">Lipinski Rule</div>
                          <div className="font-bold text-emerald-600">
                            {biomolecule.chemicalProperties.lipinskiPass ? 'Pass (Bioavailable)' : 'Polar Charged'}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        Functional Active Sites & Structural Annotations
                      </div>
                      <div className="space-y-2">
                        {biomolecule.features.map((f, idx) => (
                          <div key={idx} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 text-xs">
                            <div className="flex items-center justify-between font-mono-tabular font-semibold text-teal-700 dark:text-teal-400">
                              <span>{f.type}</span>
                              <span>{f.location}</span>
                            </div>
                            <div className="text-slate-600 dark:text-slate-300 mt-0.5">{f.description}</div>
                          </div>
                        ))}
                      </div>

                      {biomolecule.plddtConfidenceScale && (
                        <div className="pt-2 space-y-1.5">
                          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            AlphaFold pLDDT Per-Residue Confidence Distribution:
                          </div>
                          <div className="w-full h-2.5 rounded-full overflow-hidden flex">
                            <div
                              style={{ width: `${biomolecule.plddtConfidenceScale.veryHighPct}%`, backgroundColor: '#0053D6' }}
                              title="Very High (pLDDT > 90)"
                            />
                            <div
                              style={{ width: `${biomolecule.plddtConfidenceScale.confidentPct}%`, backgroundColor: '#65CBF3' }}
                              title="Confident (70–90)"
                            />
                            <div
                              style={{ width: `${biomolecule.plddtConfidenceScale.lowPct}%`, backgroundColor: '#FFDB13' }}
                              title="Low (50–70)"
                            />
                            <div
                              style={{ width: `${biomolecule.plddtConfidenceScale.veryLowPct}%`, backgroundColor: '#FF7D45' }}
                              title="Very Low (< 50)"
                            />
                          </div>
                          <div className="flex flex-wrap gap-3 text-[10px] font-mono-tabular text-slate-500">
                            <span>■ &gt;90 Very High: {biomolecule.plddtConfidenceScale.veryHighPct}%</span>
                            <span>■ 70–90 Confident: {biomolecule.plddtConfidenceScale.confidentPct}%</span>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {biomolecule.externalLinks.map((lnk, idx) => (
                        <a
                          key={idx}
                          href={lnk.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-medium text-slate-800 dark:text-slate-200"
                        >
                          <span>{lnk.label}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Embedded Chapter Practice Check */}
            {(chapterQuestions || []).length > 0 && (
              <section className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-6">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Chapter Mastery Check ({(chapterQuestions || []).length} Verified Questions)
                </h3>
                <div className="space-y-4">
                  {(chapterQuestions || []).map((q, idx) => {
                    const chosen = selectedAnswers[q.id];
                    return (
                      <div
                        key={q.id}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 space-y-3"
                      >
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>
                            Q{idx + 1} · {q.sourceDocument} {q.examYear ? `(${q.examYear})` : ''}
                          </span>
                          <span>{q.difficulty}</span>
                        </div>
                        <p className="text-sm font-medium text-slate-900 dark:text-white">
                          {q.questionText}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(['A', 'B', 'C', 'D'] as const).map((optKey) => {
                            const optText =
                              optKey === 'A'
                                ? q.optionA
                                : optKey === 'B'
                                  ? q.optionB
                                  : optKey === 'C'
                                    ? q.optionC
                                    : q.optionD;
                            const isSelected = chosen === optKey;
                            const isRight = q.correctOption === optKey;
                            let btnStyle =
                              'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200';
                            if (chosen) {
                              if (isRight) {
                                btnStyle =
                                  'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 font-semibold';
                              } else if (isSelected) {
                                btnStyle =
                                  'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200';
                              }
                            }
                            return (
                              <button
                                key={optKey}
                                type="button"
                                onClick={() => setSelectedAnswers((prev) => ({ ...prev, [q.id]: optKey }))}
                                className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors ${btnStyle}`}
                              >
                                <span className="font-mono-tabular font-bold mr-2">{optKey})</span>
                                {optText}
                              </button>
                            );
                          })}
                        </div>
                        {chosen && (
                          <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                              Correct Key: {q.correctOption} —{' '}
                            </span>
                            {q.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </article>
        )}
      </div>
    </div>
  );
};

