import React, { useState } from 'react';
import { Play, BookOpen } from 'lucide-react';
import { Teacher } from '../components/Teacher';
import { ChapterVideosSection } from '../components/VideoSection';
import {
  ChapterData,
  StudentProfile,
  getPrettyChapterTitle,
  getSubjectPalette,
} from '../types/ncert';

interface ChapterTrailPageProps {
  chapter: ChapterData;
  profile: StudentProfile | null;
  onStartTour: (stepIndex: number) => void;
  onBackToLibrary: () => void;
}

export const ChapterTrailPage: React.FC<ChapterTrailPageProps> = ({
  chapter,
  profile,
  onStartTour,
  onBackToLibrary,
}) => {
  const stops = chapter.tour_steps.map((s, idx) => ({
    ...s,
    idx,
    left: ['16%', '33%', '52%', '70%', '86%'][idx] || '50%',
    top: ['76%', '55%', '65%', '43%', '22%'][idx] || '50%',
  }));

  const [selectedIdx, setSelectedIdx] = useState(0);
  const sel = stops[selectedIdx] || stops[0];
  const palette = getSubjectPalette(chapter.subject);
  const prettyTitle = getPrettyChapterTitle(chapter.title, chapter.subject);

  return (
    <div className="p-4 sm:p-6 md:px-10 md:py-7 max-w-[1180px] w-full flex flex-col gap-4 sm:gap-5">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-bold text-[#565B7A]">
        <button onClick={onBackToLibrary} className="hover:underline cursor-pointer">
          Library
        </button>
        <span>/</span>
        <button onClick={onBackToLibrary} style={{ color: palette.deep }} className="hover:underline cursor-pointer">
          {chapter.subject}
        </button>
        <span>/</span>
        <span className="text-[#1B1F3B] font-extrabold truncate">{prettyTitle}</span>
      </nav>

      {/* Header */}
      <header className="flex flex-wrap items-end gap-3 sm:gap-4">
        <div className="flex-1 min-w-[220px] flex flex-col gap-1">
          <span className="text-xs sm:text-[13px] font-extrabold tracking-[0.06em]" style={{ color: palette.deep }}>
            CLASS {chapter.grade} · {chapter.subject.toUpperCase()}
          </span>
          <h1 className="font-display text-2xl sm:text-3xl md:text-4xl leading-tight">{prettyTitle}</h1>
        </div>
        <span className="h-9 sm:h-10 px-3 sm:px-3.5 rounded-full bg-white border-2 border-[#E9DFCF] flex items-center gap-2 text-xs sm:text-sm font-extrabold">
          {chapter.pages.length} textbook pages
        </span>
        <span className="h-9 sm:h-10 px-3 sm:px-3.5 rounded-full bg-[#ECEBFF] text-[#4F46E5] flex items-center text-xs sm:text-sm font-extrabold">
          Stop {selectedIdx + 1} of {stops.length}
        </span>
      </header>

      <div className="flex flex-col lg:flex-row gap-5 items-stretch lg:items-start">
        {/* Winding Trail Map */}
        <section
          aria-label="Chapter trail"
          className="w-full lg:flex-[3] min-w-0 relative aspect-[640/420] sm:aspect-[640/400] rounded-[24px] sm:rounded-[30px] bg-[#D9F3EA] overflow-hidden shadow-[0_5px_0_#BFE6D6]"
        >
          <svg width="100%" height="100%" viewBox="0 0 640 420" aria-hidden="true" className="absolute inset-0">
            <ellipse cx="560" cy="380" rx="150" ry="70" fill="#C3EBDB" />
            <ellipse cx="70" cy="90" rx="120" ry="70" fill="#C3EBDB" />
            <ellipse cx="300" cy="370" rx="70" ry="22" fill="#9FD8F0" />
            <path
              d="M40 370 C80 370 96 336 120 320 C170 288 180 232 240 220 C312 206 330 300 400 290 C468 280 470 192 510 170 C548 148 560 98 590 70"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="20"
              strokeLinecap="round"
            />
            <path
              d="M40 370 C80 370 96 336 120 320 C170 288 180 232 240 220 C312 206 330 300 400 290 C468 280 470 192 510 170 C548 148 560 98 590 70"
              fill="none"
              stroke="#A7DCC8"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray="2 12"
            />
          </svg>

          <div
            className="hidden sm:flex flex-col items-center absolute left-[68%] top-[52%]"
            style={{ animation: 'ncBob 3s ease-in-out infinite' }}
          >
            <span className="px-3 py-1 rounded-xl bg-white text-sm font-extrabold shadow-sm">
              Let's go!
            </span>
            <Teacher character={profile?.teacherCharacter} pose="wave" size={100} />
          </div>

          {stops.map((s) => {
            const active = s.idx === selectedIdx;
            return (
              <div
                key={s.idx}
                style={{ left: s.left, top: s.top }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1"
              >
                <button
                  onClick={() => setSelectedIdx(s.idx)}
                  aria-pressed={active}
                  className={`rounded-full border-[3px] sm:border-4 flex items-center justify-center font-display text-base sm:text-xl font-extrabold cursor-pointer transition-transform ${
                    active
                      ? 'w-11 h-11 sm:w-16 sm:h-16 border-white bg-[#4F46E5] text-white scale-110'
                      : 'w-9 h-9 sm:w-13 sm:h-13 border-white bg-[#0B6B5C] text-white'
                  }`}
                  style={{
                    boxShadow: active
                      ? '0 0 0 6px rgba(79,70,229,0.22), 0 4px 0 rgba(27,31,59,0.3)'
                      : '0 3px 0 rgba(27,31,59,0.25)',
                  }}
                >
                  {s.idx + 1}
                </button>
                <span className="px-2 py-0.5 rounded-full bg-white text-[10px] sm:text-xs font-extrabold text-[#1B1F3B] whitespace-nowrap shadow-sm">
                  P.{s.page_number}
                </span>
              </div>
            );
          })}
        </section>

        {/* Selected Stop Details */}
        <aside className="w-full lg:flex-[2] min-w-0 flex flex-col gap-3.5">
          <div className="tactile-card p-5 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <span
                style={{ backgroundColor: palette.tint, color: palette.deep }}
                className="px-2.5 py-1 rounded-full text-xs font-extrabold"
              >
                Stop {selectedIdx + 1}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#ECEBFF] text-[#4F46E5] text-xs font-extrabold">
                Page {sel?.page_number || 1}
              </span>
            </div>

            <h2 className="font-display text-2xl leading-tight">{sel?.title}</h2>
            <p className="text-sm font-bold text-[#565B7A] leading-relaxed">{sel?.say}</p>

            {sel?.learn && sel.learn.length > 0 && (
              <div className="flex flex-col gap-2 pt-1">
                <span className="text-xs font-extrabold tracking-wide uppercase text-[#565B7A]">
                  What you'll learn
                </span>
                <ul className="flex flex-col gap-1.5 list-none p-0 m-0">
                  {sel.learn.map((item, li) => (
                    <li key={li} className="flex items-start gap-2.5 text-sm font-bold leading-snug">
                      <span className="w-2 h-2 mt-1.5 flex-shrink-0 rounded-full bg-[#FFB547]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 mt-2">
              <button
                onClick={() => onStartTour(selectedIdx)}
                className="tactile-btn-primary flex-1 h-13 px-5 flex items-center justify-center gap-2 text-base cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start guided tour</span>
              </button>
              <button
                onClick={() => onStartTour(selectedIdx)}
                className="tactile-btn-secondary h-13 px-5 flex items-center justify-center gap-2 text-[15px] cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>Just read</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Auto-linked Official NCERT Videos */}
      <ChapterVideosSection chapterId={chapter.id} chapterTitle={prettyTitle} />
    </div>
  );
};
