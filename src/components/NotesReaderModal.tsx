import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  Layers,
  List,
  MessageCircle,
  Printer,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Moon,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CanonicalQuestion, GeneratedStudyNote, PublishedNoteDocument, SubjectId } from '../types/mts';
import type { MasterChapterAcademicPack } from '../utils/academicNotesEngine';

export const OFFICIAL_MTS_LOGO_PATH =
  '/assets/aistudio/475764043_122134056476400182_3494934248737561544_n_ade5df42.jpg';
export const OFFICIAL_WHATSAPP_NUMBER = '03013634695';
export const OFFICIAL_WHATSAPP_URL = 'https://wa.me/923013634695';

export type NoteQuickAction = 'mcqs' | 'revision' | 'flashcards' | 'dani' | 'chapter-test';

interface NotesReaderModalProps {
  doc: PublishedNoteDocument;
  allDocs: PublishedNoteDocument[];
  studentId?: string;
  studentName?: string;
  onSelectDoc: (nextDoc: PublishedNoteDocument) => void;
  onNavigateFromNote?: (
    action: NoteQuickAction,
    ctx: { subjectId: SubjectId; chapterId: string; chapterTitle: string; sectionTitle?: string }
  ) => void;
  onClose: () => void;
}

interface ReaderApiResponse {
  document: PublishedNoteDocument;
  note: GeneratedStudyNote | null;
  academicPack?: MasterChapterAcademicPack | null;
  uploadedExcerpts: Array<{ page: number; heading: string; excerpt: string }>;
  verifiedSampleQuestions: CanonicalQuestion[];
}

export const NotesReaderModal: React.FC<NotesReaderModalProps> = ({
  doc,
  allDocs,
  studentId,
  studentName,
  onSelectDoc,
  onNavigateFromNote,
  onClose,
}) => {
  const [loading, setLoading] = useState(true);
  const [readerData, setReaderData] = useState<ReaderApiResponse | null>(null);
  const [zoomPct, setZoomPct] = useState<number>(100);
  const [readingTheme, setReadingTheme] = useState<'light' | 'sepia' | 'dark'>('light');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'STRUCTURED' | 'PDF_PREVIEW'>('STRUCTURED');
  const [selectedOptions, setSelectedOptions] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [revealedMcqs, setRevealedMcqs] = useState<Record<string, boolean>>({});
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [readingProgressPct, setReadingProgressPct] = useState(0);
  const [diagramZoomed, setDiagramZoomed] = useState(false);
  const [bookmarked, setBookmarked] = useState<boolean>(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem('mts_bookmarked_notes') || '[]') as string[];
      return saved.includes(doc.id);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem('mts_bookmarked_notes') || '[]') as string[];
      setBookmarked(saved.includes(doc.id));
    } catch {
      setBookmarked(false);
    }
    setReadingProgressPct(0);
    setSelectedOptions({});
    setRevealedMcqs({});
  }, [doc.id]);

  const toggleBookmark = () => {
    setBookmarked((prev) => {
      const next = !prev;
      try {
        const saved = JSON.parse(window.localStorage.getItem('mts_bookmarked_notes') || '[]') as string[];
        const updated = next ? Array.from(new Set([...saved, doc.id])) : saved.filter((id) => id !== doc.id);
        window.localStorage.setItem('mts_bookmarked_notes', JSON.stringify(updated));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const subjectDocs = useMemo(
    () => allDocs.filter((d) => d.subjectId === doc.subjectId),
    [allDocs, doc.subjectId]
  );
  const currentIdx = subjectDocs.findIndex((d) => d.id === doc.id);
  const prevDoc = currentIdx > 0 ? subjectDocs[currentIdx - 1] : null;
  const nextDoc = currentIdx >= 0 && currentIdx < subjectDocs.length - 1 ? subjectDocs[currentIdx + 1] : null;

  const watermarkedPdfUrl = useMemo(() => {
    const base = doc.pdfUrl || `/api/chapters/${encodeURIComponent(doc.chapterId)}/notes-pdf`;
    if (!studentId) return base;
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}studentId=${encodeURIComponent(studentId)}`;
  }, [doc.pdfUrl, doc.chapterId, studentId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setRevealedMcqs({});
    setSelectedOptions({});

    fetch(`/api/notes/reader/${encodeURIComponent(doc.id)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed to load note content'))))
      .then((payload: ReaderApiResponse) => {
        if (!cancelled) {
          setReaderData(payload);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setReaderData(null);
          setLoading(false);
        }
      });

    if (studentId) {
      fetch('/api/notes/track-activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId,
          documentId: doc.id,
          serialNumber: doc.notesDocumentId,
          subjectId: doc.subjectId,
          chapterTitle: doc.chapterTitle,
          fileName: `MTS_Notes_${doc.subjectName}_Ch${doc.chapterNumber}.pdf`,
          action: 'VIEW',
        }),
      }).catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [doc.id, doc.notesDocumentId, doc.subjectId, doc.subjectName, doc.chapterNumber, doc.chapterTitle, studentId]);

  const pack = readerData?.academicPack || null;
  const queryLower = searchTerm.trim().toLowerCase();
  const matchesSearch = (text: string) => !queryLower || text.toLowerCase().includes(queryLower);

  const tocItems = useMemo(() => {
    const items: Array<{ id: string; label: string }> = [];
    if (pack?.chapterOverview) {
      items.push({ id: 'sec-overview', label: 'Chapter Overview & Objectives' });
    }
    if ((pack?.comparisonTables?.length || 0) > 0) {
      items.push({ id: 'sec-tables', label: `Comparison Tables (${pack?.comparisonTables.length})` });
    }
    if ((pack?.keyValuesOrFormulas?.length || 0) > 0) {
      items.push({ id: 'sec-formulas', label: 'Key Formulas & Values' });
    }
    (pack?.sections || []).forEach((sec, idx) => {
      const start = sec.points[0]?.index;
      const end = sec.points[sec.points.length - 1]?.index;
      const range = start && end ? ` (${start}–${end})` : '';
      items.push({ id: `sec-${idx}`, label: `${sec.title}${range}` });
    });
    if ((pack?.mdcatTraps?.length || 0) > 0 || (pack?.memoryLocks?.length || 0) > 0) {
      items.push({ id: 'sec-traps', label: 'Exam Traps & Memory Locks' });
    }
    if ((pack?.diagrams?.length || 0) > 0) {
      items.push({ id: 'sec-diagram', label: 'Visual Revision Diagram' });
    }
    if ((pack?.practiceMcqs?.length || 0) > 0) {
      items.push({ id: 'sec-mcqs', label: `Verified Practice MCQs (${pack?.practiceMcqs.length})` });
    }
    return items;
  }, [pack]);

  const surfaceTone =
    readingTheme === 'dark'
      ? 'bg-slate-950 text-slate-100'
      : readingTheme === 'sepia'
        ? 'bg-[#FBF6EC] text-[#2F2417]'
        : 'bg-white text-slate-800';

  const cardTone =
    readingTheme === 'dark'
      ? 'border-slate-700 bg-slate-900 text-slate-100'
      : readingTheme === 'sepia'
        ? 'border-amber-200/80 bg-[#FDF9F1] text-[#2F2417]'
        : 'border-slate-200 bg-white text-slate-800';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`MTS Online Notes Reader — ${doc.chapterTitle}`}
    >
      <div className="relative flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Top Branded Reader Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#071A3D] px-4 py-3 text-white sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={OFFICIAL_MTS_LOGO_PATH}
              alt="MDCAT TESTING SERVICE Official Logo"
              className="h-11 w-11 shrink-0 rounded-lg border border-amber-300/60 bg-white object-contain p-0.5"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  MDCAT TESTING SERVICE • MASTER CHAPTER NOTES
                </span>
                <span className="rounded bg-white/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                  {readerData?.document?.notesDocumentId || doc.notesDocumentId}
                </span>
              </div>
              <h2 className="truncate text-base font-bold sm:text-lg">
                {doc.subjectName} — Chapter {doc.chapterNumber}: {doc.chapterTitle}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-white/20 bg-white/10 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setViewMode('STRUCTURED')}
                className={`rounded-md px-2.5 py-1 transition ${
                  viewMode === 'STRUCTURED' ? 'bg-white text-[#071A3D]' : 'text-white/85 hover:text-white'
                }`}
              >
                <BookOpen className="mr-1 inline h-3.5 w-3.5" />
                Reader View
              </button>
              <button
                type="button"
                onClick={() => setViewMode('PDF_PREVIEW')}
                className={`rounded-md px-2.5 py-1 transition ${
                  viewMode === 'PDF_PREVIEW' ? 'bg-white text-[#071A3D]' : 'text-white/85 hover:text-white'
                }`}
              >
                <FileText className="mr-1 inline h-3.5 w-3.5" />
                Branded PDF
              </button>
            </div>

            <a
              href={watermarkedPdfUrl}
              download
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 transition"
            >
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </a>

            <button
              type="button"
              onClick={handlePrint}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close notes reader"
              className="rounded-lg border border-white/20 p-1.5 text-white/90 hover:bg-white/15 transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Utility Toolbar: Search, Zoom, Bookmark, Chapter Prev/Next */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 sm:px-6">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search all 100 revision points & practice MCQs..."
              className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-800 focus:border-[#0D47C9] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode === 'STRUCTURED' && (
              <>
                <div className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700">
                  <button
                    type="button"
                    onClick={() => setZoomPct((z) => Math.max(85, z - 10))}
                    className="rounded p-1 hover:bg-slate-100"
                    title="Zoom out"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-10 text-center tabular-nums">{zoomPct}%</span>
                  <button
                    type="button"
                    onClick={() => setZoomPct((z) => Math.min(145, z + 10))}
                    className="rounded p-1 hover:bg-slate-100"
                    title="Zoom in"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-0.5 rounded-lg border border-slate-300 bg-white p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setReadingTheme('light')}
                    className={`inline-flex items-center gap-1 rounded px-2 py-1 ${readingTheme === 'light' ? 'bg-[#071A3D] text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                    title="Light reading mode"
                  >
                    <Sun className="h-3 w-3" /> Light
                  </button>
                  <button
                    type="button"
                    onClick={() => setReadingTheme('sepia')}
                    className={`rounded px-2 py-1 ${readingTheme === 'sepia' ? 'bg-amber-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                    title="Sepia book mode"
                  >
                    Sepia
                  </button>
                  <button
                    type="button"
                    onClick={() => setReadingTheme('dark')}
                    className={`inline-flex items-center gap-1 rounded px-2 py-1 ${readingTheme === 'dark' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                    title="Dark reading mode"
                  >
                    <Moon className="h-3 w-3" /> Dark
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setMobileTocOpen((o) => !o)}
                  className="lg:hidden inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#071A3D]"
                >
                  <List className="h-3.5 w-3.5" /> Topics
                </button>
                <button
                  type="button"
                  onClick={toggleBookmark}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                    bookmarked
                      ? 'border-amber-400 bg-amber-50 text-amber-900'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Bookmark className={`h-3.5 w-3.5 ${bookmarked ? 'fill-amber-500 text-amber-500' : ''}`} />
                  <span className="hidden sm:inline">{bookmarked ? 'Bookmarked' : 'Bookmark'}</span>
                </button>
              </>
            )}

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!prevDoc}
                onClick={() => prevDoc && onSelectDoc(prevDoc)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev Ch
              </button>
              <button
                type="button"
                disabled={!nextDoc}
                onClick={() => nextDoc && onSelectDoc(nextDoc)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                Next Ch
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Reading Progress Bar */}
        {viewMode === 'STRUCTURED' && (
          <div className="h-1 w-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-[#0D47C9] transition-all duration-150"
              style={{ width: `${readingProgressPct}%` }}
            />
          </div>
        )}

        {/* Mobile Collapsible TOC Drawer */}
        {viewMode === 'STRUCTURED' && mobileTocOpen && (
          <div className="lg:hidden border-b border-slate-200 bg-slate-50 px-4 py-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <span>Jump to Section ({readingProgressPct}% read)</span>
              <button type="button" onClick={() => setMobileTocOpen(false)} className="text-[#0D47C9]">
                Hide
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tocItems.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => setMobileTocOpen(false)}
                  className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#071A3D]"
                >
                  {item.label}
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Main Reader Body */}
        <div className="flex flex-1 overflow-hidden">
          {/* Desktop Sidebar TOC */}
          {viewMode === 'STRUCTURED' && (
            <aside className="hidden w-64 shrink-0 overflow-y-auto border-r border-slate-200 bg-slate-50/70 p-4 lg:block">
              <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                Chapter Sections
              </div>
              <nav className="space-y-1">
                {tocItems.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="block rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-white hover:text-[#071A3D] hover:shadow-xs transition"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>

              <div className="mt-6 rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-600 space-y-1.5">
                <div className="font-bold text-[#071A3D]">Chapter Summary</div>
                <div>
                  <span className="text-slate-400">Revision Points:</span>{' '}
                  <strong className="text-[#071A3D]">{pack?.totalPoints || 100}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Practice MCQs:</span>{' '}
                  <strong className="text-[#071A3D]">{pack?.practiceMcqs.length || 0}</strong>
                </div>
                {studentId && (
                  <div className="mt-2 rounded bg-blue-50 px-2 py-1 text-[11px] text-[#071A3D]">
                    Student Copy: <strong>{studentName || studentId}</strong> ({studentId})
                  </div>
                )}
              </div>

              <a
                href={OFFICIAL_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp: {OFFICIAL_WHATSAPP_NUMBER}
              </a>
            </aside>
          )}

          {/* Reading Surface */}
          <div
            onScroll={(e) => {
              const el = e.currentTarget;
              const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
              setReadingProgressPct(Math.min(100, Math.round((el.scrollTop / maxScroll) * 100)));
            }}
            className={`flex-1 overflow-y-auto p-4 sm:p-8 transition-colors ${surfaceTone}`}
          >
            {viewMode === 'PDF_PREVIEW' ? (
              <div className="flex h-full flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-[#071A3D]">
                  <span>
                    Branded A4 Master Notes PDF — {pack?.totalPoints || 100} High-Yield Revision Points, Comparison Tables, Visual Diagram &amp;{' '}
                    {pack?.practiceMcqs.length || 25} Verified Practice MCQs.
                  </span>
                  <a
                    href={watermarkedPdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#0D47C9] hover:underline"
                  >
                    Open Full PDF <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
                <iframe
                  src={watermarkedPdfUrl}
                  title={`MTS PDF Preview — ${doc.chapterTitle}`}
                  className="h-[68vh] w-full flex-1 rounded-xl border border-slate-200 bg-slate-100"
                />
              </div>
            ) : loading ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500">
                Loading Master Chapter Notes...
              </div>
            ) : (
              <article
                style={{ fontSize: `${zoomPct}%` }}
                className="mx-auto max-w-4xl space-y-8 leading-relaxed"
              >
                {/* Clean Branded Cover Banner */}
                <header className="rounded-2xl border border-slate-200/30 bg-gradient-to-br from-[#071A3D] to-[#0E2F6B] p-6 text-white shadow-sm">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-widest text-amber-300">
                        MDCAT TESTING SERVICE • MTS MDCAT MASTERY • Your Success, Our First Priority.
                      </div>
                      <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                        Chapter {doc.chapterNumber}: {doc.chapterTitle}
                      </h1>
                      <p className="mt-2 text-xs sm:text-sm text-blue-100">
                        {doc.subjectName} • {pack?.totalPoints || 0} High-Yield Revision Points •{' '}
                        {pack?.practiceMcqs.length || 0} 10-Gate Verified MCQs • Serial:{' '}
                        <span className="font-mono font-semibold text-white">
                          {readerData?.document?.notesDocumentId || doc.notesDocumentId}
                        </span>
                      </p>
                    </div>
                    <img
                      src={OFFICIAL_MTS_LOGO_PATH}
                      alt="MTS Crest"
                      className="hidden sm:block h-16 w-16 rounded-xl border-2 border-amber-300/70 bg-white object-contain p-1"
                    />
                  </div>

                  {/* Seamless Chapter Context Action Bar */}
                  {onNavigateFromNote && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/15 pt-3.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-blue-200 mr-1">
                        Continue this chapter in:
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateFromNote('mcqs', {
                            subjectId: doc.subjectId,
                            chapterId: doc.chapterId,
                            chapterTitle: doc.chapterTitle,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-bold text-white transition"
                      >
                        <ClipboardList className="h-3.5 w-3.5" /> Practice MCQs
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateFromNote('revision', {
                            subjectId: doc.subjectId,
                            chapterId: doc.chapterId,
                            chapterTitle: doc.chapterTitle,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-bold text-white transition"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Revision Lab
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateFromNote('flashcards', {
                            subjectId: doc.subjectId,
                            chapterId: doc.chapterId,
                            chapterTitle: doc.chapterTitle,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-bold text-white transition"
                      >
                        <Layers className="h-3.5 w-3.5" /> Flashcards
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateFromNote('dani', {
                            subjectId: doc.subjectId,
                            chapterId: doc.chapterId,
                            chapterTitle: doc.chapterTitle,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs font-bold text-[#071A3D] transition"
                      >
                        <Sparkles className="h-3.5 w-3.5" /> Ask Dani Guide
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateFromNote('chapter-test', {
                            subjectId: doc.subjectId,
                            chapterId: doc.chapterId,
                            chapterTitle: doc.chapterTitle,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3 py-1.5 text-xs font-bold text-white transition"
                      >
                        <Brain className="h-3.5 w-3.5" /> Chapter Test
                      </button>
                    </div>
                  )}
                </header>

                {/* CHAPTER OVERVIEW & LEARNING OBJECTIVES */}
                {pack?.chapterOverview && (
                  <section id="sec-overview" className={`scroll-mt-6 rounded-2xl border p-5 space-y-3 ${cardTone}`}>
                    <h2 className="text-lg font-extrabold text-[#0D47C9]">Chapter Overview &amp; Learning Objectives</h2>
                    <p className="text-sm sm:text-[15px] leading-relaxed opacity-95">{pack.chapterOverview}</p>
                    {pack.learningObjectives.length > 0 && (
                      <ul className="space-y-1.5 pt-1 text-sm">
                        {pack.learningObjectives.map((obj, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            <span>{obj}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )}

                {/* COMPARISON TABLES */}
                {pack && pack.comparisonTables.length > 0 && (
                  <section id="sec-tables" className="scroll-mt-6 space-y-4">
                    <h2 className="border-b-2 border-[#0D47C9] pb-2 text-lg sm:text-xl font-extrabold">
                      High-Yield Comparison Tables
                    </h2>
                    {pack.comparisonTables.map((tbl, tIdx) => (
                      <div key={tIdx} className={`rounded-xl border overflow-hidden ${cardTone}`}>
                        <div className="bg-[#071A3D] px-4 py-2.5 text-sm font-bold text-white">
                          {tbl.title}
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs sm:text-sm border-collapse">
                            <thead>
                              <tr className={readingTheme === 'dark' ? 'bg-slate-800' : 'bg-slate-100'}>
                                {tbl.headers.map((h, hIdx) => (
                                  <th key={hIdx} className="px-3.5 py-2.5 font-bold border-b border-slate-300/60">
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/60">
                              {tbl.rows.map((row, rIdx) => (
                                <tr key={rIdx}>
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className={`px-3.5 py-2.5 align-top ${cIdx === 0 ? 'font-bold' : ''}`}
                                    >
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))}
                  </section>
                )}

                {/* KEY FORMULAS & VALUES */}
                {pack && pack.keyValuesOrFormulas.length > 0 && (
                  <section id="sec-formulas" className="scroll-mt-6 space-y-3">
                    <h2 className="border-b-2 border-[#0D47C9] pb-2 text-lg sm:text-xl font-extrabold">
                      Key Formulas &amp; Quantitative Benchmarks
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {pack.keyValuesOrFormulas.map((kv, idx) => (
                        <div key={idx} className={`rounded-xl border p-3.5 space-y-1 ${cardTone}`}>
                          <div className="text-xs font-bold uppercase tracking-wider text-[#0D47C9]">{kv.label}</div>
                          <div className="text-sm font-extrabold">{kv.value}</div>
                          <div className="text-xs opacity-80">{kv.note}</div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* 100 HIGH-YIELD REVISION POINTS ORGANIZED BY SUB-TOPIC */}
                {pack?.sections.map((sec, sIdx) => {
                  const filteredPoints = sec.points.filter((pt) => matchesSearch(pt.text));
                  if (queryLower && filteredPoints.length === 0) return null;
                  const start = sec.points[0]?.index;
                  const end = sec.points[sec.points.length - 1]?.index;
                  return (
                    <section key={sIdx} id={`sec-${sIdx}`} className="scroll-mt-6 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#071A3D] pb-2">
                        <h2 className="text-lg sm:text-xl font-extrabold text-[#071A3D]">{sec.title}</h2>
                        {start && end && (
                          <span className="text-xs font-bold text-[#0D47C9]">
                            Points {start}–{end}
                          </span>
                        )}
                      </div>
                      <ol className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white overflow-hidden">
                        {filteredPoints.map((pt) => (
                          <li
                            key={pt.index}
                            className={`flex items-start gap-3 px-4 py-3 text-sm sm:text-[15px] leading-relaxed ${
                              pt.index % 2 === 0 ? 'bg-slate-50/70' : 'bg-white'
                            }`}
                          >
                            <span className="mt-0.5 inline-flex h-6 min-w-7 shrink-0 items-center justify-center rounded-md bg-[#071A3D] px-1.5 font-mono text-xs font-bold text-white">
                              {pt.index}
                            </span>
                            <span className="text-slate-800">{pt.text}</span>
                          </li>
                        ))}
                      </ol>
                    </section>
                  );
                })}

                {/* MDCAT EXAM TRAPS & MEMORY LOCKS */}
                {pack && (pack.mdcatTraps.length > 0 || pack.memoryLocks.length > 0) && (
                  <section id="sec-traps" className="scroll-mt-6 grid gap-4 sm:grid-cols-2">
                    {pack.mdcatTraps.length > 0 && (
                      <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 text-amber-950 space-y-2">
                        <div className="flex items-center gap-2 text-sm font-extrabold text-amber-900">
                          <AlertTriangle className="h-4 w-4" /> High-Yield MDCAT Exam Traps
                        </div>
                        <ul className="space-y-1.5 text-xs sm:text-sm">
                          {pack.mdcatTraps.map((t, idx) => (
                            <li key={idx}>• {t}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {pack.memoryLocks.length > 0 && (
                      <div className="rounded-2xl border border-emerald-300 bg-emerald-50/80 p-4 text-emerald-950 space-y-2">
                        <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-900">
                          <Sparkles className="h-4 w-4" /> Rapid Memory Locks
                        </div>
                        <ul className="space-y-1.5 text-xs sm:text-sm">
                          {pack.memoryLocks.map((m, idx) => (
                            <li key={idx}>• {m}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </section>
                )}

                {/* VISUAL REVISION DIAGRAM */}
                {pack && pack.diagrams.length > 0 && (
                  <section id="sec-diagram" className="scroll-mt-6 space-y-4">
                    <h2 className="border-b-2 border-[#071A3D] pb-2 text-lg sm:text-xl font-extrabold">
                      Visual Revision Diagram
                    </h2>
                    {pack.diagrams.map((diag) => (
                      <div key={diag.id} className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-800 shadow-xs space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-extrabold text-[#071A3D]">{diag.title}</div>
                            <div className="text-xs text-slate-500">{diag.caption}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDiagramZoomed((z) => !z)}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-[#071A3D] hover:bg-slate-200"
                          >
                            <ZoomIn className="h-3.5 w-3.5" />
                            {diagramZoomed ? 'Reset Zoom' : 'Zoom Diagram'}
                          </button>
                        </div>

                        <div className={diagramZoomed ? 'overflow-x-auto pb-2' : ''}>
                          {diag.diagramType === 'DOUBLE_CIRCULATION' ? (
                            <svg
                              viewBox="0 0 720 260"
                              className={diagramZoomed ? 'min-w-[820px] h-auto' : 'w-full h-auto'}
                              role="img"
                              aria-label={diag.title}
                            >
                              <rect x="260" y="16" width="200" height="44" rx="10" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2" />
                              <text x="360" y="36" textAnchor="middle" fontSize="13" fontWeight="700" fill="#071A3D">LUNGS (Alveolar Gas Exchange)</text>
                              <text x="360" y="51" textAnchor="middle" fontSize="10" fill="#0369A1">CO₂ unloaded • O₂ loaded onto Hb</text>
                              <rect x="190" y="96" width="150" height="72" rx="10" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="2" />
                              <text x="265" y="122" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1E3A8A">RIGHT HEART</text>
                              <text x="265" y="140" textAnchor="middle" fontSize="10.5" fill="#1E40AF">RA → Tricuspid → RV</text>
                              <text x="265" y="156" textAnchor="middle" fontSize="10" fill="#1E40AF">(Deoxygenated Blood)</text>
                              <rect x="380" y="96" width="150" height="72" rx="10" fill="#FEE2E2" stroke="#DC2626" strokeWidth="2" />
                              <text x="455" y="122" textAnchor="middle" fontSize="12" fontWeight="700" fill="#991B1B">LEFT HEART</text>
                              <text x="455" y="140" textAnchor="middle" fontSize="10.5" fill="#B91C1C">LA → Bicuspid → LV</text>
                              <text x="455" y="156" textAnchor="middle" fontSize="10" fill="#B91C1C">(Oxygenated Blood)</text>
                              <rect x="240" y="204" width="240" height="44" rx="10" fill="#ECFDF5" stroke="#0F766E" strokeWidth="2" />
                              <text x="360" y="224" textAnchor="middle" fontSize="13" fontWeight="700" fill="#065F46">SYSTEMIC BODY TISSUES</text>
                              <text x="360" y="239" textAnchor="middle" fontSize="10" fill="#0F766E">O₂ delivered via capillaries • CO₂ returned</text>
                              <path d="M 265 96 L 265 38 L 260 38" fill="none" stroke="#1D4ED8" strokeWidth="2.5" />
                              <text x="115" y="72" fontSize="10.5" fontWeight="600" fill="#1D4ED8">Pulmonary Artery (Deoxy ↑)</text>
                              <path d="M 460 38 L 455 38 L 455 96" fill="none" stroke="#DC2626" strokeWidth="2.5" />
                              <text x="470" y="72" fontSize="10.5" fontWeight="600" fill="#DC2626">4 Pulmonary Veins (Oxy ↓)</text>
                              <path d="M 455 168 L 455 226 L 480 226" fill="none" stroke="#DC2626" strokeWidth="2.5" />
                              <text x="492" y="194" fontSize="10.5" fontWeight="600" fill="#DC2626">Aorta (Oxy ↓)</text>
                              <path d="M 240 226 L 265 226 L 265 168" fill="none" stroke="#1D4ED8" strokeWidth="2.5" />
                              <text x="128" y="194" fontSize="10.5" fontWeight="600" fill="#1D4ED8">Venae Cavae (Deoxy ↑)</text>
                            </svg>
                          ) : diag.diagramType === 'ENZYME_KINETICS' ? (
                            <svg
                              viewBox="0 0 720 240"
                              className={diagramZoomed ? 'min-w-[820px] h-auto' : 'w-full h-auto'}
                              role="img"
                              aria-label={diag.title}
                            >
                              <line x1="48" y1="26" x2="48" y2="205" stroke="#071A3D" strokeWidth="2" />
                              <line x1="48" y1="205" x2="325" y2="205" stroke="#071A3D" strokeWidth="2" />
                              <text x="58" y="34" fontSize="11" fontWeight="700" fill="#071A3D">Free Energy (G)</text>
                              <text x="180" y="226" fontSize="11" fontWeight="600" fill="#475569">Reaction Progress →</text>
                              <path d="M 65 125 C 125 18, 210 18, 305 178" fill="none" stroke="#DC2626" strokeWidth="2.8" strokeDasharray="6 4" />
                              <path d="M 65 125 C 130 80, 205 80, 305 178" fill="none" stroke="#0F766E" strokeWidth="3" />
                              <text x="135" y="42" fontSize="11" fontWeight="700" fill="#DC2626">Uncatalyzed (High Ea)</text>
                              <text x="128" y="96" fontSize="11" fontWeight="700" fill="#0F766E">Enzyme-Catalyzed (Low Ea)</text>
                              <text x="235" y="160" fontSize="10.5" fontWeight="700" fill="#0D47C9">ΔG Unchanged</text>

                              <line x1="395" y1="26" x2="395" y2="205" stroke="#071A3D" strokeWidth="2" />
                              <line x1="395" y1="205" x2="690" y2="205" stroke="#071A3D" strokeWidth="2" />
                              <text x="405" y="34" fontSize="11" fontWeight="700" fill="#071A3D">Reaction Velocity (V)</text>
                              <text x="515" y="226" fontSize="11" fontWeight="600" fill="#475569">Substrate Concentration [S] →</text>
                              <path d="M 397 203 C 425 56, 495 52, 678 52" fill="none" stroke="#0D47C9" strokeWidth="3" />
                              <path d="M 397 203 C 485 102, 560 58, 678 55" fill="none" stroke="#D97706" strokeWidth="2.6" />
                              <path d="M 397 203 C 430 124, 505 120, 678 120" fill="none" stroke="#DC2626" strokeWidth="2.6" />
                              <text x="530" y="44" fontSize="10.5" fontWeight="700" fill="#0D47C9">Normal Enzyme (Vmax)</text>
                              <text x="505" y="84" fontSize="10.5" fontWeight="700" fill="#D97706">Competitive (↑Km, Same Vmax)</text>
                              <text x="498" y="138" fontSize="10.5" fontWeight="700" fill="#DC2626">Non-Competitive (↓Vmax, Same Km)</text>
                            </svg>
                          ) : diag.diagramType === 'NEPHRON_FILTRATION' ? (
                            <svg
                              viewBox="0 0 720 220"
                              className={diagramZoomed ? 'min-w-[820px] h-auto' : 'w-full h-auto'}
                              role="img"
                              aria-label={diag.title}
                            >
                              <rect x="16" y="36" width="154" height="148" rx="12" fill="#FEE2E2" stroke="#DC2626" strokeWidth="2" />
                              <text x="93" y="64" textAnchor="middle" fontSize="12" fontWeight="700" fill="#991B1B">1. GLOMERULUS</text>
                              <text x="93" y="84" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#DC2626">Ultrafiltration</text>
                              <text x="93" y="108" textAnchor="middle" fontSize="10" fill="#1E293B">NFP ~10 mmHg</text>
                              <text x="93" y="126" textAnchor="middle" fontSize="10" fill="#1E293B">GFR ~180 L/day</text>
                              <text x="93" y="144" textAnchor="middle" fontSize="10" fill="#1E293B">No RBCs / Protein</text>

                              <line x1="170" y1="110" x2="194" y2="110" stroke="#071A3D" strokeWidth="2.5" />
                              <rect x="194" y="36" width="154" height="148" rx="12" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="2" />
                              <text x="271" y="64" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1E3A8A">2. PCT (Cortex)</text>
                              <text x="271" y="84" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#1D4ED8">Reabsorption</text>
                              <text x="271" y="108" textAnchor="middle" fontSize="10" fill="#1E293B">100% Glucose &amp; AA</text>
                              <text x="271" y="126" textAnchor="middle" fontSize="10" fill="#1E293B">~65% Na⁺ &amp; H₂O</text>
                              <text x="271" y="144" textAnchor="middle" fontSize="10" fill="#1E293B">Secretes H⁺, NH₃</text>

                              <line x1="348" y1="110" x2="372" y2="110" stroke="#071A3D" strokeWidth="2.5" />
                              <rect x="372" y="36" width="154" height="148" rx="12" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
                              <text x="449" y="64" textAnchor="middle" fontSize="12" fontWeight="700" fill="#92400E">3. LOOP OF HENLE</text>
                              <text x="449" y="84" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#D97706">Countercurrent</text>
                              <text x="449" y="108" textAnchor="middle" fontSize="10" fill="#1E293B">Down: H₂O exits</text>
                              <text x="449" y="126" textAnchor="middle" fontSize="10" fill="#1E293B">Up: NaCl pumped</text>
                              <text x="449" y="144" textAnchor="middle" fontSize="10" fill="#1E293B">300 → 1200 mOsm/L</text>

                              <line x1="526" y1="110" x2="550" y2="110" stroke="#071A3D" strokeWidth="2.5" />
                              <rect x="550" y="36" width="154" height="148" rx="12" fill="#ECFDF5" stroke="#0F766E" strokeWidth="2" />
                              <text x="627" y="64" textAnchor="middle" fontSize="12" fontWeight="700" fill="#065F46">4. DCT &amp; DUCT</text>
                              <text x="627" y="84" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#0F766E">Hormonal Control</text>
                              <text x="627" y="108" textAnchor="middle" fontSize="10" fill="#1E293B">Aldosterone: Na⁺ in</text>
                              <text x="627" y="126" textAnchor="middle" fontSize="10" fill="#1E293B">ADH: Aquaporin-2</text>
                              <text x="627" y="144" textAnchor="middle" fontSize="10" fill="#1E293B">Urine ~1.5 L/day</text>
                            </svg>
                          ) : (
                            <div className="grid gap-3 sm:grid-cols-2">
                              {diag.steps.map((st, idx) => (
                                <div key={idx} className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5">
                                  <div className="text-xs font-extrabold text-teal-900">{st.label}</div>
                                  <div className="mt-1 text-xs text-slate-700 leading-relaxed">{st.detail}</div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </section>
                )}

                {/* QUICK CHAPTER RECAP */}
                {pack && pack.chapterRecap.length > 0 && (
                  <section className={`rounded-2xl border p-5 space-y-2 ${cardTone}`}>
                    <h2 className="text-base font-extrabold text-[#0D47C9]">Quick Revision Recap</h2>
                    <ul className="space-y-1.5 text-sm">
                      {pack.chapterRecap.map((r, idx) => (
                        <li key={idx}>• {r}</li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* CURATED CHAPTER PRACTICE MCQs */}
                {pack && pack.practiceMcqs.length > 0 && (
                  <section id="sec-mcqs" className="scroll-mt-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#071A3D] pb-2">
                      <h2 className="text-lg sm:text-xl font-extrabold text-[#071A3D]">
                        Chapter Practice MCQs ({pack.practiceMcqs.length} Questions)
                      </h2>
                      <span className="text-xs font-semibold text-slate-500">
                        Click any option to check your answer immediately
                      </span>
                    </div>

                    <div className="space-y-4">
                      {pack.practiceMcqs
                        .filter((q) =>
                          matchesSearch(`${q.questionText} ${q.optionA} ${q.optionB} ${q.optionC} ${q.optionD} ${q.explanation}`)
                        )
                        .map((q) => {
                          const picked = selectedOptions[q.id];
                          const revealed = Boolean(revealedMcqs[q.id] || picked);
                          return (
                            <div key={q.id} className="rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xs space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-500">
                                <span>{doc.subjectName} • {doc.chapterTitle} • {q.topic || doc.chapterTitle}</span>
                                <span className="flex items-center gap-2">
                                  <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">{q.questionType || 'Conceptual'}</span>
                                  <span className={`rounded px-2 py-0.5 ${q.difficulty === 'Difficult' ? 'bg-rose-100 text-rose-800' : q.difficulty === 'Easy' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}`}>
                                    {q.difficulty}
                                  </span>
                                </span>
                              </div>
                              <div className="font-semibold text-slate-900 text-sm sm:text-base">
                                Q{q.number}. {q.questionText}
                              </div>
                              <div className="grid gap-2 sm:grid-cols-2">
                                {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                                  const optText =
                                    opt === 'A'
                                      ? q.optionA
                                      : opt === 'B'
                                        ? q.optionB
                                        : opt === 'C'
                                          ? q.optionC
                                          : q.optionD;
                                  const isCorrect = q.correctOption === opt;
                                  const isSelected = picked === opt;
                                  let tone = 'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-[#0D47C9]';
                                  if (revealed && isCorrect) {
                                    tone = 'border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold';
                                  } else if (revealed && isSelected && !isCorrect) {
                                    tone = 'border-rose-400 bg-rose-50 text-rose-950';
                                  }
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() =>
                                        setSelectedOptions((prev) => ({
                                          ...prev,
                                          [q.id]: opt,
                                        }))
                                      }
                                      className={`rounded-lg border px-3 py-2 text-left text-xs sm:text-sm transition ${tone}`}
                                    >
                                      <span className="font-bold mr-1.5">{opt}.</span>
                                      {optText}
                                    </button>
                                  );
                                })}
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedMcqs((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                                  }
                                  className="text-xs font-bold text-[#0D47C9] hover:underline"
                                >
                                  {revealed ? 'Hide Answer & Explanation' : 'Show Answer & Explanation'}
                                </button>
                                {revealed && (
                                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Correct Answer: Option {q.correctOption}
                                  </span>
                                )}
                              </div>
                              {revealed && (
                                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs sm:text-sm text-emerald-950 space-y-1.5">
                                  <div><strong>Why Option {q.correctOption} is Correct:</strong> {q.explanation}</div>
                                  {q.coreConcept && <div><strong>Core Concept:</strong> {q.coreConcept}</div>}
                                  {q.mdcatInsight && <div><strong>MDCAT Insight:</strong> {q.mdcatInsight}</div>}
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
      </div>
    </div>
  );
};
