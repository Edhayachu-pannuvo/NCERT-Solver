import React from 'react';
import { Home, BookOpen, MessageSquare, User as UserIcon } from 'lucide-react';
import { Teacher } from './Teacher';
import { TeacherCharacter } from '../types/ncert';

export type NavTab = 'home' | 'library' | 'ask' | 'profile';

interface NavShellProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  xp: number;
  streakDays: number;
  teacherCharacter?: TeacherCharacter;
  children: React.ReactNode;
}

export const NavShell: React.FC<NavShellProps> = ({
  activeTab,
  onNavigate,
  xp,
  streakDays,
  teacherCharacter = 'boy',
  children,
}) => {
  const level = Math.floor(xp / 100) + 1;
  const xpIntoLevel = xp % 100;
  const xpToNext = 100 - xpIntoLevel;

  const navItems: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'library', label: 'Library', icon: BookOpen },
    { id: 'ask', label: 'Ask', icon: MessageSquare },
    { id: 'profile', label: 'Me', icon: UserIcon },
  ];

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col md:flex-row bg-[#FFF8EF] text-[#1B1F3B]">
      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-40 bg-white/95 backdrop-blur border-b-[1.5px] border-[#EFE4D3] px-4 py-3 flex items-center justify-between gap-2">
        <button
          onClick={() => onNavigate('home')}
          className="font-display text-xl font-extrabold text-[#1B1F3B] cursor-pointer"
        >
          NCERT Solver
        </button>
        <div className="flex items-center gap-2">
          <span className="h-8 px-2.5 rounded-full bg-[#FFF1D1] border border-[#FFD68A] text-[#8A4B00] flex items-center gap-1 text-xs font-extrabold">
            🔥 {streakDays}d
          </span>
          <span className="h-8 px-2.5 rounded-full bg-[#ECEBFF] text-[#4F46E5] flex items-center text-xs font-extrabold">
            Lv.{level} · {xp} XP
          </span>
        </div>
      </header>

      {/* Desktop Left Sidebar */}
      <nav
        aria-label="Main"
        className="hidden md:flex md:w-[248px] md:flex-shrink-0 flex-col gap-1.5 px-4 py-6 bg-white border-r-[1.5px] border-[#EFE4D3] sticky top-0 h-screen"
      >
        <button
          onClick={() => onNavigate('home')}
          className="px-3 pb-4 text-left font-display text-[22px] font-extrabold text-[#1B1F3B] cursor-pointer"
        >
          NCERT Solver
        </button>

        {navItems.map((item) => {
          const active = activeTab === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`h-12 px-3.5 rounded-[14px] flex items-center gap-3 text-[15px] font-extrabold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#ECEBFF] text-[#4F46E5]'
                  : 'bg-transparent text-[#565B7A] hover:bg-[#FFF8EF] hover:text-[#1B1F3B]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}

        <div className="mt-auto p-3.5 rounded-[20px] bg-[#FFF8EF] border-[1.5px] border-[#EFE4D3] flex flex-col gap-2.5">
          <div className="flex items-center gap-2.5">
            <Teacher character={teacherCharacter} pose="head" size={44} />
            <div className="flex flex-col">
              <span className="text-sm font-extrabold">Level {level}</span>
              <span className="text-xs font-bold text-[#565B7A]">
                {xp} XP · {xpToNext} to Level {level + 1}
              </span>
            </div>
          </div>
          <div className="h-2 rounded-full bg-[#ECE4D6] overflow-hidden">
            <div
              className="h-2 rounded-full bg-[#FFB547] transition-all duration-500"
              style={{ width: `${Math.max(8, xpIntoLevel)}%` }}
            />
          </div>
          <span className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#8A4B00]">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="#FFB547" stroke="#B54708" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3-1-3 0-6 1-9.5z" />
            </svg>
            {streakDays}-day streak
          </span>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-24 md:pb-10">
        {children}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t-[1.5px] border-[#EFE4D3] px-3 py-2 flex justify-around items-center"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center gap-1 px-4 py-1.5 rounded-xl text-xs font-extrabold ${
                active ? 'text-[#4F46E5] bg-[#ECEBFF]' : 'text-[#565B7A]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
