import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  getRecentActivity,
  getStudentOverview,
  logProgress,
  subscribeToAuthChanges,
  updateUserProfile,
} from './lib/firebase';
import { handleOpenRouterOAuthCallback } from './lib/aiAuth';
import {
  ChapterData,
  ChapterItem,
  StudentProfile,
  SubjectGroup,
} from './types/ncert';
import { NavShell, NavTab } from './components/NavShell';
import { Teacher } from './components/Teacher';
import { WelcomeSetupPage } from './pages/WelcomeSetupPage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { ChapterTrailPage } from './pages/ChapterTrailPage';
import { LessonTourPage } from './pages/LessonTourPage';
import { AskPage } from './pages/AskPage';
import { QuizPage } from './pages/QuizPage';
import { CompletePage } from './pages/CompletePage';
import { ProfilePage } from './pages/ProfilePage';

type ScreenView =
  | 'home'
  | 'library'
  | 'chapter_trail'
  | 'lesson_tour'
  | 'ask'
  | 'quiz'
  | 'complete'
  | 'profile';

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [libraryData, setLibraryData] = useState<SubjectGroup[]>([]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);

  const [screen, setScreen] = useState<ScreenView>('home');
  const [librarySubject, setLibrarySubject] = useState<string | undefined>(undefined);
  const [askPrefill, setAskPrefill] = useState<{ query?: string; subject?: string }>({});

  const [activeChapter, setActiveChapter] = useState<ChapterData | null>(null);
  const [chapterLoading, setChapterLoading] = useState(false);
  const [tourStartStep, setTourStartStep] = useState(0);
  const [quizResult, setQuizResult] = useState<{ xp: number; score: number }>({ xp: 20, score: 100 });
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const refreshStudentState = async (uid: string) => {
    try {
      const [overview, activity] = await Promise.all([
        getStudentOverview(uid),
        getRecentActivity(uid, 8),
      ]);
      setProfile(overview);
      setRecentActivity(activity);
    } catch (e) {
      console.error('Failed to refresh student state:', e);
    }
  };

  useEffect(() => {
    handleOpenRouterOAuthCallback().then((result) => {
      if (result.status === 'connected') {
        setNotice({ kind: 'success', text: 'OpenRouter connected! Free AI tutoring models are now active.' });
      } else if (result.status === 'error') {
        setNotice({ kind: 'error', text: result.message });
      }
    });
    const fetchLibrary = async () => {
      try {
        const res = await fetch('/api/library');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setLibraryData(data.subjects || []);
      } catch (e) {
        console.error('Failed to fetch library:', e);
        setNotice({ kind: 'error', text: 'Could not reach the NCERT library server. Please verify the backend is running.' });
      }
    };
    fetchLibrary();
  }, []);

  useEffect(() => {
    const unsub = subscribeToAuthChanges(async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await refreshStudentState(currentUser.uid);
      } else {
        setProfile(null);
        setRecentActivity([]);
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  const openChapter = async (item: ChapterItem, goDirectToTour = false) => {
    if (!user) return;
    setChapterLoading(true);
    try {
      const res = await fetch(`/api/chapter/${encodeURIComponent(item.id)}`);
      if (!res.ok) throw new Error(`Failed to load chapter (HTTP ${res.status})`);
      const data: ChapterData = await res.json();
      setActiveChapter(data);
      setTourStartStep(0);
      setScreen(goDirectToTour ? 'lesson_tour' : 'chapter_trail');
      await logProgress(user.uid, 'lesson_start', {
        title: data.title,
        subject: data.subject,
      });
    } catch (e: any) {
      console.error('Failed to open chapter:', e);
      setNotice({ kind: 'error', text: e?.message || 'Could not open this chapter right now.' });
    } finally {
      setChapterLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#FFF8EF] flex flex-col items-center justify-center gap-4">
        <Teacher pose="wave" size={130} />
        <p className="font-display text-2xl text-[#1B1F3B]">Loading your desk...</p>
      </div>
    );
  }

  if (!user) {
    return <WelcomeSetupPage mode="auth" />;
  }

  if (!profile?.profileCompleted && !profile?.displayName) {
    return (
      <WelcomeSetupPage
        mode="setup"
        userId={user.uid}
        initialName={user.displayName || ''}
        onSetupComplete={(newProfile) => setProfile(newProfile)}
      />
    );
  }

  if (chapterLoading) {
    return (
      <div className="min-h-screen bg-[#FFF8EF] flex flex-col items-center justify-center gap-4">
        <Teacher character={profile?.teacherCharacter} pose="point" size={130} talking />
        <p className="font-display text-2xl text-[#1B1F3B]">Opening textbook chapter...</p>
      </div>
    );
  }

  const goHome = () => {
    setScreen('home');
    if (user) refreshStudentState(user.uid);
  };

  // Full-screen views (no sidebar) matching Laptop.dc.html, LaptopQuiz.dc.html, LaptopComplete.dc.html
  if (screen === 'lesson_tour' && activeChapter) {
    return (
      <LessonTourPage
        chapter={activeChapter}
        initialStep={tourStartStep}
        profile={profile}
        onBackToHome={goHome}
        onBackToLibrary={() => setScreen('library')}
        onOpenQuiz={() => setScreen('quiz')}
        onAskAboutPage={(q) => {
          setAskPrefill({ query: q, subject: activeChapter.subject });
          setScreen('ask');
        }}
      />
    );
  }

  if (screen === 'quiz' && activeChapter) {
    return (
      <QuizPage
        studentId={user.uid}
        chapter={activeChapter}
        profile={profile}
        onBackToLesson={() => setScreen('lesson_tour')}
        onComplete={async (xp, score) => {
          setQuizResult({ xp, score });
          const nextXp = (profile?.xp || 300) + xp;
          setProfile((prev) => ({
            ...prev,
            xp: nextXp,
            quizzesCompleted: (prev?.quizzesCompleted || 0) + 1,
          }));
          try {
            await updateUserProfile(user.uid, { xp: nextXp });
          } catch {
            // keep local state if offline
          }
          setScreen('complete');
        }}
      />
    );
  }

  if (screen === 'complete' && activeChapter) {
    return (
      <CompletePage
        chapter={activeChapter}
        profile={profile}
        xpEarned={quizResult.xp}
        scorePct={quizResult.score}
        onBackToHome={goHome}
        onBackToLibrary={() => setScreen('library')}
      />
    );
  }

  const navTab: NavTab =
    screen === 'library' || screen === 'chapter_trail'
      ? 'library'
      : screen === 'ask'
      ? 'ask'
      : screen === 'profile'
      ? 'profile'
      : 'home';

  const handleNavigate = (tab: NavTab) => {
    if (tab === 'home') goHome();
    if (tab === 'library') {
      setLibrarySubject(undefined);
      setScreen('library');
    }
    if (tab === 'ask') {
      setAskPrefill({});
      setScreen('ask');
    }
    if (tab === 'profile') setScreen('profile');
  };

  const totalXp =
    (profile?.xp || 300) +
    (profile?.lessonsMastered || 0) * 20 +
    (profile?.doubtsAsked || 0) * 5 +
    (profile?.quizzesCompleted || 0) * 15;

  return (
    <NavShell
      activeTab={navTab}
      onNavigate={handleNavigate}
      xp={totalXp}
      streakDays={profile?.streakDays || 4}
      teacherCharacter={profile?.teacherCharacter}
    >
      {notice && (
        <div className="px-4 sm:px-6 md:px-10 pt-4">
          <div
            role="status"
            className={`px-4 py-3 rounded-2xl border-2 text-sm font-extrabold flex items-center justify-between gap-3 ${
              notice.kind === 'success'
                ? 'bg-[#DFF5EA] border-[#1A7F52]/30 text-[#14583A]'
                : 'bg-[#FFEEDD] border-[#B54708]/30 text-[#8A3A06]'
            }`}
          >
            <span>{notice.text}</span>
            <button
              onClick={() => setNotice(null)}
              className="text-xs underline cursor-pointer flex-shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
      {screen === 'home' && (
        <HomePage
          profile={profile}
          libraryData={libraryData}
          recentActivity={recentActivity}
          onResumeChapter={(chap) => openChapter(chap, true)}
          onOpenLibrary={(subj) => {
            setLibrarySubject(subj);
            setScreen('library');
          }}
          onOpenAsk={(q) => {
            setAskPrefill({ query: q });
            setScreen('ask');
          }}
        />
      )}

      {screen === 'library' && (
        <LibraryPage
          libraryData={libraryData}
          initialSubject={librarySubject}
          profile={profile}
          onSelectChapter={(chap) => openChapter(chap, false)}
        />
      )}

      {screen === 'chapter_trail' && activeChapter && (
        <ChapterTrailPage
          chapter={activeChapter}
          profile={profile}
          onStartTour={(step) => {
            setTourStartStep(step);
            setScreen('lesson_tour');
          }}
          onBackToLibrary={() => setScreen('library')}
        />
      )}

      {screen === 'ask' && (
        <AskPage
          studentId={user.uid}
          profile={profile}
          libraryData={libraryData}
          initialQuery={askPrefill.query}
          initialSubject={askPrefill.subject}
        />
      )}

      {screen === 'profile' && (
        <ProfilePage
          userId={user.uid}
          profile={profile}
          onUpdateProfile={(next) => setProfile(next)}
        />
      )}
    </NavShell>
  );
};

export default App;
