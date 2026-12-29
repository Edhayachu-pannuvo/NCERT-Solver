import React, { useEffect, useState } from 'react';
import { Mic, Play } from 'lucide-react';
import { Teacher } from '../components/Teacher';
import { getAIHeaders, getAIConnectionStatus } from '../lib/aiAuth';
import {
  ChapterItem,
  StudentProfile,
  SubjectGroup,
  getPrettyChapterTitle,
  getSubjectPalette,
} from '../types/ncert';

interface HomePageProps {
  profile: StudentProfile | null;
  libraryData: SubjectGroup[];
  recentActivity: any[];
  onResumeChapter: (chapter: ChapterItem) => void;
  onOpenLibrary: (subject?: string) => void;
  onOpenAsk: (prefillQuery?: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  profile,
  libraryData,
  recentActivity,
  onResumeChapter,
  onOpenLibrary,
  onOpenAsk,
}) => {
  const [mission, setMission] = useState<any>(null);
  const aiStatus = getAIConnectionStatus();

  useEffect(() => {
    if (libraryData.length === 0) return;
    const fetchMission = async () => {
      try {
        const dynamicMastery: Record<string, number> = {};
        libraryData.forEach((s, i) => {
          dynamicMastery[s.subject] = 62 + ((i * 7) % 25);
        });
        const res = await fetch('/api/mission', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getAIHeaders() },
          body: JSON.stringify({
            displayName: profile?.displayName || 'Student',
            readiness: 72,
            subjects_mastery: dynamicMastery,
            recent_activity: recentActivity.slice(0, 3),
            persona: profile?.studyPersona || 'architect',
          }),
        });
        if (res.ok) {
          setMission(await res.json());
        }
      } catch {
        // ignore if offline
      }
    };
    fetchMission();
  }, [profile?.displayName, libraryData.length]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const name = profile?.displayName || 'Scholar';
  const streak = profile?.streakDays || 4;

  // Pick default resume chapter (Science Ch 1 if available)
  const scienceGroup = libraryData.find((s) => s.subject === 'Science') || libraryData[0];
  const defaultChapter: ChapterItem | null =
    scienceGroup?.chapters.find((c) => c.filename?.includes('jesc101')) ||
    scienceGroup?.chapters[0] ||
    null;

  const doubtsList = recentActivity
    .filter((a) => a.type === 'doubt_asked' && a.query)
    .slice(0, 3);

  const fallbackDoubts = [
    { query: 'Why does the arrow point only one way?', subject: 'Science · Ch 1', color: '#0B6B5C' },
    { query: 'What is Ohm’s law and resistance?', subject: 'Science · Ch 11', color: '#0B6B5C' },
    { query: 'What is a resource?', subject: 'Geography · Ch 1', color: '#B54708' },
  ];

  // Top 4 subject cards
  const displaySubjects = libraryData.slice(0, 4);

  return (
    <div className="p-4 sm:p-6 md:px-10 md:py-8 max-w-[1100px] w-full flex flex-col gap-5 md:gap-6">
      {/* Header */}
      <header className="flex flex-wrap items-center gap-3 md:gap-5">
        <div className="flex flex-col flex-1 min-w-[200px]">
          <h1 className="font-display text-[26px] sm:text-[32px] md:text-[34px] leading-tight">
            {greeting}, {name}
          </h1>
          <span className="text-[14px] sm:text-[15px] font-bold text-[#565B7A]">
            Class {profile?.grade || 10} · {profile?.academicBoard || 'CBSE'} · English medium
          </span>
        </div>

        <span className="hidden md:flex h-11 px-4 rounded-full border-2 border-[#FFD68A] bg-[#FFF1D1] text-[#8A4B00] items-center gap-2 text-sm font-extrabold">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="#FFB547" stroke="#B54708" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3-1-3 0-6 1-9.5z" />
          </svg>
          {streak}-day streak
        </span>

        <span
          className={`h-9 sm:h-11 px-3 sm:px-4 rounded-full flex items-center gap-2 text-xs sm:text-sm font-extrabold ${
            aiStatus.connected ? 'bg-[#DFF5EA] text-[#1A7F52]' : 'bg-[#FFF1D1] text-[#8A4B00]'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${aiStatus.connected ? 'bg-[#1A7F52]' : 'bg-[#FFB547]'}`}
          />
          {aiStatus.connected ? 'OpenRouter Connected' : 'Local Guide Mode'}
        </span>
      </header>

      {/* Hero Row: Continue Lesson + Recent Doubts */}
      <div className="flex flex-col lg:flex-row gap-5">
        <div className="relative w-full lg:flex-[2] min-w-0 min-h-[210px] sm:min-h-[235px] rounded-[24px] sm:rounded-[28px] bg-[#4F46E5] text-white p-5 sm:p-7 shadow-[0_5px_0_rgba(27,31,59,0.3)] flex flex-col gap-2.5 overflow-hidden">
          <svg width="320" height="320" viewBox="0 0 320 320" aria-hidden="true" className="absolute -right-16 -top-20 pointer-events-none">
            <circle cx="160" cy="160" r="160" fill="#FFFFFF" opacity="0.08" />
          </svg>
          <div className="hidden sm:flex absolute right-6 -bottom-2 pointer-events-none">
            <Teacher character={profile?.teacherCharacter} pose="wave" size={168} />
          </div>

          <span className="text-[12px] sm:text-[13px] font-extrabold tracking-[0.06em] text-[#E9E7FF]">
            CONTINUE · {(scienceGroup?.subject || 'SCIENCE').toUpperCase()}
          </span>
          <h2 className="font-display text-[22px] sm:text-[28px] md:text-[30px] leading-[1.15] sm:pr-[180px]">
            {defaultChapter
              ? getPrettyChapterTitle(defaultChapter.filename, scienceGroup?.subject || 'Science')
              : 'Chemical Reactions and Equations'}
          </h2>
          <span className="text-[14px] sm:text-[15px] font-bold text-[#E9E7FF]">
            {mission?.mission_title || 'Guided Tour · Step 1 of 4'}
          </span>
          <div className="h-2 w-48 sm:w-60 max-w-full rounded-full bg-white/25 overflow-hidden">
            <div className="w-1/2 h-2 rounded-full bg-[#FFE27A]" />
          </div>

          <button
            onClick={() => defaultChapter && onResumeChapter({ ...defaultChapter, subject: scienceGroup?.subject })}
            disabled={!defaultChapter}
            className="self-start mt-2 h-[46px] sm:h-[50px] px-5 rounded-[16px] bg-white text-[#1B1F3B] shadow-[0_3px_0_rgba(27,31,59,0.3)] flex items-center gap-2 text-sm sm:text-base font-extrabold cursor-pointer hover:bg-[#FFFDF8] disabled:opacity-60"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Resume lesson</span>
          </button>
        </div>

        <div className="w-full lg:flex-[1] min-w-0 tactile-card p-5 flex flex-col gap-3">
          <h2 className="font-display text-xl">Recent doubts</h2>
          {(doubtsList.length > 0 ? doubtsList : fallbackDoubts).map((d: any, idx: number) => {
            const pal = getSubjectPalette(d.subject || 'Science');
            return (
              <button
                key={idx}
                onClick={() => onOpenAsk(d.query)}
                className="p-2.5 px-3 rounded-[14px] bg-[#FFF8EF] text-left flex flex-col gap-0.5 hover:bg-[#F7EBDC] transition-colors cursor-pointer"
              >
                <span className="text-sm font-extrabold leading-snug text-[#1B1F3B] line-clamp-1">
                  {d.query}
                </span>
                <span className="text-xs font-bold" style={{ color: d.color || pal.deep }}>
                  {d.subject || 'Science'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Ask Bar */}
      <button
        onClick={() => onOpenAsk()}
        className="h-[60px] pl-5 pr-2.5 rounded-[20px] border-2 border-[#E9DFCF] bg-white shadow-[0_3px_0_#E9DFCF] text-[#565B7A] flex items-center gap-3 text-base font-bold text-left hover:border-[#4F46E5] transition-colors cursor-pointer"
      >
        <span className="flex-1">Ask a doubt from any of your books</span>
        <span className="w-11 h-11 rounded-[14px] bg-[#4F46E5] text-white flex items-center justify-center">
          <Mic className="w-5 h-5" />
        </span>
      </button>

      {/* Your Subjects */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[22px]">Your subjects</h2>
          <button
            onClick={() => onOpenLibrary()}
            className="text-sm font-extrabold text-[#4F46E5] hover:underline cursor-pointer"
          >
            View all {libraryData.length} subjects →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {displaySubjects.map((s) => {
            const pal = getSubjectPalette(s.subject);
            return (
              <button
                key={s.subject}
                onClick={() => onOpenLibrary(s.subject)}
                style={{ backgroundColor: pal.tint, color: pal.deep }}
                className="h-[120px] p-4 rounded-[22px] flex flex-col justify-between text-left transition-transform hover:-translate-y-0.5 cursor-pointer"
              >
                <span className="w-10 h-10 rounded-xl bg-white flex items-center justify-center font-display text-lg font-extrabold">
                  {s.subject.charAt(0)}
                </span>
                <div className="flex flex-col">
                  <span className="text-[17px] font-extrabold">{s.subject}</span>
                  <span className="text-[13px] font-bold opacity-85">
                    {s.chapters.length} chapters
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
