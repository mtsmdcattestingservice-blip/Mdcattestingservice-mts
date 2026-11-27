import React, { useState, useEffect, useCallback } from 'react';
import {
  Award,
  ExternalLink,
  X,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  ArrowRight,
  Compass,
  ShieldCheck,
} from 'lucide-react';
import type { StudentAchievement } from '../types/mts';

interface HallOfAchievementSectionProps {
  achievements: StudentAchievement[];
  facebookAnnouncementUrl?: string;
  facebookPageUrl?: string;
  onStartPreparation: () => void;
  externalPreviewAchievement?: StudentAchievement | null;
  onClearExternalPreview?: () => void;
}

const DEFAULT_ANNOUNCEMENT_URL =
  'https://www.facebook.com/photo?fbid=122194431890400182&set=a.122105057870400182';

export const HallOfAchievementSection: React.FC<HallOfAchievementSectionProps> = ({
  achievements,
  facebookAnnouncementUrl = DEFAULT_ANNOUNCEMENT_URL,
  facebookPageUrl = '',
  onStartPreparation,
  externalPreviewAchievement = null,
  onClearExternalPreview,
}) => {
  const [activeCategory, setActiveCategory] = useState<
    'ALL' | 'MEDICAL_ADMISSION' | 'CAREER_ACHIEVEMENT'
  >('ALL');
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const publishedAchievements = achievements
    .filter((a) => a.publicationStatus === 'PUBLISHED')
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const filteredAchievements = publishedAchievements.filter((a) => {
    if (activeCategory === 'ALL') return true;
    return a.categoryGroup === activeCategory;
  });

  const mbbsAchievements = filteredAchievements.filter(
    (a) => a.categoryGroup === 'MEDICAL_ADMISSION'
  );
  const careerAchievements = filteredAchievements.filter(
    (a) => a.categoryGroup === 'CAREER_ACHIEVEMENT'
  );

  useEffect(() => {
    if (externalPreviewAchievement) {
      const idx = publishedAchievements.findIndex((a) => a.id === externalPreviewAchievement.id);
      if (idx >= 0) {
        setPreviewIndex(idx);
      }
    }
  }, [externalPreviewAchievement, publishedAchievements]);

  const closeLightbox = useCallback(() => {
    setPreviewIndex(null);
    if (onClearExternalPreview) onClearExternalPreview();
  }, [onClearExternalPreview]);

  const showPrev = useCallback(() => {
    setPreviewIndex((prev) => {
      if (prev === null || publishedAchievements.length === 0) return null;
      return (prev - 1 + publishedAchievements.length) % publishedAchievements.length;
    });
  }, [publishedAchievements.length]);

  const showNext = useCallback(() => {
    setPreviewIndex((prev) => {
      if (prev === null || publishedAchievements.length === 0) return null;
      return (prev + 1) % publishedAchievements.length;
    });
  }, [publishedAchievements.length]);

  useEffect(() => {
    if (previewIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') showPrev();
      if (e.key === 'ArrowRight') showNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewIndex, closeLightbox, showPrev, showNext]);

  const activePreviewItem =
    previewIndex !== null ? publishedAchievements[previewIndex] || null : null;

  const hasVerifiedFacebookPage =
    Boolean(facebookPageUrl && facebookPageUrl.trim()) &&
    /^https?:\/\//i.test(facebookPageUrl.trim()) &&
    !facebookPageUrl.includes('/search/');

  const renderAchievementCard = (item: StudentAchievement) => {
    const globalIdx = publishedAchievements.findIndex((a) => a.id === item.id);
    const isCareer = item.categoryGroup === 'CAREER_ACHIEVEMENT';
    const isBroken = brokenImages[item.id];

    return (
      <article
        key={item.id}
        data-testid={`achievement-card-${item.id}`}
        className="group bg-white dark:bg-[#101B33] border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between transition-all duration-300 hover:border-[#C59B27] hover:shadow-lg"
      >
        {/* Uncropped Square Poster Container (object-contain preserves all names & badges) */}
        <button
          type="button"
          onClick={() => setPreviewIndex(globalIdx >= 0 ? globalIdx : 0)}
          aria-label={`View full-size achievement graphic for ${item.studentName} — ${item.achievementTitle}`}
          className="relative w-full aspect-square bg-[#F4F6FA] dark:bg-[#0B1324] p-2.5 flex items-center justify-center overflow-hidden border-b border-slate-200/80 dark:border-slate-800 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B27]"
        >
          {!isBroken ? (
            <img
              src={item.imageUrl}
              alt={`${item.studentName} — ${item.achievementTitle} | MDCAT TESTING SERVICE`}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() =>
                setBrokenImages((prev) => ({
                  ...prev,
                  [item.id]: true,
                }))
              }
              className="w-full h-full object-contain rounded-lg transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="w-full h-full rounded-lg bg-[#101B33] text-white p-6 flex flex-col items-center justify-center text-center gap-2">
              <Award className="w-9 h-9 text-[#E5C158]" />
              <div className="text-base font-bold">{item.studentName}</div>
              <div className="text-xs text-teal-300">{item.achievementTitle}</div>
              <div className="text-[11px] text-slate-400">MDCAT TESTING SERVICE</div>
            </div>
          )}

          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#101B33]/85 text-white text-[11px] font-medium opacity-0 group-hover:opacity-100 transition-opacity">
            <Maximize2 className="w-3 h-3" />
            Full Size
          </span>
        </button>

        {/* Clean Institutional Caption — Zero Pill Clutter */}
        <div className="p-4 flex flex-col justify-between gap-2.5 flex-1">
          <div className="space-y-1">
            <div
              className={`text-[11px] font-semibold tracking-wider uppercase ${
                isCareer
                  ? 'text-indigo-700 dark:text-indigo-300'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {isCareer ? 'CAREER ACHIEVEMENT · ISSB / PAF' : 'MEDICAL ADMISSION · MBBS'}
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
              {item.studentName}
            </h3>
            <div className="text-xs font-semibold text-[#101B33] dark:text-[#E5C158]">
              {item.achievementTitle}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-0.5">
              {item.description}
            </p>
          </div>

          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>{item.category}</span>
            <button
              type="button"
              onClick={() => setPreviewIndex(globalIdx >= 0 ? globalIdx : 0)}
              className="font-semibold text-[#101B33] dark:text-teal-300 hover:underline"
            >
              View Poster
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <section
      id="hall-of-achievement"
      aria-labelledby="hall-of-achievement-heading"
      className="bg-[#FAFBFD] dark:bg-[#0D1629] border-b border-slate-200 dark:border-slate-800"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-12 py-16 lg:py-20 space-y-12">
        {/* Institutional Header Block */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end border-b border-slate-200 dark:border-slate-800 pb-8">
          <div className="lg:col-span-8 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.14em] uppercase text-[#9A7414] dark:text-[#E5C158]">
              <Award className="w-4 h-4" />
              <span>MDCAT TESTING SERVICE · MTS HALL OF ACHIEVEMENT</span>
            </div>
            <h2
              id="hall-of-achievement-heading"
              className="font-display text-3xl sm:text-4xl font-bold text-[#101B33] dark:text-white tracking-tight leading-[1.15]"
              style={{ textWrap: 'balance' }}
            >
              Celebrating Dreams. Recognizing Excellence. Inspiring Future Doctors.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
              Behind every achievement is a journey of dedication, determination and hard work. At{' '}
              <strong className="text-slate-900 dark:text-white">MDCAT TESTING SERVICE</strong>, we
              take pride in celebrating our students as they move closer to their dreams.
            </p>
          </div>

          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col items-start lg:items-end justify-end gap-3">
            <a
              href={facebookAnnouncementUrl || DEFAULT_ANNOUNCEMENT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#101B33] hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold transition-colors"
            >
              <span>VIEW ORIGINAL FACEBOOK ANNOUNCEMENT</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>

            {hasVerifiedFacebookPage && (
              <a
                href={facebookPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors"
              >
                <span>FOLLOW US ON FACEBOOK</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            )}
          </div>
        </div>

        {/* Gallery Bar: Heading + Clean Category Filter Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold tracking-tight text-[#101B33] dark:text-white uppercase">
              OUR PROUD ACHIEVERS
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Authentic MDCAT TESTING SERVICE student achievement announcements. Click any poster to view full resolution.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter student achievements by category"
            className="flex flex-wrap items-center gap-2"
          >
            {(
              [
                { id: 'ALL', label: `All Achievers (${publishedAchievements.length})` },
                {
                  id: 'MEDICAL_ADMISSION',
                  label: `MBBS Selection (${publishedAchievements.filter((a) => a.categoryGroup === 'MEDICAL_ADMISSION').length})`,
                },
                {
                  id: 'CAREER_ACHIEVEMENT',
                  label: `Career Achievement · ISSB / PAF (${publishedAchievements.filter((a) => a.categoryGroup === 'CAREER_ACHIEVEMENT').length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={activeCategory === tab.id}
                onClick={() => setActiveCategory(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeCategory === tab.id
                    ? 'bg-[#101B33] dark:bg-teal-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Medical Admission (MBBS) Grid */}
        {mbbsAchievements.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-slate-800 pb-2">
              <div className="text-xs font-bold tracking-wider uppercase text-emerald-700 dark:text-emerald-400">
                MBBS SELECTIONS · FUTURE DOCTORS
              </div>
              <div className="text-xs text-slate-500 font-mono-tabular">
                {mbbsAchievements.length} Verified {mbbsAchievements.length === 1 ? 'Achiever' : 'Achievers'}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {mbbsAchievements.map((item) => renderAchievementCard(item))}
            </div>
          </div>
        )}

        {/* Career Achievement (ISSB / PAF) — Explicitly Separated from MBBS */}
        {careerAchievements.length > 0 && (
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-slate-800 pb-2">
              <div className="text-xs font-bold tracking-wider uppercase text-indigo-700 dark:text-indigo-300">
                CAREER ACHIEVEMENT · ISSB RECOMMENDATION (PAF)
              </div>
              <div className="text-xs text-slate-500 font-mono-tabular">
                {careerAchievements.length} Verified {careerAchievements.length === 1 ? 'Achiever' : 'Achievers'}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {careerAchievements.map((item) => renderAchievementCard(item))}
            </div>
          </div>
        )}

        {/* Prominent Ongoing Success Banner */}
        <div className="rounded-xl bg-gradient-to-r from-[#101B33] via-[#152547] to-[#101B33] border border-[#C59B27]/40 p-8 lg:p-10 text-white">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.14em] uppercase text-[#E5C158]">
                <ShieldCheck className="w-4 h-4" />
                <span>THESE ARE JUST THE BEGINNING. MANY MORE SUCCESS STORIES ARE COMING SOON!</span>
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
                YOUR SUCCESS STORY COULD BE NEXT.
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                Our journey of success continues. Many more achievements and inspiring student
                stories are on the way! We do not just prepare students for examinations. We
                celebrate their journeys, support their ambitions and recognize their achievements.
              </p>
              <div className="text-xs font-bold tracking-wider uppercase text-teal-300 pt-1">
                MANY MORE SUCCESS STORIES ARE COMING SOON!
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3">
              <button
                type="button"
                onClick={onStartPreparation}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#E5C158] hover:bg-[#d6b249] text-[#0B1324] text-xs font-bold tracking-wide uppercase transition-colors"
              >
                <span>START YOUR MDCAT PREPARATION</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#subscription"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-slate-600 hover:border-slate-400 text-slate-200 text-xs font-semibold transition-colors"
              >
                <Compass className="w-3.5 h-3.5 text-teal-300" />
                <span>Explore Enrollment & Plans</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Size Achievement Poster Lightbox Modal */}
      {activePreviewItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/88 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
          onClick={closeLightbox}
          role="dialog"
          aria-modal="true"
          aria-labelledby="achievement-lightbox-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#101B33] border border-slate-200 dark:border-slate-700 rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[11px] font-bold tracking-wider uppercase text-teal-600 dark:text-teal-400">
                  MDCAT TESTING SERVICE · {activePreviewItem.category}
                </div>
                <h3
                  id="achievement-lightbox-title"
                  className="text-lg font-bold text-slate-900 dark:text-white"
                >
                  {activePreviewItem.studentName} — {activePreviewItem.achievementTitle}
                </h3>
              </div>

              <button
                type="button"
                onClick={closeLightbox}
                aria-label="Close full-size achievement preview"
                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative bg-[#0B1324] p-4 sm:p-6 flex items-center justify-center">
              <img
                src={activePreviewItem.imageUrl}
                alt={`${activePreviewItem.studentName} — ${activePreviewItem.achievementTitle} Official Achievement Poster`}
                referrerPolicy="no-referrer"
                className="max-h-[62vh] w-auto max-w-full object-contain rounded-lg"
              />

              {publishedAchievements.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={showPrev}
                    aria-label="Previous achiever"
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white border border-slate-700"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={showNext}
                    aria-label="Next achiever"
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white border border-slate-700"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div className="space-y-1">
                <p className="text-slate-700 dark:text-slate-300">{activePreviewItem.description}</p>
                <div className="text-slate-500 font-mono-tabular">
                  Poster {(previewIndex ?? 0) + 1} of {publishedAchievements.length} · Press ESC to close
                </div>
              </div>
              <a
                href={activePreviewItem.facebookAnnouncementUrl || facebookAnnouncementUrl || DEFAULT_ANNOUNCEMENT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#101B33] dark:bg-teal-600 text-white font-semibold whitespace-nowrap shrink-0"
              >
                <span>View Original Announcement</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
