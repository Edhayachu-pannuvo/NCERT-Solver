import React, { useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Teacher } from '../components/Teacher';
import { TeacherCharacter } from '../types/ncert';
import { signInWithGoogle, signInWithEmail, registerWithEmail, updateUserProfile, isFirebaseConfigured } from '../lib/firebase';

interface WelcomeSetupPageProps {
  mode: 'auth' | 'setup';
  userId?: string;
  initialName?: string;
  onSetupComplete?: (profile: any) => void;
}

export const WelcomeSetupPage: React.FC<WelcomeSetupPageProps> = ({
  mode,
  userId,
  initialName = '',
  onSetupComplete,
}) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Setup state
  const [displayName, setDisplayName] = useState(initialName);
  const [grade, setGrade] = useState<number>(10);
  const [board, setBoard] = useState('CBSE');
  const [teacherCharacter, setTeacherCharacter] = useState<TeacherCharacter>('boy');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isLogin) {
        await signInWithEmail(email, password);
      } else {
        await registerWithEmail(email, password);
      }
    } catch (err: any) {
      setError((err.message || 'Sign in failed').replace('Firebase:', '').trim());
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      setError((err.message || 'Sign in failed').replace('Firebase:', '').trim());
    } finally {
      setLoading(false);
    }
  };

  const handleFinishSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !onSetupComplete) return;
    setLoading(true);
    try {
      const profile = {
        displayName: displayName.trim() || 'Asha',
        grade,
        academicBoard: board,
        teacherCharacter,
        dailyGoalMinutes: 30,
        xp: 40,
        streakDays: 1,
        profileCompleted: true,
      };
      await updateUserProfile(userId, profile);
      onSetupComplete(profile);
    } finally {
      setLoading(false);
    }
  };

  if (mode === 'setup') {
    return (
      <div className="min-h-screen bg-[#FFF8EF] text-[#1B1F3B] flex items-center justify-center p-6">
        <div className="w-full max-w-4xl tactile-card p-8 md:p-12 grid md:grid-cols-5 gap-8 items-center">
          <div className="md:col-span-2 bg-[#ECEBFF] rounded-[24px] p-6 flex flex-col items-center text-center gap-4">
            <div className="bg-white px-4 py-2.5 rounded-2xl shadow-sm text-sm font-extrabold">
              Pick your class and teacher!
            </div>
            <Teacher character={teacherCharacter} pose="wave" size={160} />
            <div className="flex gap-2 bg-[#E0DEFF] p-1 rounded-full">
              <button
                type="button"
                onClick={() => setTeacherCharacter('boy')}
                className={`px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                  teacherCharacter === 'boy' ? 'bg-white text-[#1B1F3B]' : 'text-[#565B7A]'
                }`}
              >
                Sir (Boy)
              </button>
              <button
                type="button"
                onClick={() => setTeacherCharacter('girl')}
                className={`px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                  teacherCharacter === 'girl' ? 'bg-white text-[#1B1F3B]' : 'text-[#565B7A]'
                }`}
              >
                Ma'am (Girl)
              </button>
            </div>
          </div>

          <form onSubmit={handleFinishSetup} className="md:col-span-3 flex flex-col gap-5">
            <div>
              <span className="text-xs font-extrabold tracking-widest uppercase text-[#4F46E5]">
                CLASS &amp; PROFILE SETUP
              </span>
              <h1 className="font-display text-3xl md:text-4xl mt-1">Let's set up your desk</h1>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-extrabold">Your first name</span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Asha or Aarav"
                required
                className="h-12 px-4 rounded-2xl border-2 border-[#E9DFCF] bg-[#FFFDF8] font-bold text-[#1B1F3B] focus:outline-none focus:border-[#4F46E5]"
              />
            </label>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-extrabold">Which class are you in?</span>
              <div className="grid grid-cols-4 gap-2">
                {[5, 6, 7, 8, 9, 10, 11, 12].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setGrade(c)}
                    className={`h-11 rounded-2xl border-2 font-extrabold text-sm cursor-pointer transition-all ${
                      grade === c
                        ? 'border-[#4F46E5] bg-[#ECEBFF] text-[#4F46E5]'
                        : 'border-[#E9DFCF] bg-white text-[#1B1F3B]'
                    }`}
                  >
                    Class {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-extrabold">Board</span>
              <div className="flex flex-wrap gap-2">
                {['CBSE', 'ICSE', 'State Board'].map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBoard(b)}
                    className={`px-4 h-10 rounded-full border-2 font-extrabold text-sm cursor-pointer ${
                      board === b
                        ? 'border-[#1B1F3B] bg-[#1B1F3B] text-white'
                        : 'border-[#E9DFCF] bg-white text-[#1B1F3B]'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="tactile-btn-primary h-14 px-6 flex items-center justify-center gap-2 text-base mt-2 cursor-pointer disabled:opacity-50"
            >
              <span>{loading ? 'Setting up...' : 'Enter Workspace'}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF8EF] text-[#1B1F3B] flex items-center justify-center p-6">
      <div className="w-full max-w-4xl tactile-card p-8 md:p-12 grid md:grid-cols-2 gap-10 items-center">
        <div className="bg-[#ECEBFF] rounded-[24px] p-8 flex flex-col items-center text-center gap-4">
          <span className="px-3 py-1 rounded-full bg-white text-[#4F46E5] text-xs font-extrabold tracking-wide flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> NCERT AI TOUR GUIDE
          </span>
          <Teacher character="boy" pose="wave" size={170} />
          <h2 className="font-display text-2xl leading-tight">
            Your textbook, explained line by line.
          </h2>
          <p className="text-sm font-bold text-[#565B7A]">
            Guided NCERT lessons, instant page citations, and quick checks — all in one warm workspace.
          </p>
        </div>

        <div className="flex flex-col gap-5">
          <div>
            <h1 className="font-display text-4xl">NCERT Solver</h1>
            <p className="text-sm font-bold text-[#565B7A] mt-1">
              {isLogin ? 'Sign in to continue your study tour.' : 'Create your student account to start.'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="tactile-btn-secondary h-13 px-5 flex items-center justify-center gap-3 text-base cursor-pointer disabled:opacity-50"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            <span>{isFirebaseConfigured ? 'Continue with Google' : 'Continue in Demo Mode (Local)'}</span>
          </button>
          {!isFirebaseConfigured && (
            <p className="text-[11px] font-bold text-[#565B7A] -mt-2 text-center">
              Local Student Mode active. Add Firebase keys in <code className="bg-[#EFE4D3] px-1 rounded">src/ui/.env</code> for Google Sign-In.
            </p>
          )}

          <div className="flex items-center gap-3 text-xs font-extrabold text-[#565B7A]">
            <span className="h-[1.5px] bg-[#EFE4D3] flex-1" />
            <span>OR EMAIL</span>
            <span className="h-[1.5px] bg-[#EFE4D3] flex-1" />
          </div>

          <form onSubmit={handleAuth} className="flex flex-col gap-3">
            <input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="h-12 px-4 rounded-2xl border-2 border-[#E9DFCF] bg-[#FFFDF8] font-bold text-[#1B1F3B] focus:outline-none focus:border-[#4F46E5]"
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="h-12 px-4 rounded-2xl border-2 border-[#E9DFCF] bg-[#FFFDF8] font-bold text-[#1B1F3B] focus:outline-none focus:border-[#4F46E5]"
            />
            {error && (
              <div className="p-3 rounded-xl bg-[#FFEEDD] text-[#B54708] text-xs font-extrabold">
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="tactile-btn-primary h-13 px-6 flex items-center justify-center gap-2 text-base mt-1 cursor-pointer disabled:opacity-50"
            >
              <span>{isLogin ? 'Sign In' : 'Create Account'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <button
            type="button"
            onClick={() => setIsLogin(!isLogin)}
            className="text-sm font-extrabold text-[#4F46E5] hover:underline text-center cursor-pointer"
          >
            {isLogin ? 'New here? Create an account' : 'Already have an account? Sign In'}
          </button>
        </div>
      </div>
    </div>
  );
};
