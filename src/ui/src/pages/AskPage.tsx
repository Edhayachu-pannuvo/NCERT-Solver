import React, { useEffect, useState } from 'react';
import { BookOpen, Mic, Play, Send } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Teacher } from '../components/Teacher';
import { StudentProfile, SubjectGroup, getSubjectPalette } from '../types/ncert';
import { logProgress, saveChatMessage } from '../lib/firebase';
import { getAIHeaders } from '../lib/aiAuth';

interface AskPageProps {
  studentId: string;
  profile: StudentProfile | null;
  libraryData: SubjectGroup[];
  initialQuery?: string;
  initialSubject?: string;
}

interface ChatMessage {
  role: 'user' | 'bot';
  content: string;
  citations?: { source: string; chapter_id?: string; page: number | string; subject: string; grade: string }[];
}

export const AskPage: React.FC<AskPageProps> = ({
  studentId,
  profile,
  libraryData,
  initialQuery = '',
  initialSubject = 'All',
}) => {
  const scopes = ['All', ...libraryData.map((s) => s.subject)];
  const [scope, setScope] = useState(initialSubject || 'All');
  const [draft, setDraft] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [activeCitation, setActiveCitation] = useState<{
    source: string;
    chapter_id?: string;
    page: number | string;
    subject: string;
  } | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'bot',
      content:
        'Ask me anything from your Class 10 NCERT textbooks! I will answer step-by-step and show the exact book page.',
      citations: [],
    },
  ]);

  const sendQuestion = async (qText?: string) => {
    const queryText = (qText ?? draft).trim();
    if (!queryText || loading) return;

    const userMsg: ChatMessage = { role: 'user', content: queryText };
    setMessages((prev) => [...prev, userMsg]);
    if (!qText) setDraft('');
    setLoading(true);

    saveChatMessage(studentId, userMsg, {
      subject: scope === 'All' ? 'General' : scope,
      grade: String(profile?.grade || 10),
      chapter: 'General',
    });

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAIHeaders() },
        body: JSON.stringify({
          query: queryText,
          grade: String(profile?.grade || 10),
          subject: scope === 'All' ? null : scope,
        }),
      });
      const data = await res.json();
      const botMsg: ChatMessage = {
        role: 'bot',
        content: data.answer || 'No answer returned.',
        citations: data.citations || [],
      };
      setMessages((prev) => [...prev, botMsg]);
      if (botMsg.citations && botMsg.citations.length > 0) {
        setActiveCitation(botMsg.citations[0]);
      }
      saveChatMessage(studentId, botMsg, {
        subject: scope === 'All' ? 'General' : scope,
        grade: String(profile?.grade || 10),
        chapter: 'General',
      });
      logProgress(studentId, 'doubt_asked', {
        query: queryText,
        subject: scope === 'All' ? 'General' : scope,
      });
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'bot',
          content: 'Connection interrupted. Please check that the backend server is running.',
          citations: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery && initialQuery.trim()) {
      sendQuestion(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const readAloud = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.replace(/[#*`>]/g, ''));
      window.speechSynthesis.speak(utter);
    }
  };

  const suggestions = [
    "What is Ohm's law?",
    'Why does a magnesium ribbon burn in air?',
    'What is sustainable development?',
  ];

  return (
    <div className="p-4 sm:p-6 md:px-10 md:py-7 max-w-[1220px] w-full flex flex-col gap-4">
      {/* Header */}
      <header className="flex flex-wrap items-center gap-3 md:gap-5">
        <h1 className="font-display text-[28px] sm:text-[34px] flex-1 min-w-[160px]">Ask anything</h1>
        <div role="group" aria-label="Search in" className="flex flex-wrap gap-1.5 sm:gap-2">
          {scopes.map((s) => {
            const on = s === scope;
            return (
              <button
                key={s}
                onClick={() => setScope(s)}
                aria-pressed={on}
                className={`h-9 sm:h-11 px-3 sm:px-4 rounded-full border-2 text-xs sm:text-sm font-extrabold cursor-pointer transition-colors ${
                  on
                    ? 'border-[#1B1F3B] bg-[#1B1F3B] text-white'
                    : 'border-[#E9DFCF] bg-white text-[#1B1F3B] hover:border-[#4F46E5]'
                }`}
              >
                {s}
              </button>
            );
          })}
        </div>
      </header>

      <div className="flex flex-col lg:flex-row gap-5 items-stretch">
        {/* Conversation Panel */}
        <section
          aria-label="Conversation"
          className="w-full lg:flex-[3] min-w-0 min-h-[460px] sm:min-h-[560px] tactile-card flex flex-col overflow-hidden"
        >
          <div className="flex-1 p-4 sm:p-6 flex flex-col gap-4 overflow-y-auto max-h-[520px] sm:max-h-[580px]">
            {messages.map((m, idx) =>
              m.role === 'user' ? (
                <div
                  key={idx}
                  className="self-end max-w-[78%] px-4 py-3.5 rounded-[22px_22px_6px_22px] bg-[#4F46E5] text-white text-base font-bold leading-snug"
                >
                  {m.content}
                </div>
              ) : (
                <div key={idx} className="flex items-start gap-3 max-w-[92%]">
                  <Teacher character={profile?.teacherCharacter} pose="head" size={48} />
                  <div className="flex flex-col gap-2.5 flex-1 min-w-0">
                    <div className="p-4 rounded-[6px_22px_22px_22px] bg-[#FFF8EF] border-[1.5px] border-[#EFE4D3] text-[15px] font-semibold leading-relaxed prose prose-sm max-w-none">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {m.citations?.slice(0, 2).map((c, ci) => {
                        const pal = getSubjectPalette(c.subject);
                        return (
                          <button
                            key={ci}
                            onClick={() => setActiveCitation(c)}
                            style={{
                              borderColor: pal.deep,
                              backgroundColor: pal.tint,
                              color: pal.deep,
                            }}
                            className="h-9 px-3.5 rounded-full border-2 flex items-center gap-1.5 text-xs font-extrabold cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>
                              {c.subject} · {c.source} · p.{c.page}
                            </span>
                          </button>
                        );
                      })}
                      <button
                        onClick={() => readAloud(m.content)}
                        className="h-9 px-3.5 rounded-full border-2 border-[#E9DFCF] bg-white text-[#1B1F3B] flex items-center gap-1.5 text-xs font-extrabold cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Read it aloud</span>
                      </button>
                    </div>
                  </div>
                </div>
              )
            )}

            {loading && (
              <div className="flex items-center gap-3">
                <Teacher character={profile?.teacherCharacter} pose="head" size={48} talking />
                <div className="p-4 rounded-[6px_22px_22px_22px] bg-[#FFF8EF] border-[1.5px] border-[#EFE4D3] flex gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#565B7A]" style={{ animation: 'ncDot 1.1s ease-in-out infinite' }} />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#565B7A]" style={{ animation: 'ncDot 1.1s ease-in-out 0.15s infinite' }} />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#565B7A]" style={{ animation: 'ncDot 1.1s ease-in-out 0.3s infinite' }} />
                </div>
              </div>
            )}

            {/* Suggestion Chips */}
            <div className="flex flex-wrap gap-2 mt-auto pt-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => sendQuestion(s)}
                  className="h-10 px-4 rounded-full border-2 border-dashed border-[#D9CFBF] bg-white text-[#1B1F3B] text-xs font-extrabold cursor-pointer hover:border-[#4F46E5]"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion();
            }}
            className="flex items-center gap-2.5 p-3.5 border-t-[1.5px] border-[#EFE4D3]"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Type your doubt from any NCERT chapter..."
              className="flex-1 min-w-0 h-13 px-4 rounded-2xl border-2 border-[#E9DFCF] bg-[#FFF8EF] text-[#1B1F3B] text-base font-bold focus:outline-none focus:border-[#4F46E5]"
            />
            <button
              type="button"
              aria-label="Voice input"
              className="w-13 h-13 flex-shrink-0 rounded-2xl border-2 border-[#E9DFCF] bg-white text-[#1B1F3B] flex items-center justify-center cursor-pointer"
            >
              <Mic className="w-5 h-5" />
            </button>
            <button
              type="submit"
              disabled={loading || !draft.trim()}
              aria-label="Send"
              className="w-13 h-13 flex-shrink-0 rounded-2xl bg-[#4F46E5] text-white shadow-[0_4px_0_rgba(27,31,59,0.35)] flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
        </section>

        {/* Right: From Your Book Panel */}
        <aside className="w-full lg:flex-[2] min-w-0 flex flex-col gap-4">
          <div className="p-5 rounded-[26px] bg-[#FFFDF8] border-[1.5px] border-[#EFE4D3] shadow-[0_4px_0_#EFE4D3] flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-[#D9F3EA] text-[#0B6B5C] text-xs font-extrabold">
                From your book
              </span>
              <span className="text-xs font-extrabold text-[#565B7A]">
                {activeCitation
                  ? `${activeCitation.subject} · ${activeCitation.source} · p.${activeCitation.page}`
                  : 'Select a citation pill to inspect'}
              </span>
            </div>
            <p className="font-book text-[17px] leading-[1.65] text-[#2A2E4A]">
              {activeCitation
                ? `Retrieved directly from NCERT Class ${profile?.grade || 10} ${activeCitation.subject} (${activeCitation.source}, page ${activeCitation.page}).`
                : 'Every answer cites the exact NCERT PDF and page number used to ground the explanation.'}
            </p>
            {activeCitation && (
              <div className="rounded-2xl overflow-hidden border border-[#EFE4D3] bg-white">
                <img
                  src={`/api/page-image/${encodeURIComponent(
                    activeCitation.chapter_id ||
                      `${profile?.grade || 10}_${activeCitation.subject}_${activeCitation.source}.json`
                  )}/${activeCitation.page}`}
                  alt={`NCERT ${activeCitation.subject} page ${activeCitation.page}`}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="w-full h-auto object-contain"
                />
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
