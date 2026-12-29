import React, { useState } from 'react';
import { LogOut, Save, Check, Sparkles, Unlink } from 'lucide-react';
import { Teacher } from '../components/Teacher';
import { StudentProfile, TeacherCharacter } from '../types/ncert';
import { logoutUser, updateUserProfile } from '../lib/firebase';
import {
  disconnectAI,
  FREE_MODELS,
  getAIConnectionStatus,
  setPreferredAIModel,
  startOpenRouterOAuth,
} from '../lib/aiAuth';

interface ProfilePageProps {
  userId: string;
  profile: StudentProfile | null;
  onUpdateProfile: (next: StudentProfile) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  userId,
  profile,
  onUpdateProfile,
}) => {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [grade, setGrade] = useState<number>(profile?.grade || 10);
  const [board, setBoard] = useState(profile?.academicBoard || 'CBSE');
  const [teacherCharacter, setTeacherCharacter] = useState<TeacherCharacter>(
    profile?.teacherCharacter || 'boy'
  );
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated: StudentProfile = {
      ...profile,
      displayName: displayName.trim() || 'Scholar',
      grade,
      academicBoard: board,
      teacherCharacter,
    };
    await updateUserProfile(userId, updated);
    onUpdateProfile(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="p-6 md:px-10 md:py-8 max-w-[960px] flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-extrabold tracking-widest uppercase text-[#4F46E5]">
            YOUR PROFILE
          </span>
          <h1 className="font-display text-[34px]">Me &amp; Settings</h1>
        </div>

        <button
          onClick={() => logoutUser()}
          className="tactile-btn-secondary h-11 px-4 flex items-center gap-2 text-sm cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign out</span>
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="tactile-card p-6 flex flex-col items-center text-center gap-3 bg-[#ECEBFF]">
          <Teacher character={teacherCharacter} pose="wave" size={140} />
          <div className="flex gap-2 bg-white/80 p-1 rounded-full">
            <button
              type="button"
              onClick={() => setTeacherCharacter('boy')}
              className={`px-3.5 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                teacherCharacter === 'boy' ? 'bg-[#4F46E5] text-white' : 'text-[#565B7A]'
              }`}
            >
              Sir (Boy)
            </button>
            <button
              type="button"
              onClick={() => setTeacherCharacter('girl')}
              className={`px-3.5 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                teacherCharacter === 'girl' ? 'bg-[#4F46E5] text-white' : 'text-[#565B7A]'
              }`}
            >
              Ma'am (Girl)
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 w-full mt-2">
            <div className="p-2.5 rounded-2xl bg-white">
              <div className="font-display text-xl">{profile?.lessonsMastered || 0}</div>
              <div className="text-[11px] font-bold text-[#565B7A]">Lessons</div>
            </div>
            <div className="p-2.5 rounded-2xl bg-white">
              <div className="font-display text-xl">{profile?.doubtsAsked || 0}</div>
              <div className="text-[11px] font-bold text-[#565B7A]">Doubts</div>
            </div>
            <div className="p-2.5 rounded-2xl bg-white">
              <div className="font-display text-xl">{profile?.quizzesCompleted || 0}</div>
              <div className="text-[11px] font-bold text-[#565B7A]">Quizzes</div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="md:col-span-2 tactile-card p-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-extrabold">Display Name</span>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="h-12 px-4 rounded-2xl border-2 border-[#E9DFCF] bg-[#FFFDF8] font-bold text-[#1B1F3B]"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-extrabold">Class (5–12)</span>
            <div className="grid grid-cols-4 gap-2">
              {[5, 6, 7, 8, 9, 10, 11, 12].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setGrade(c)}
                  className={`h-10 rounded-xl border-2 text-xs font-extrabold cursor-pointer ${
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

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-extrabold">Board</span>
            <div className="flex flex-wrap gap-2">
              {['CBSE', 'ICSE', 'State Board'].map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBoard(b)}
                  className={`h-10 px-4 rounded-full border-2 text-xs font-extrabold cursor-pointer ${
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
            className="tactile-btn-primary h-13 px-6 self-start flex items-center gap-2 text-sm mt-2 cursor-pointer"
          >
            {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            <span>{saved ? 'Saved!' : 'Save changes'}</span>
          </button>
        </form>
      </div>

      {/* Connect AI Brain (Zero Manual API Keys) */}
      <AIConnectCard />
    </div>
  );
};

const AIConnectCard: React.FC = () => {
  const [aiStatus, setAiStatus] = useState(() => getAIConnectionStatus());

  return (
    <section className="tactile-card p-6 flex flex-col gap-4 bg-[#FFFDF8]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-extrabold tracking-widest uppercase text-[#4F46E5]">
            AI TUTOR BRAIN
          </span>
          <h2 className="font-display text-2xl mt-0.5">Connect Your AI Account</h2>
        </div>
        <span
          className={`h-9 px-3.5 rounded-full text-xs font-extrabold flex items-center gap-2 ${
            aiStatus.connected
              ? 'bg-[#DFF5EA] text-[#1A7F52]'
              : 'bg-[#FFF1D1] text-[#8A4B00]'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              aiStatus.connected ? 'bg-[#1A7F52]' : 'bg-[#FFB547]'
            }`}
          />
          {aiStatus.connected ? 'OpenRouter OAuth Connected' : 'Local Textbook Mode'}
        </span>
      </div>

      <p className="text-sm font-bold text-[#565B7A] leading-relaxed">
        No manual API key copy-pasting needed. Sign in with OpenRouter (1-click OAuth PKCE) to use free AI models, or run locally with <code className="bg-[#EFE4D3] px-1.5 py-0.5 rounded">ALLOW_LOCAL_CLI_LLM=true</code> to reuse an authenticated Claude Code, Codex, or Ollama CLI session.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        {!aiStatus.connected ? (
          <button
            type="button"
            onClick={() => startOpenRouterOAuth()}
            className="tactile-btn-primary h-12 px-5 flex items-center gap-2 text-sm cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Connect OpenRouter (1-Click OAuth · Free Models)</span>
          </button>
        ) : (
          <>
            <select
              aria-label="Select AI Model"
              value={aiStatus.model}
              onChange={(e) => {
                setPreferredAIModel(e.target.value);
                setAiStatus(getAIConnectionStatus());
              }}
              className="h-11 px-4 rounded-2xl border-2 border-[#E9DFCF] bg-white text-sm font-extrabold text-[#1B1F3B]"
            >
              {FREE_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                disconnectAI();
                setAiStatus(getAIConnectionStatus());
              }}
              className="tactile-btn-secondary h-11 px-4 flex items-center gap-2 text-sm cursor-pointer"
            >
              <Unlink className="w-4 h-4" />
              <span>Disconnect</span>
            </button>
          </>
        )}
      </div>
    </section>
  );
};
