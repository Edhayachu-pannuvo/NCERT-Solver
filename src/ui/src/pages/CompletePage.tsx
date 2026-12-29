import React from 'react';
import { Teacher } from '../components/Teacher';
import { ChapterData, StudentProfile, getPrettyChapterTitle } from '../types/ncert';

interface CompletePageProps {
  chapter: ChapterData;
  profile: StudentProfile | null;
  xpEarned: number;
  scorePct: number;
  onBackToHome: () => void;
  onBackToLibrary: () => void;
}

export const CompletePage: React.FC<CompletePageProps> = ({
  chapter,
  profile,
  xpEarned,
  scorePct,
  onBackToHome,
  onBackToLibrary,
}) => {
  const prettyTitle = getPrettyChapterTitle(chapter.title, chapter.subject);

  return (
    <div className="min-h-screen bg-[#FFF8EF] text-[#1B1F3B] flex items-center justify-center p-6">
      <div className="w-full max-w-2xl tactile-card p-8 md:p-12 flex flex-col items-center text-center gap-6">
        <div className="w-full rounded-[24px] bg-[#ECEBFF] py-6 flex flex-col items-center gap-2">
          <Teacher character={profile?.teacherCharacter} pose="cheer" size={180} />
        </div>

        <span className="px-4 py-1.5 rounded-full bg-[#FFE27A] text-[#1B1F3B] font-display text-lg font-extrabold">
          +{xpEarned} XP EARNED
        </span>

        <h1 className="font-display text-4xl md:text-5xl leading-tight">Lesson done!</h1>
        <p className="text-base font-bold text-[#565B7A] max-w-md">
          You finished <span className="text-[#1B1F3B]">{prettyTitle}</span> with a{' '}
          <span className="text-[#1A7F52]">{scorePct}%</span> score on your quick check.
        </p>

        <div className="flex flex-wrap gap-3 justify-center w-full mt-2">
          <button
            onClick={onBackToHome}
            className="tactile-btn-primary h-14 px-8 text-base cursor-pointer"
          >
            Back to Home
          </button>
          <button
            onClick={onBackToLibrary}
            className="tactile-btn-secondary h-14 px-8 text-base cursor-pointer"
          >
            Explore Library
          </button>
        </div>
      </div>
    </div>
  );
};
