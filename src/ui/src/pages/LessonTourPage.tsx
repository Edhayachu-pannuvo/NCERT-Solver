import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Mic, Pause, Play, RotateCcw } from 'lucide-react';
import { Teacher } from '../components/Teacher';
import { ChapterVideosSection } from '../components/VideoSection';
import { getAIConnectionStatus } from '../lib/aiAuth';
import {
  ChapterData,
  StudentProfile,
  getPrettyChapterTitle,
  getSubjectPalette,
} from '../types/ncert';

interface LessonTourPageProps {
  chapter: ChapterData;
  initialStep?: number;
  profile: StudentProfile | null;
  onBackToHome: () => void;
  onBackToLibrary: () => void;
  onOpenQuiz: () => void;
  onAskAboutPage: (question: string) => void;
}

export const LessonTourPage: React.FC<LessonTourPageProps> = ({
  chapter,
  initialStep = 0,
  profile,
  onBackToHome,
  onBackToLibrary,
  onOpenQuiz,
  onAskAboutPage,
}) => {
  const steps = chapter.tour_steps;
  const aiStatus = getAIConnectionStatus();
  const [stepIdx, setStepIdx] = useState(initialStep);
  const [wordIdx, setWordIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [teacherMode, setTeacherMode] = useState<'simple' | '3d'>('3d');
  const [pageViewMode, setPageViewMode] = useState<'guided' | 'pdf'>('guided');
  const [pageIdx, setPageIdx] = useState(() => {
    const targetPage = steps[initialStep]?.page_number || 1;
    const found = chapter.pages.findIndex((p) => p.page_number === targetPage);
    return found >= 0 ? found : 0;
  });
  const [doubtDraft, setDoubtDraft] = useState('');

  const curStep = steps[stepIdx] || steps[0];
  const words = (curStep?.say || '').split(' ').filter(Boolean);
  const curPage = chapter.pages[pageIdx] || chapter.pages[0];
  const palette = getSubjectPalette(chapter.subject);
  const prettyTitle = getPrettyChapterTitle(chapter.title, chapter.subject);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setWordIdx((prev) => prev + 1);
    }, 300);
    return () => clearInterval(timer);
  }, [playing]);

  useEffect(() => {
    if (!playing) return;
    if (wordIdx <= words.length + 3) return;
    if (stepIdx < steps.length - 1) {
      const nextStep = stepIdx + 1;
      setStepIdx(nextStep);
      setWordIdx(0);
      const pNum = steps[nextStep]?.page_number;
      const pIdx = chapter.pages.findIndex((p) => p.page_number === pNum);
      if (pIdx >= 0) setPageIdx(pIdx);
    } else {
      setPlaying(false);
    }
  }, [wordIdx, words.length, playing, stepIdx, steps, chapter.pages]);

  const selectStep = (idx: number) => {
    setStepIdx(idx);
    setWordIdx(0);
    setPlaying(true);
    const pNum = steps[idx]?.page_number;
    const pIdx = chapter.pages.findIndex((p) => p.page_number === pNum);
    if (pIdx >= 0) setPageIdx(pIdx);
  };

  const handleSubmitDoubt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!doubtDraft.trim()) return;
    setPlaying(false);
    onAskAboutPage(doubtDraft.trim());
  };

  const paragraphs = (curPage?.content || 'No text on this page.')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="min-h-screen lg:h-screen w-full max-w-full overflow-x-clip flex flex-col bg-[#FFF8EF] text-[#1B1F3B] lg:overflow-hidden">
      {/* Top Bar */}
      <header className="flex-shrink-0 flex flex-wrap items-center gap-2 sm:gap-3 md:gap-6 px-4 sm:px-5 md:px-7 py-2.5 sm:py-3 bg-white border-b-[1.5px] border-[#EFE4D3]">
        <button
          onClick={onBackToHome}
          className="font-display text-lg sm:text-xl font-extrabold text-[#1B1F3B] cursor-pointer"
        >
          NCERT Solver
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 sm:gap-2 flex-1 min-w-[140px] text-xs sm:text-sm font-bold text-[#565B7A] truncate">
          <button onClick={onBackToLibrary} className="hover:underline cursor-pointer flex-shrink-0">
            Library
          </button>
          <span>/</span>
          <span style={{ color: palette.deep }} className="flex-shrink-0">{chapter.subject}</span>
          <span className="hidden sm:inline">/</span>
          <span className="hidden sm:inline text-[#1B1F3B] font-extrabold truncate">{prettyTitle}</span>
        </nav>

        <span
          className={`hidden sm:flex h-9 px-3.5 rounded-full items-center gap-2 text-[13px] font-extrabold ${
            aiStatus.connected ? 'bg-[#DFF5EA] text-[#1A7F52]' : 'bg-[#FFF1D1] text-[#8A4B00]'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${aiStatus.connected ? 'bg-[#1A7F52]' : 'bg-[#FFB547]'}`}
          />
          {aiStatus.connected ? 'OpenRouter Connected' : 'Local Guide Mode'}
        </span>

        <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#FFE27A] text-[#6B4A00] flex items-center justify-center font-display text-sm sm:text-lg font-extrabold flex-shrink-0">
          {(profile?.displayName || 'S').charAt(0).toUpperCase()}
        </span>
      </header>

      {/* Mobile Sticky Teacher Bar */}
      <div className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b-[1.5px] border-[#EFE4D3] px-4 py-2.5 flex items-center gap-3">
        <Teacher character={profile?.teacherCharacter} pose="head" size={44} talking={playing} />
        <div className="flex-1 min-w-0">
          <div className="text-[11px] font-extrabold text-[#4F46E5] uppercase tracking-wide">
            Step {stepIdx + 1}/{steps.length} · {curStep?.title}
          </div>
          <p className="text-xs font-bold text-[#1B1F3B] line-clamp-2 leading-snug m-0">
            {curStep?.say}
          </p>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause' : 'Play'}
            className="w-9 h-9 rounded-full bg-[#1B1F3B] text-white flex items-center justify-center cursor-pointer"
          >
            {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
          </button>
          <button
            onClick={() => selectStep(Math.min(steps.length - 1, stepIdx + 1))}
            aria-label="Next step"
            className="w-9 h-9 rounded-full border-2 border-[#E9DFCF] bg-white text-[#1B1F3B] flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenQuiz}
            className="h-9 px-3 rounded-xl bg-[#1A7F52] text-white text-xs font-extrabold cursor-pointer"
          >
            Quiz
          </button>
        </div>
      </div>

      {/* Split Screen */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-visible lg:overflow-auto">
        {/* Left: Textbook Page */}
        <main className="w-full lg:flex-1 min-w-0 flex flex-col items-center gap-3.5 p-4 sm:p-6 md:p-8 lg:overflow-y-auto">
          {/* View Mode Toggle */}
          <div className="w-full max-w-[680px] flex items-center justify-between gap-3">
            <span className="text-xs font-extrabold tracking-wider uppercase text-[#565B7A]">
              Book View
            </span>
            <div className="flex p-0.5 gap-0.5 rounded-full bg-[#EFE4D3]">
              <button
                onClick={() => setPageViewMode('guided')}
                className={`h-8 px-3.5 rounded-full text-xs font-extrabold cursor-pointer ${
                  pageViewMode === 'guided' ? 'bg-white text-[#1B1F3B] shadow-sm' : 'text-[#565B7A]'
                }`}
              >
                Text + Figures
              </button>
              <button
                onClick={() => setPageViewMode('pdf')}
                className={`h-8 px-3.5 rounded-full text-xs font-extrabold cursor-pointer ${
                  pageViewMode === 'pdf' ? 'bg-white text-[#1B1F3B] shadow-sm' : 'text-[#565B7A]'
                }`}
              >
                Original NCERT Page
              </button>
            </div>
          </div>

          {pageViewMode === 'pdf' ? (
            <div className="w-full max-w-[680px] bg-white rounded-[18px] border-[1.5px] border-[#EFE4D3] shadow-[0_4px_0_#EFE4D3] overflow-hidden">
              <img
                src={`/api/page-image/${encodeURIComponent(chapter.id)}/${curPage?.page_number || 1}`}
                alt={`Official NCERT ${chapter.subject} page ${curPage?.page_number || 1}`}
                className="w-full h-auto block"
              />
            </div>
          ) : (
            <article
              aria-label={`Textbook page ${curPage?.page_number || 1}`}
              className="relative w-full max-w-[680px] bg-[#FFFDF8] rounded-[18px] border-[1.5px] border-[#EFE4D3] shadow-[0_4px_0_#EFE4D3] px-5 sm:px-12 py-6 sm:py-9 font-book text-[16px] sm:text-[17px] leading-[1.68] text-[#2A2A28] flex flex-col gap-3.5"
            >
              <div className="flex justify-between font-sans text-xs font-extrabold tracking-[0.06em] text-[#6E6453]">
                <span>
                  NCERT · {chapter.subject.toUpperCase()} · CLASS {chapter.grade}
                </span>
                <span>Page {curPage?.page_number || 1}</span>
              </div>

              {paragraphs.map((para, idx) => {
                const isHeading = /^(\d+\.\d+(\.\d+)?\s+[A-Za-z]|Activity\s+\d+\.\d+|Example\s+\d+\.\d+)/.test(para);
                const isBullet = para.startsWith('• ');
                const isHighlighted =
                  !isHeading &&
                  curStep?.highlight &&
                  curStep.page_number === curPage?.page_number &&
                  (para.toLowerCase().includes(curStep.highlight.slice(0, 28).toLowerCase()) ||
                    idx === 0);

                if (isHeading) {
                  return (
                    <h2 key={idx} className="font-display text-[22px] font-bold text-[#1B1F3B] mt-2 mb-0">
                      {para}
                    </h2>
                  );
                }

                return (
                  <p
                    key={idx}
                    className={`relative -mx-2.5 px-2.5 py-1.5 rounded-lg transition-all duration-700 ${
                      isBullet ? 'pl-5' : ''
                    }`}
                    style={{
                      backgroundColor: isHighlighted ? '#FFE27A' : 'transparent',
                    }}
                  >
                    {isHighlighted && (
                      <span
                        aria-hidden="true"
                        className="hidden sm:block absolute -left-5 top-3.5 w-3.5 h-3.5 rounded-full bg-[#4F46E5]"
                        style={{ animation: 'ncPulse 1.4s ease-out infinite' }}
                      />
                    )}
                    {para}
                  </p>
                );
              })}

              {curPage?.has_visual && (
                <div className="mt-1 rounded-2xl border-[1.5px] border-[#E4D8C3] bg-white overflow-hidden">
                  <div className="px-3.5 py-2 bg-[#FFF8EF] border-b border-[#EFE4D3] flex items-center justify-between font-sans text-xs font-extrabold text-[#565B7A]">
                    <span>ACTIVITY &amp; FIGURE FROM THIS PAGE</span>
                    <button
                      onClick={() => setPageViewMode('pdf')}
                      className="text-[#4F46E5] hover:underline cursor-pointer"
                    >
                      View full page →
                    </button>
                  </div>
                  <img
                    src={`/api/figure-image/${encodeURIComponent(chapter.id)}/${curPage.page_number}`}
                    alt={`Activity and figure from NCERT page ${curPage.page_number}`}
                    className="w-full h-auto block"
                  />
                </div>
              )}

              {curStep?.visual_card && curStep.page_number === curPage?.page_number && (
                <div
                  className="mt-2 p-4 rounded-[20px] bg-[#1B1F3B] text-white shadow-[0_8px_24px_rgba(27,31,59,0.28)] flex flex-wrap items-center gap-4 font-sans"
                  style={{ animation: 'ncRise 400ms ease-out both' }}
                >
                  <span className="text-[11px] font-extrabold tracking-[0.08em] text-[#FFE27A] uppercase">
                    {curStep.visual_card.badge}
                  </span>
                  <div className="flex-1 flex flex-wrap items-center justify-center gap-3 text-base font-extrabold">
                    <span className="px-3 py-1 rounded-xl bg-white/10">{curStep.visual_card.left}</span>
                    <span className="text-[#FFE27A] text-lg">{curStep.visual_card.arrow}</span>
                    <span className="px-3 py-1 rounded-xl bg-white text-[#1B1F3B]">{curStep.visual_card.right}</span>
                  </div>
                </div>
              )}
            </article>
          )}

          {/* Page Controls */}
          <div className="flex items-center gap-4 text-sm font-extrabold text-[#565B7A]">
            <button
              onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
              disabled={pageIdx === 0}
              aria-label="Previous page"
              className="w-11 h-11 rounded-full border-2 border-[#E9DFCF] bg-white text-[#1B1F3B] flex items-center justify-center cursor-pointer disabled:opacity-40"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span>
              Page {curPage?.page_number || 1} of {chapter.pages.length}
            </span>
            <button
              onClick={() => setPageIdx((p) => Math.min(chapter.pages.length - 1, p + 1))}
              disabled={pageIdx >= chapter.pages.length - 1}
              aria-label="Next page"
              className="w-11 h-11 rounded-full border-2 border-[#E9DFCF] bg-white text-[#1B1F3B] flex items-center justify-center cursor-pointer disabled:opacity-40"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </main>

        {/* Right: AI Tour Guide Teacher Panel */}
        <aside
          aria-label="Teacher"
          className="w-full lg:w-[440px] flex-shrink-0 bg-white border-t-[1.5px] lg:border-t-0 lg:border-l-[1.5px] border-[#EFE4D3] flex flex-col gap-4 p-6 overflow-y-auto"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex-1 text-[13px] font-extrabold text-[#565B7A]">
              Step {stepIdx + 1} of {steps.length} · {playing ? 'Explaining' : 'Paused'}
            </span>
            <div className="flex p-0.5 gap-0.5 rounded-full bg-[#F1E8DA]">
              <button
                onClick={() => setTeacherMode('simple')}
                className={`h-9 px-3.5 rounded-full text-[13px] font-extrabold cursor-pointer ${
                  teacherMode === 'simple' ? 'bg-white text-[#1B1F3B]' : 'text-[#565B7A]'
                }`}
              >
                Simple
              </button>
              <button
                onClick={() => setTeacherMode('3d')}
                className={`h-9 px-3.5 rounded-full text-[13px] font-extrabold cursor-pointer ${
                  teacherMode === '3d' ? 'bg-white text-[#1B1F3B]' : 'text-[#565B7A]'
                }`}
              >
                3D
              </button>
            </div>
          </div>

          {teacherMode === '3d' ? (
            <div className="flex items-end gap-3.5 p-3 pb-0 rounded-[22px] bg-[#ECEBFF]">
              <Teacher character={profile?.teacherCharacter} pose="point" size={120} talking={playing} />
              <p className="mb-4 flex-1 flex flex-wrap gap-x-1.5 gap-y-0.5 text-[17px] leading-[1.4] font-extrabold">
                {words.map((w, j) => (
                  <span
                    key={j}
                    className="px-0.5 rounded transition-colors duration-150"
                    style={{
                      color: j < wordIdx ? '#1B1F3B' : j === wordIdx && playing ? '#4F46E5' : '#6E6453',
                      backgroundColor: j === wordIdx && playing ? '#FFE27A' : 'transparent',
                    }}
                  >
                    {w}
                  </span>
                ))}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <Teacher character={profile?.teacherCharacter} pose="head" size={52} talking={playing} />
                <span className="font-display text-xl font-extrabold">Your teacher</span>
              </div>
              <p className="flex flex-wrap gap-x-1.5 gap-y-0.5 text-[19px] leading-[1.42] font-extrabold">
                {words.map((w, j) => (
                  <span
                    key={j}
                    className="px-0.5 rounded transition-colors duration-150"
                    style={{
                      color: j < wordIdx ? '#1B1F3B' : j === wordIdx && playing ? '#4F46E5' : '#6E6453',
                      backgroundColor: j === wordIdx && playing ? '#FFE27A' : 'transparent',
                    }}
                  >
                    {w}
                  </span>
                ))}
              </p>
            </div>
          )}

          {/* Playback Controls */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                setWordIdx(0);
                setPlaying(true);
              }}
              aria-label="Replay this step"
              className="w-12 h-12 rounded-full border-2 border-[#E9DFCF] bg-white text-[#1B1F3B] shadow-[0_3px_0_#E9DFCF] flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
            <button
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? 'Pause' : 'Play'}
              className="w-14 h-14 rounded-full bg-[#1B1F3B] text-white shadow-[0_4px_0_rgba(27,31,59,0.35)] flex items-center justify-center cursor-pointer"
            >
              {playing ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
            </button>
            <button
              onClick={() => selectStep(Math.min(steps.length - 1, stepIdx + 1))}
              aria-label="Next step"
              className="w-12 h-12 rounded-full border-2 border-[#E9DFCF] bg-white text-[#1B1F3B] shadow-[0_3px_0_#E9DFCF] flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <button
              onClick={onOpenQuiz}
              className="ml-auto h-12 px-4 rounded-2xl bg-[#1A7F52] text-white shadow-[0_3px_0_rgba(27,31,59,0.3)] flex items-center text-sm font-extrabold cursor-pointer hover:opacity-95"
            >
              Quick check →
            </button>
          </div>

          {/* This Lesson Checklist */}
          <div className="flex flex-col gap-1 mt-1">
            <span className="text-xs font-extrabold tracking-[0.06em] text-[#565B7A] mb-1">
              THIS LESSON
            </span>
            {steps.map((st, idx) => {
              const done = idx < stepIdx;
              const current = idx === stepIdx;
              return (
                <button
                  key={idx}
                  onClick={() => selectStep(idx)}
                  className={`min-h-[42px] px-3 -mx-3 rounded-xl flex items-center gap-3 text-left text-[15px] cursor-pointer transition-colors ${
                    current
                      ? 'bg-[#ECEBFF] text-[#4F46E5] font-extrabold'
                      : 'bg-transparent text-[#1B1F3B] font-bold hover:bg-[#FFF8EF]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 flex-shrink-0 rounded-full flex items-center justify-center text-[11px] font-extrabold ${
                      done
                        ? 'bg-[#1A7F52] text-white'
                        : current
                        ? 'bg-[#4F46E5] text-white'
                        : 'border-2 border-[#D9CFBF] text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                  <span className="truncate">{st.title}</span>
                </button>
              );
            })}
          </div>

          {/* Compact Official NCERT Videos */}
          <ChapterVideosSection
            chapterId={chapter.id}
            chapterTitle={prettyTitle}
            compact
            onBeforePlay={() => setPlaying(false)}
          />

          {/* Stuck? Ask about this page */}
          <form onSubmit={handleSubmitDoubt} className="mt-auto pt-3 flex flex-col gap-2">
            <label htmlFor="page-doubt" className="text-sm font-extrabold">
              Stuck? Ask about this page
            </label>
            <div className="flex gap-2">
              <input
                id="page-doubt"
                type="text"
                value={doubtDraft}
                onChange={(e) => setDoubtDraft(e.target.value)}
                placeholder="Ask any question on this chapter..."
                className="flex-1 min-w-0 h-13 px-4 rounded-2xl border-2 border-[#E9DFCF] bg-white text-[15px] font-bold text-[#1B1F3B] focus:outline-none focus:border-[#4F46E5]"
              />
              <button
                type="submit"
                aria-label="Ask teacher"
                className="w-13 h-13 flex-shrink-0 rounded-2xl bg-[#4F46E5] text-white shadow-[0_4px_0_rgba(27,31,59,0.35)] flex items-center justify-center cursor-pointer"
              >
                <Mic className="w-5 h-5" />
              </button>
            </div>
            <span className="text-xs font-bold text-[#565B7A]">
              The lesson pauses while you ask, then picks up where it stopped.
            </span>
          </form>
        </aside>
      </div>
    </div>
  );
};
