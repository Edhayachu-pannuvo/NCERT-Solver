export type TeacherPose = 'wave' | 'point' | 'cheer' | 'idle' | 'head';
export type TeacherCharacter = 'boy' | 'girl';

export interface ChapterItem {
  id: string;
  title: string;
  grade: string;
  filename: string;
  subject?: string;
}

export interface SubjectGroup {
  subject: string;
  chapters: ChapterItem[];
}

export interface TourStep {
  page_number: number;
  title: string;
  say: string;
  highlight: string;
  learn?: string[];
  visual_card?: {
    badge: string;
    left: string;
    arrow: string;
    right: string;
  } | null;
}

export interface ChapterData {
  id: string;
  title: string;
  subject: string;
  grade: string;
  pages: { page_number: number; content: string; type: string; has_visual?: boolean }[];
  tour_steps: TourStep[];
}

export interface VideoItem {
  video_id: string;
  title: string;
  url: string;
  embed_url: string;
  thumbnail_url: string;
  duration?: string;
  published?: string;
  language?: string;
  part?: number | null;
  is_live?: boolean;
  score?: number;
  source?: string;
  match_reasons?: string[];
}

export interface ChapterVideosResponse {
  chapter_id: string;
  grade: string;
  subject: string;
  chapter_number?: number | null;
  chapter_title: string;
  is_chapter?: boolean;
  channel_url: string;
  search_url: string;
  source_label?: string;
  synced_at?: string | null;
  videos: VideoItem[];
}

export interface StudentProfile {
  displayName?: string;
  grade?: number;
  academicBoard?: string;
  primaryGoal?: string;
  studyPersona?: string;
  dailyGoalMinutes?: number;
  teacherCharacter?: TeacherCharacter;
  lessonsMastered?: number;
  doubtsAsked?: number;
  quizzesCompleted?: number;
  xp?: number;
  streakDays?: number;
  profileCompleted?: boolean;
}

const DYNAMIC_PALETTES = [
  { tint: '#D9F3EA', deep: '#0B6B5C', cover: '#0B6B5C' },
  { tint: '#E6E5FF', deep: '#4338CA', cover: '#4338CA' },
  { tint: '#FFE8D6', deep: '#B54708', cover: '#B54708' },
  { tint: '#FCE2EE', deep: '#B0195A', cover: '#B0195A' },
  { tint: '#E0F2FE', deep: '#0369A1', cover: '#0369A1' },
  { tint: '#FEF3C7', deep: '#92400E', cover: '#92400E' },
  { tint: '#F3E8FF', deep: '#6B21A8', cover: '#6B21A8' },
];

export function getSubjectPalette(subject: string): {
  tint: string;
  deep: string;
  cover: string;
} {
  const s = (subject || '').toLowerCase();
  if (s.includes('sci') || s.includes('bio') || s.includes('evs')) {
    return DYNAMIC_PALETTES[0];
  }
  if (s.includes('math') || s.includes('phys') || s.includes('comp')) {
    return DYNAMIC_PALETTES[1];
  }
  if (s.includes('geo') || s.includes('econ') || s.includes('pol') || s.includes('hist') || s.includes('social') || s.includes('acc')) {
    return DYNAMIC_PALETTES[2];
  }
  if (s.includes('eng') || s.includes('hin') || s.includes('sans')) {
    return DYNAMIC_PALETTES[3];
  }
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return DYNAMIC_PALETTES[hash % DYNAMIC_PALETTES.length];
}

export function getPrettyChapterTitle(filename: string, subject: string): string {
  const clean = (filename || '').replace(/\.pdf$/i, '');
  const map: Record<string, string> = {
    jesc101: 'Ch 1 · Chemical Reactions and Equations',
    jesc102: 'Ch 2 · Acids, Bases and Salts',
    jesc103: 'Ch 3 · Metals and Non-metals',
    jesc104: 'Ch 4 · Carbon and its Compounds',
    jesc105: 'Ch 5 · Life Processes',
    jesc106: 'Ch 6 · Control and Coordination',
    jesc107: 'Ch 7 · How do Organisms Reproduce?',
    jesc108: 'Ch 8 · Heredity',
    jesc109: 'Ch 9 · Light – Reflection and Refraction',
    jesc110: 'Ch 10 · The Human Eye and the Colourful World',
    jesc111: 'Ch 11 · Electricity',
    jesc112: 'Ch 12 · Magnetic Effects of Electric Current',
    jesc113: 'Ch 13 · Our Environment',
    jemh101: 'Ch 1 · Real Numbers',
    jemh102: 'Ch 2 · Polynomials',
    jemh103: 'Ch 3 · Pair of Linear Equations',
    jemh104: 'Ch 4 · Quadratic Equations',
    jemh105: 'Ch 5 · Arithmetic Progressions',
    jemh106: 'Ch 6 · Triangles',
    jemh107: 'Ch 7 · Coordinate Geometry',
    jemh108: 'Ch 8 · Introduction to Trigonometry',
    jemh109: 'Ch 9 · Applications of Trigonometry',
    jemh110: 'Ch 10 · Circles',
    jemh111: 'Ch 11 · Areas Related to Circles',
    jemh112: 'Ch 12 · Surface Areas and Volumes',
    jemh113: 'Ch 13 · Statistics',
    jemh114: 'Ch 14 · Probability',
    jess101: 'Ch 1 · Resources and Development',
    jess102: 'Ch 2 · Forest and Wildlife Resources',
    jess103: 'Ch 3 · Water Resources',
    jess104: 'Ch 4 · Agriculture',
    jess105: 'Ch 5 · Minerals and Energy Resources',
    jess106: 'Ch 6 · Manufacturing Industries',
    jess107: 'Ch 7 · Lifelines of National Economy',
    jess201: 'Ch 1 · Development',
    jess202: 'Ch 2 · Sectors of the Indian Economy',
    jess203: 'Ch 3 · Money and Credit',
    jess204: 'Ch 4 · Globalisation and the Indian Economy',
    jess205: 'Ch 5 · Consumer Rights',
    jess401: 'Ch 1 · Power-sharing',
    jess402: 'Ch 2 · Federalism',
    jess403: 'Ch 3 · Gender, Religion and Caste',
    jess404: 'Ch 4 · Political Parties',
    jess405: 'Ch 5 · Outcomes of Democracy',
  };
  if (map[clean.toLowerCase()]) return map[clean.toLowerCase()];
  return `${subject} · ${clean}`;
}
