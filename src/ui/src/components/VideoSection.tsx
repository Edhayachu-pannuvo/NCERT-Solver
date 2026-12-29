import React, { useEffect, useState } from 'react';
import { ExternalLink, Play, RefreshCw, Video, X } from 'lucide-react';
import { ChapterVideosResponse, VideoItem } from '../types/ncert';

interface VideoPlayerModalProps {
  video: VideoItem;
  chapterTitle: string;
  onClose: () => void;
}

export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({
  video,
  chapterTitle,
  onClose,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
      className="fixed inset-0 z-50 bg-[#1B1F3B]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[920px] bg-white rounded-[24px] border-2 border-[#EFE4D3] shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-5 py-3.5 bg-[#FFF8EF] border-b border-[#EFE4D3] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#4F46E5]">
              NCERT OFFICIAL · {chapterTitle}
            </div>
            <h3 className="font-display text-base sm:text-lg text-[#1B1F3B] truncate m-0">
              {video.title}
            </h3>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <a
              href={video.url}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border-2 border-[#E9DFCF] bg-white text-xs font-extrabold text-[#1B1F3B] hover:border-[#4F46E5]"
            >
              <span>YouTube</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              onClick={onClose}
              aria-label="Close video player"
              className="w-9 h-9 rounded-full bg-[#1B1F3B] text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative w-full aspect-video bg-black">
          <iframe
            src={`${video.embed_url}?autoplay=1&rel=0`}
            title={video.title}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>

        <div className="px-4 sm:px-5 py-2.5 bg-white flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#565B7A]">
          <div className="flex flex-wrap items-center gap-2">
            {video.part ? (
              <span className="px-2 py-0.5 rounded-full bg-[#ECEBFF] text-[#4F46E5] font-extrabold">
                Part {video.part}
              </span>
            ) : null}
            {video.is_live ? (
              <span className="px-2 py-0.5 rounded-full bg-[#FFE8E8] text-[#B42318] font-extrabold">
                Live session
              </span>
            ) : null}
            {video.language && video.language !== 'en' ? (
              <span className="px-2 py-0.5 rounded-full bg-[#FFF1D1] text-[#8A4B00] font-extrabold uppercase">
                {video.language === 'isl' ? 'ISL Sign Language' : video.language}
              </span>
            ) : null}
            {video.published ? <span>{video.published}</span> : null}
          </div>
          <a
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex sm:hidden items-center gap-1 text-[#4F46E5] font-extrabold hover:underline"
          >
            <span>Open on YouTube</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <span className="hidden sm:inline text-[#6E6453]">
            Embedded via privacy-enhanced YouTube player.
          </span>
        </div>
      </div>
    </div>
  );
};

interface ChapterVideosProps {
  chapterId: string;
  chapterTitle: string;
  compact?: boolean;
  onBeforePlay?: () => void;
}

export const ChapterVideosSection: React.FC<ChapterVideosProps> = ({
  chapterId,
  chapterTitle,
  compact = false,
  onBeforePlay,
}) => {
  const [data, setData] = useState<ChapterVideosResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);

  const loadVideos = async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const url = `/api/videos/${encodeURIComponent(chapterId)}${refresh ? '?refresh=true' : ''}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: ChapterVideosResponse = await res.json();
      setData(json);
    } catch {
      setError('Could not load official NCERT videos right now.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadVideos(false);
  }, [chapterId]);

  const openVideo = (v: VideoItem) => {
    if (onBeforePlay) onBeforePlay();
    setActiveVideo(v);
  };

  const videos = data?.videos || [];

  if (compact) {
    return (
      <div className="flex flex-col gap-2 pt-2 border-t border-[#EFE4D3]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold tracking-[0.06em] text-[#565B7A] flex items-center gap-1.5">
            <Video className="w-3.5 h-3.5 text-[#4F46E5]" />
            OFFICIAL NCERT VIDEOS
          </span>
          <button
            onClick={() => loadVideos(true)}
            disabled={refreshing || loading}
            aria-label="Refresh NCERT videos"
            className="text-[11px] font-extrabold text-[#4F46E5] flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
        </div>

        {loading ? (
          <div className="text-xs font-bold text-[#6E6453] py-2">Finding matching NCERT videos...</div>
        ) : videos.length === 0 ? (
          <div className="text-xs font-bold text-[#565B7A] flex items-center justify-between gap-2 py-1">
            <span>{error || 'No exact video linked yet.'}</span>
            {data?.search_url && (
              <a
                href={data.search_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#4F46E5] font-extrabold whitespace-nowrap hover:underline"
              >
                Search NCERT ↗
              </a>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {videos.slice(0, 2).map((v) => (
              <button
                key={v.video_id}
                onClick={() => openVideo(v)}
                className="w-full flex items-center gap-2.5 p-2 rounded-xl border-[1.5px] border-[#EFE4D3] bg-[#FFFDF8] hover:border-[#4F46E5] text-left cursor-pointer transition-colors"
              >
                <div className="relative w-20 h-12 rounded-lg overflow-hidden bg-[#1B1F3B] flex-shrink-0">
                  <img
                    src={v.thumbnail_url}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute inset-0 bg-black/25 flex items-center justify-center">
                    <Play className="w-4 h-4 text-white fill-current" />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-[#1B1F3B] line-clamp-2 leading-tight">
                    {v.title}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[10px] font-bold text-[#565B7A]">
                    {v.part ? <span className="text-[#4F46E5] font-extrabold">Part {v.part}</span> : null}
                    {v.duration ? <span>{v.duration}</span> : null}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {activeVideo && (
          <VideoPlayerModal
            video={activeVideo}
            chapterTitle={data?.chapter_title || chapterTitle}
            onClose={() => setActiveVideo(null)}
          />
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="Official NCERT videos"
      className="tactile-card p-4 sm:p-5 flex flex-col gap-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-[#ECEBFF] text-[#4F46E5] flex items-center justify-center flex-shrink-0">
            <Video className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-display text-lg sm:text-xl leading-tight text-[#1B1F3B] m-0">
              Official NCERT Videos
            </h2>
            <p className="text-xs font-bold text-[#565B7A] m-0">
              Auto-linked from @NCERTOFFICIAL · updates automatically when new lessons are uploaded
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {data?.search_url && (
            <a
              href={data.search_url}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-3 rounded-xl border-2 border-[#E9DFCF] bg-white text-xs font-extrabold text-[#1B1F3B] flex items-center gap-1.5 hover:border-[#4F46E5]"
            >
              <span>More on NCERT</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            onClick={() => loadVideos(true)}
            disabled={refreshing || loading}
            className="h-9 px-3 rounded-xl bg-[#ECEBFF] text-[#4F46E5] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Checking...' : 'Check new videos'}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-[#F5ECDE] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-4 rounded-2xl bg-[#FFF1D1] text-[#8A4B00] text-sm font-bold flex items-center justify-between gap-3">
          <span>{error}</span>
          <button onClick={() => loadVideos(true)} className="underline font-extrabold cursor-pointer">
            Retry
          </button>
        </div>
      ) : videos.length === 0 ? (
        <div className="p-4 rounded-2xl bg-[#FFF8EF] border-[1.5px] border-dashed border-[#DFD2BC] text-sm font-bold text-[#565B7A] flex flex-wrap items-center justify-between gap-3">
          <span>
            {data?.is_chapter === false
              ? 'This is a prelims/appendix PDF, so no syllabus video is attached.'
              : 'No official NCERT video matched this exact chapter yet. New uploads sync automatically.'}
          </span>
          {data?.search_url && data?.is_chapter !== false && (
            <a
              href={data.search_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#4F46E5] font-extrabold hover:underline"
            >
              Browse NCERT OFFICIAL ↗
            </a>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {videos.map((v) => (
            <button
              key={v.video_id}
              onClick={() => openVideo(v)}
              className="group text-left rounded-2xl border-2 border-[#EFE4D3] bg-[#FFFDF8] hover:border-[#4F46E5] hover:-translate-y-0.5 transition-all overflow-hidden flex flex-col cursor-pointer"
            >
              <div className="relative w-full aspect-video bg-[#1B1F3B] overflow-hidden">
                <img
                  src={v.thumbnail_url}
                  alt={v.title}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <span className="absolute inset-0 bg-black/20 group-hover:bg-black/35 flex items-center justify-center transition-colors">
                  <span className="w-11 h-11 rounded-full bg-white/95 text-[#4F46E5] flex items-center justify-center shadow-md">
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </span>
                </span>
                {v.duration && (
                  <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-extrabold">
                    {v.duration}
                  </span>
                )}
              </div>
              <div className="p-3 flex flex-col gap-1.5 flex-1">
                <div className="text-sm font-extrabold text-[#1B1F3B] line-clamp-2 leading-snug">
                  {v.title}
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-[#565B7A]">
                  {v.part ? (
                    <span className="px-2 py-0.5 rounded-full bg-[#ECEBFF] text-[#4F46E5] font-extrabold">
                      Part {v.part}
                    </span>
                  ) : null}
                  {v.is_live ? (
                    <span className="px-2 py-0.5 rounded-full bg-[#FFE8E8] text-[#B42318] font-extrabold">
                      Live
                    </span>
                  ) : null}
                  {v.language && v.language !== 'en' ? (
                    <span className="px-2 py-0.5 rounded-full bg-[#FFF1D1] text-[#8A4B00] font-extrabold uppercase">
                      {v.language === 'isl' ? 'ISL' : v.language}
                    </span>
                  ) : null}
                  {v.published ? <span>{v.published}</span> : null}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {activeVideo && (
        <VideoPlayerModal
          video={activeVideo}
          chapterTitle={data?.chapter_title || chapterTitle}
          onClose={() => setActiveVideo(null)}
        />
      )}
    </section>
  );
};
