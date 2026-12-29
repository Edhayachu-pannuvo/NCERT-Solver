import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Teacher } from '../components/Teacher';
import { ChapterData, StudentProfile } from '../types/ncert';
import { logProgress, saveAssessmentResult } from '../lib/firebase';
import { getAIHeaders } from '../lib/aiAuth';

interface QuizPageProps {
  studentId: string;
  chapter: ChapterData;
  profile: StudentProfile | null;
  onBackToLesson: () => void;
  onComplete: (xpEarned: number, scorePct: number) => void;
}

interface QuizQuestion {
  q: string;
  options: string[];
  correct: string;
  why?: string;
  hint?: string;
}

export const QuizPage: React.FC<QuizPageProps> = ({
  studentId,
  chapter,
  profile,
  onBackToLesson,
  onComplete,
}) => {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [qIdx, setQIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);

  useEffect(() => {
    const loadQuiz = async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/assessment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getAIHeaders() },
          body: JSON.stringify({
            query: chapter.tour_steps[0]?.title || chapter.subject,
            grade: String(chapter.grade || 10),
            subject: chapter.subject,
            filename: chapter.title,
          }),
        });
        const data = await res.json();
        if (Array.isArray(data.quiz) && data.quiz.length > 0) {
          setQuestions(data.quiz);
        } else {
          throw new Error('Empty quiz');
        }
      } catch {
        setQuestions([
          {
            q: `Which subject does "${chapter.title}" belong to in NCERT Class ${chapter.grade}?`,
            options: [chapter.subject, 'Astronomy', 'Philosophy', 'Geology'],
            correct: chapter.subject,
          },
        ]);
      } finally {
        setLoading(false);
      }
    };
    loadQuiz();
  }, [chapter]);

  if (loading || questions.length === 0) {
    return (
      <div className="min-h-screen bg-[#FFF8EF] flex flex-col items-center justify-center gap-4 p-6">
        <Teacher character={profile?.teacherCharacter} pose="idle" size={140} talking />
        <p className="font-display text-2xl">Preparing your quick check...</p>
      </div>
    );
  }

  const cur = questions[qIdx] || questions[0];
  const correctIdx = cur.options.findIndex((o) => o === cur.correct);
  const isRight = checked && picked === (correctIdx >= 0 ? correctIdx : 0);
  const isWrong = checked && !isRight;
  const moreLeft = qIdx < questions.length - 1;

  const handleCheck = () => {
    if (picked === null) return;
    setChecked(true);
    if (picked === (correctIdx >= 0 ? correctIdx : 0)) {
      setCorrectCount((c) => c + 1);
    }
  };

  const handleNext = () => {
    setQIdx((i) => i + 1);
    setPicked(null);
    setChecked(false);
  };

  const handleFinish = async () => {
    const scorePct = Math.round((correctCount / questions.length) * 100);
    const xpEarned = Math.max(10, correctCount * 10);
    await saveAssessmentResult(studentId, {
      topic: chapter.title,
      score: scorePct,
      total: questions.length,
      subject: chapter.subject,
    });
    await logProgress(studentId, 'assessment_done', {
      score: scorePct,
      subject: chapter.subject,
      chapter: chapter.title,
    });
    onComplete(xpEarned, scorePct);
  };

  const teacherSay = isRight
    ? 'You got it! That is exactly right.'
    : isWrong
    ? 'Close! Take another look at the options.'
    : 'Take your time. Pick the best answer from the chapter.';

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF8EF] text-[#1B1F3B]">
      {/* Header */}
      <header className="flex flex-wrap items-center gap-4 px-6 md:px-8 py-4 bg-white border-b-[1.5px] border-[#EFE4D3]">
        <button
          onClick={onBackToLesson}
          aria-label="Back to lesson"
          className="w-11 h-11 rounded-2xl bg-[#F3EDE3] text-[#1B1F3B] flex items-center justify-center cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col">
          <span className="font-display text-xl font-extrabold leading-tight">Quick check</span>
          <span className="text-[13px] font-bold text-[#565B7A]">
            {chapter.subject} · {chapter.title}
          </span>
        </div>

        <div className="flex-1 min-w-[180px] max-w-[520px] flex gap-2">
          {questions.map((_, i) => (
            <span
              key={i}
              className="flex-1 h-3 rounded-full transition-colors duration-300"
              style={{
                backgroundColor:
                  i < qIdx || (i === qIdx && isRight)
                    ? '#1A7F52'
                    : i === qIdx
                    ? '#4F46E5'
                    : '#ECE4D6',
              }}
            />
          ))}
        </div>

        <span className="text-[15px] font-extrabold text-[#565B7A]">
          {qIdx + 1} of {questions.length}
        </span>
      </header>

      {/* Body */}
      <div className="flex-1 w-full max-w-[1240px] mx-auto p-4 sm:p-6 md:p-10 flex flex-col lg:flex-row gap-5 md:gap-7 items-stretch">
        <section
          aria-label="Question"
          className="w-full lg:flex-[3] min-w-0 relative p-5 sm:p-7 md:p-8 rounded-[24px] sm:rounded-[30px] bg-white border-[1.5px] border-[#EFE4D3] shadow-[0_5px_0_#EFE4D3] flex flex-col gap-4 sm:gap-5 overflow-hidden"
        >
          <h1 className={`font-display text-xl sm:text-2xl md:text-[32px] leading-tight ${isRight ? 'sm:pr-28' : ''}`}>{cur.q}</h1>

          <div role="radiogroup" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {cur.options.map((opt, idx) => {
              const selected = picked === idx;
              const isAnswer = idx === (correctIdx >= 0 ? correctIdx : 0);
              let border = selected ? '#4F46E5' : '#E9DFCF';
              let bg = selected ? '#F5F4FF' : '#FFFFFF';
              if (checked && selected && isAnswer) {
                border = '#1A7F52';
                bg = '#DFF5EA';
              } else if (checked && selected && !isAnswer) {
                border = '#B54708';
                bg = '#FFEEDD';
              }

              return (
                <button
                  key={idx}
                  role="radio"
                  aria-checked={selected}
                  disabled={checked}
                  onClick={() => setPicked(idx)}
                  style={{ borderColor: border, backgroundColor: bg }}
                  className="min-h-[68px] px-4 py-3 rounded-[20px] border-[3px] text-left flex items-center gap-3.5 text-base font-extrabold cursor-pointer transition-colors"
                >
                  <span className="w-9 h-9 flex-shrink-0 rounded-xl bg-[#ECEBFF] text-[#4F46E5] flex items-center justify-center font-display text-lg font-extrabold">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="leading-snug">{opt}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-auto pt-3 flex flex-wrap items-center gap-3 min-h-[60px]">
            {!checked && (
              <button
                onClick={handleCheck}
                disabled={picked === null}
                className="tactile-btn-primary h-13 px-6 text-base cursor-pointer disabled:opacity-40"
              >
                Check answer
              </button>
            )}

            {isRight && (
              <div
                className="flex-1 flex flex-wrap items-center gap-3 p-3.5 rounded-[20px] bg-[#DFF5EA]"
                style={{ animation: 'ncUp 300ms ease-out both' }}
              >
                <span className="flex-1 text-base font-extrabold text-[#14583A]">
                  Yes! {cur.why || 'Great job.'}
                </span>
                {moreLeft ? (
                  <button
                    onClick={handleNext}
                    className="h-12 px-6 rounded-2xl bg-[#1A7F52] text-white font-extrabold cursor-pointer"
                  >
                    Next question →
                  </button>
                ) : (
                  <button
                    onClick={handleFinish}
                    className="h-12 px-6 rounded-2xl bg-[#1A7F52] text-white font-extrabold cursor-pointer"
                  >
                    Finish lesson →
                  </button>
                )}
              </div>
            )}

            {isWrong && (
              <div
                className="flex-1 flex flex-wrap items-center gap-3 p-3.5 rounded-[20px] bg-[#FFEEDD]"
                style={{ animation: 'ncUp 300ms ease-out both' }}
              >
                <span className="flex-1 text-base font-extrabold text-[#8A3A06]">
                  Not quite. {cur.hint || 'Try another option!'}
                </span>
                <button
                  onClick={() => {
                    setChecked(false);
                    setPicked(null);
                  }}
                  className="h-12 px-6 rounded-2xl bg-[#B54708] text-white font-extrabold cursor-pointer"
                >
                  Try again
                </button>
              </div>
            )}
          </div>

          {isRight && (
            <span
              className="pointer-events-none absolute right-5 bottom-24 sm:right-7 sm:bottom-auto sm:top-5 px-3.5 py-1 rounded-full bg-[#FFE27A] text-[#1B1F3B] font-display text-lg font-extrabold shadow-sm"
              style={{ animation: 'ncXp 1.5s ease-out both' }}
            >
              +10 XP
            </span>
          )}
        </section>

        {/* Teacher Reaction */}
        <aside className="w-full lg:flex-[2] min-w-0 lg:max-w-[380px] p-5 sm:p-6 rounded-[24px] sm:rounded-[30px] bg-[#ECEBFF] flex flex-col items-center justify-end gap-3">
          <div className="relative self-stretch p-4 rounded-[18px] bg-white shadow-[0_4px_0_rgba(27,31,59,0.1)] text-base font-extrabold leading-snug">
            {teacherSay}
            <span className="absolute left-1/2 -bottom-2 w-4 h-4 -ml-2 bg-white rotate-45" />
          </div>
          <Teacher
            character={profile?.teacherCharacter}
            pose={isRight ? 'cheer' : isWrong ? 'idle' : 'point'}
            size={210}
          />
        </aside>
      </div>
    </div>
  );
};
