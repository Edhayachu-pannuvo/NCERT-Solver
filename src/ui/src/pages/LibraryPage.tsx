import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { Teacher } from '../components/Teacher';
import {
  ChapterItem,
  StudentProfile,
  SubjectGroup,
  getPrettyChapterTitle,
  getSubjectPalette,
} from '../types/ncert';

interface LibraryPageProps {
  libraryData: SubjectGroup[];
  initialSubject?: string;
  profile: StudentProfile | null;
  onSelectChapter: (chapter: ChapterItem) => void;
}

export const LibraryPage: React.FC<LibraryPageProps> = ({
  libraryData,
  initialSubject,
  profile,
  onSelectChapter,
}) => {
  const [selectedGrade, setSelectedGrade] = useState<string>(String(profile?.grade || 10));
  const [selectedSubject, setSelectedSubject] = useState<string>(
    initialSubject || libraryData[0]?.subject || 'Science'
  );
  const [search, setSearch] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');

  const gradeFilteredGroups = libraryData
    .map((g) => ({
      ...g,
      chapters: g.chapters.filter((c) => String(c.grade || '10') === selectedGrade),
    }))
    .filter((g) => g.chapters.length > 0);

  const activeGroup =
    gradeFilteredGroups.find((s) => s.subject === selectedSubject) || gradeFilteredGroups[0];
  const palette = getSubjectPalette(activeGroup?.subject || 'Science');

  const chapters = [...(activeGroup?.chapters || [])]
    .sort((a, b) => {
      const af = (a.filename || '').toLowerCase();
      const bf = (b.filename || '').toLowerCase();
      const rank = (f: string) => {
        if (/(\d{2})\.pdf$/.test(f)) return 0; // numbered chapters first (e.g. jesc101.pdf)
        if (/ps\.pdf$/.test(f)) return 1; // prelims
        if (/a\d\.pdf$/.test(f)) return 2; // appendices
        if (/an\.pdf$/.test(f)) return 3; // answers
        return 4;
      };
      const ra = rank(af);
      const rb = rank(bf);
      if (ra !== rb) return ra - rb;
      return af.localeCompare(bf, undefined, { numeric: true });
    })
    .filter((c) => {
      const pretty = getPrettyChapterTitle(c.filename, activeGroup?.subject || '');
      return (
        !search.trim() ||
        pretty.toLowerCase().includes(search.toLowerCase()) ||
        c.filename.toLowerCase().includes(search.toLowerCase())
      );
    });

  const triggerClassSync = async () => {
    setSyncing(true);
    setSyncMsg('');
    try {
      const res = await fetch('/api/webhook/ncert-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classes: selectedGrade }),
      });
      const data = await res.json();
      setSyncMsg(
        data.status === 'started'
          ? `Sync started for Class ${selectedGrade} from ncert.nic.in! Chapters will appear once download finishes.`
          : data.message || 'Sync triggered.'
      );
    } catch {
      setSyncMsg('Could not reach sync endpoint.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 md:px-10 md:py-8 max-w-[1180px] w-full flex flex-col gap-4 sm:gap-5">
      {/* Header */}
      <header className="flex flex-wrap items-center gap-3 md:gap-4">
        <h1 className="font-display text-[28px] sm:text-[34px] flex-1 min-w-[140px]">Library</h1>

        <select
          aria-label="Select Class"
          value={selectedGrade}
          onChange={(e) => setSelectedGrade(e.target.value)}
          className="h-10 sm:h-12 px-3.5 sm:px-4 rounded-full border-2 border-[#E9DFCF] bg-white text-[#1B1F3B] text-sm sm:text-[15px] font-extrabold cursor-pointer focus:outline-none focus:border-[#4F46E5]"
        >
          {[5, 6, 7, 8, 9, 10, 11, 12].map((c) => (
            <option key={c} value={String(c)}>
              Class {c}
            </option>
          ))}
        </select>

        <label className="w-full sm:w-auto sm:flex-1 sm:min-w-[220px] sm:max-w-[340px] h-11 sm:h-12 px-3.5 rounded-2xl border-2 border-[#E9DFCF] bg-white flex items-center gap-2.5 text-[#565B7A]">
          <Search className="w-4 h-4 flex-shrink-0" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search a chapter or topic"
            className="flex-1 min-w-0 bg-transparent text-[#1B1F3B] text-[15px] font-bold focus:outline-none"
          />
        </label>
      </header>

      {gradeFilteredGroups.length === 0 ? (
        <div className="tactile-card p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6 bg-[#FFFDF8]">
          <Teacher character={profile?.teacherCharacter} pose="idle" size={110} />
          <div className="flex-1 flex flex-col gap-2 text-center sm:text-left">
            <h2 className="font-display text-2xl">Class {selectedGrade} is ready to sync</h2>
            <p className="text-sm font-bold text-[#565B7A]">
              Class {selectedGrade} textbooks are configured in the official NCERT catalog (`ncert.nic.in`) and will auto-sync via GitHub Actions or on-demand webhook.
            </p>
            {syncMsg && (
              <p className="text-xs font-extrabold text-[#1A7F52] bg-[#DFF5EA] px-3 py-2 rounded-xl">
                {syncMsg}
              </p>
            )}
            <button
              onClick={triggerClassSync}
              disabled={syncing}
              className="tactile-btn-primary h-12 px-5 self-center sm:self-start mt-1 text-sm cursor-pointer disabled:opacity-50"
            >
              {syncing ? 'Triggering NCERT Sync...' : `Sync Class ${selectedGrade} from NCERT`}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Subject Pills */}
          <div role="group" aria-label="Subject" className="flex flex-wrap gap-2">
            {gradeFilteredGroups.map((s) => {
              const on = s.subject === activeGroup?.subject;
              const pal = getSubjectPalette(s.subject);
              return (
                <button
                  key={s.subject}
                  onClick={() => setSelectedSubject(s.subject)}
                  aria-pressed={on}
                  className={`h-10 sm:h-12 pl-1.5 pr-3.5 sm:pl-2 sm:pr-4 rounded-full border-2 flex items-center gap-2 text-sm sm:text-[15px] font-extrabold cursor-pointer transition-colors ${
                    on
                      ? 'border-[#1B1F3B] bg-[#1B1F3B] text-white'
                      : 'border-[#E9DFCF] bg-white text-[#1B1F3B] hover:border-[#4F46E5]'
                  }`}
                >
                  <span
                    style={{ backgroundColor: pal.tint, color: pal.deep }}
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs sm:text-sm font-extrabold"
                  >
                    {s.subject.charAt(0)}
                  </span>
                  <span>{s.subject}</span>
                </button>
              );
            })}
          </div>

          {/* 3D Tactile Bookshelf */}
          <section
            aria-label="Books"
            style={{ backgroundColor: palette.tint }}
            className="relative rounded-[24px] sm:rounded-[30px] pt-5 sm:pt-7 px-5 sm:px-7 overflow-hidden transition-colors duration-300"
          >
            <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 pt-2 px-1 items-center sm:items-end">
              <div
                style={{
                  backgroundColor: palette.cover,
                  boxShadow: `0 0 0 4px #1B1F3B, 8px 8px 0 rgba(27,31,59,0.18)`,
                }}
                className="w-[120px] sm:w-[140px] h-[160px] sm:h-[186px] flex-shrink-0 rounded-2xl relative overflow-hidden text-left -translate-y-1"
              >
                <span className="absolute left-0 top-0 bottom-0 w-3.5 bg-black/20" />
                <span className="absolute left-5 sm:left-6 right-2.5 top-4 font-display text-base sm:text-lg font-extrabold leading-tight text-white">
                  {activeGroup?.subject || 'NCERT'}
                </span>
                <span className="absolute left-5 sm:left-6 bottom-3.5 px-2 py-0.5 rounded-full bg-white/20 text-xs font-extrabold text-white">
                  Class {selectedGrade}
                </span>
              </div>

          <div className="flex-1 w-full flex items-end justify-center sm:justify-end gap-3 pb-3 sm:pb-0">
            <div className="max-w-[240px] sm:mb-16 p-3 rounded-2xl bg-white text-sm sm:text-[15px] font-extrabold leading-snug shadow-[0_3px_0_rgba(27,31,59,0.1)]">
              Pick a chapter and I will take you on the tour.
            </div>
            <div className="hidden sm:block">
              <Teacher character={profile?.teacherCharacter} pose="point" size={128} />
            </div>
          </div>
        </div>
        <div className="h-[16px] sm:h-[18px] -mx-5 sm:-mx-7 bg-[#E4D3B8] shadow-[inset_0_8px_0_#D2BE9E]" />
      </section>

      {/* Book Title & Meta */}
      <div className="flex flex-wrap items-baseline gap-3">
        <h2 className="font-display text-2xl">{activeGroup?.subject || 'NCERT'} Textbook</h2>
        <span className="text-[15px] font-bold text-[#565B7A]">
          {chapters.length} chapters available
        </span>
      </div>

      {/* Chapters Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {chapters.map((c, idx) => {
          const pretty = getPrettyChapterTitle(c.filename, activeGroup?.subject || '');
          return (
            <button
              key={c.id}
              onClick={() => onSelectChapter({ ...c, subject: activeGroup?.subject })}
              className="min-h-[116px] p-4 rounded-[22px] bg-white border-[1.5px] border-[#EFE4D3] shadow-[0_4px_0_#EFE4D3] text-[#1B1F3B] flex flex-col gap-2.5 text-left hover:border-[#4F46E5] transition-colors cursor-pointer"
              style={{ animation: `ncRise 350ms ease-out ${idx * 30}ms both` }}
            >
              <div className="flex items-center gap-3">
                <span
                  style={{ backgroundColor: palette.tint, color: palette.deep }}
                  className="w-10 h-10 flex-shrink-0 rounded-xl flex items-center justify-center font-display text-lg font-extrabold"
                >
                  {idx + 1}
                </span>
                <span className="text-base font-extrabold leading-snug">{pretty}</span>
              </div>
              <div className="mt-auto flex items-center gap-2.5 w-full">
                <span className="flex-1 h-2 rounded-full bg-[#F3EDE3] overflow-hidden">
                  <span className="block w-1/4 h-2 rounded-full bg-[#4F46E5]" />
                </span>
                <span className="text-[13px] font-extrabold text-[#4F46E5] whitespace-nowrap">
                  Open tour →
                </span>
              </div>
            </button>
          );
        })}
      </div>
        </>
      )}
    </div>
  );
};
