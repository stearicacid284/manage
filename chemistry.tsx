import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  LayoutDashboard,
  Grid3X3,
  History,
  RotateCcw,
  BarChart3,
  Building2,
  Trophy,
  Settings,
  Menu,
  X,
  Plus,
  Undo2,
  Check,
  CheckSquare,
  Stamp,
  MousePointerClick,
  Search,
  Star,
  FileText,
  ChevronDown,
  ChevronRight,
  Trash2,
  Download,
  Upload,
  Sparkles,
  Sun,
  Moon,
  Clock,
  Target,
  TrendingUp,
  Award,
  AlertTriangle,
  Database,
  Layers,
  Filter,
  SlidersHorizontal,
  ArrowUpRight,
  BookOpen,
  Calendar,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  Legend,
} from 'recharts';

// ============================================================================
// 1. TYPES & DATA SCHEMA (Cloud-Sync Ready & Normalized)
// ============================================================================

type SubjectKey = 'theory' | 'inorganic' | 'organic';

type ProblemStatus = 'unstarted' | 'in_progress' | 'correct' | 'incorrect' | 'review';

type PageKey =
  | 'dashboard'
  | 'tracker'
  | 'history'
  | 'review'
  | 'analytics'
  | 'city'
  | 'achievements'
  | 'settings';

type TrackerMode = 'standard' | 'stamp' | 'batch';

interface ChapterDef {
  id: number;
  subject: SubjectKey;
  title: string;
  start: number;
  end: number;
}

interface ProblemDef {
  id: number;
  chapterId: number;
  subject: SubjectKey;
}

interface Round {
  id: string;
  name: string;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

interface ProblemMeta {
  difficulty: number; // 0 (unset) to 5
  memo: string;
}

interface RoundProblemState {
  status: ProblemStatus;
  studyDate: string | null; // YYYY-MM-DD
  lastStudiedAt: string | null; // ISO timestamp
  reviewCount: number;
}

interface HistoryLog {
  id: string;
  roundId: string;
  problemId: number;
  prevStatus: ProblemStatus;
  nextStatus: ProblemStatus;
  type: 'status' | 'review';
  timestamp: string;
  dateStr: string; // YYYY-MM-DD
  note?: string;
}

interface ReviewEvent {
  id: string;
  roundId: string;
  problemId: number;
  timestamp: string;
  dateStr: string;
}

interface AppData {
  schemaVersion: number;
  updatedAt: string;
  activeRoundId: string;
  rounds: Round[];
  problemMeta: Record<number, ProblemMeta>;
  roundProgress: Record<string, Record<number, RoundProblemState>>;
  historyLogs: HistoryLog[];
  reviewEvents: ReviewEvent[];
  unlockedAchievements: Record<string, string>; // achievementId -> ISO timestamp
}

// ============================================================================
// 2. STATIC CURRICULUM DATA (Exact 18 Chapters, 270 Problems)
// ============================================================================

const SUBJECT_META: Record<
  SubjectKey,
  {
    code: string;
    label: string;
    shortLabel: string;
    color: string;
    bgSoft: string;
    textAccent: string;
    barClass: string;
  }
> = {
  theory: {
    code: '§1',
    label: '理論化学',
    shortLabel: '理論',
    color: '#2563EB',
    bgSoft: 'bg-blue-50',
    textAccent: 'text-blue-700',
    barClass: 'bg-blue-600',
  },
  inorganic: {
    code: '§2',
    label: '無機化学',
    shortLabel: '無機',
    color: '#0891B2',
    bgSoft: 'bg-cyan-50',
    textAccent: 'text-cyan-700',
    barClass: 'bg-cyan-600',
  },
  organic: {
    code: '§3',
    label: '有機化学',
    shortLabel: '有機',
    color: '#10B981',
    bgSoft: 'bg-emerald-50',
    textAccent: 'text-emerald-700',
    barClass: 'bg-emerald-600',
  },
};

const CHAPTERS: ChapterDef[] = [
  // §1 理論化学 (1-144)
  { id: 1, subject: 'theory', title: '物質の構成粒子', start: 1, end: 14 },
  { id: 2, subject: 'theory', title: '物質量と化学反応式', start: 15, end: 31 },
  { id: 3, subject: 'theory', title: '化学結合と結晶', start: 32, end: 46 },
  { id: 4, subject: 'theory', title: '物質の三態・気体の法則', start: 47, end: 63 },
  { id: 5, subject: 'theory', title: '溶液', start: 64, end: 79 },
  { id: 6, subject: 'theory', title: '化学反応とエネルギー', start: 80, end: 91 },
  { id: 7, subject: 'theory', title: '反応の速さと化学平衡', start: 92, end: 107 },
  { id: 8, subject: 'theory', title: '酸と塩基の反応', start: 108, end: 126 },
  { id: 9, subject: 'theory', title: '酸化・還元と電池・電気分解', start: 127, end: 144 },
  // §2 無機化学 (145-186)
  { id: 10, subject: 'inorganic', title: '非金属元素', start: 145, end: 161 },
  { id: 11, subject: 'inorganic', title: '金属元素', start: 162, end: 174 },
  { id: 12, subject: 'inorganic', title: '無機物質の性質・反応', start: 175, end: 186 },
  // §3 有機化学 (187-270)
  { id: 13, subject: 'organic', title: '脂肪族化合物', start: 187, end: 200 },
  { id: 14, subject: 'organic', title: '芳香族化合物', start: 201, end: 211 },
  { id: 15, subject: 'organic', title: '有機化合物の構造と性質・反応', start: 212, end: 232 },
  { id: 16, subject: 'organic', title: '天然高分子化合物', start: 233, end: 244 },
  { id: 17, subject: 'organic', title: '合成高分子化合物', start: 245, end: 256 },
  { id: 18, subject: 'organic', title: '巻末補充問題', start: 257, end: 270 },
];

// Generate all 270 independent problem definitions deterministically
const PROBLEMS: ProblemDef[] = [];
const PROBLEM_MAP: Record<number, ProblemDef> = {};
const CHAPTER_MAP: Record<number, ChapterDef> = {};

CHAPTERS.forEach((ch) => {
  CHAPTER_MAP[ch.id] = ch;
  for (let num = ch.start; num <= ch.end; num++) {
    const p: ProblemDef = { id: num, chapterId: ch.id, subject: ch.subject };
    PROBLEMS.push(p);
    PROBLEM_MAP[num] = p;
  }
});

const TOTAL_PROBLEMS = 270;
const STORAGE_KEY = 'chemistry_quest_v1';

const STATUS_CONFIG: Record<
  ProblemStatus,
  {
    label: string;
    shortLabel: string;
    cellClass: string;
    badgeClass: string;
    dotClass: string;
    swatchColor: string;
  }
> = {
  unstarted: {
    label: '未着手',
    shortLabel: '未着手',
    cellClass: 'bg-white text-slate-700 hover:bg-slate-50',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-300',
    swatchColor: '#FFFFFF',
  },
  in_progress: {
    label: '挑戦中',
    shortLabel: '挑戦中',
    cellClass: 'bg-blue-100 text-blue-900 hover:bg-blue-200/80',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    dotClass: 'bg-blue-500',
    swatchColor: '#DBEAFE',
  },
  correct: {
    label: '完了・正解',
    shortLabel: '正解',
    cellClass: 'bg-emerald-200 text-emerald-950 hover:bg-emerald-300/80',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    dotClass: 'bg-emerald-500',
    swatchColor: '#A7F3D0',
  },
  incorrect: {
    label: '完了・不正解',
    shortLabel: '不正解',
    cellClass: 'bg-red-200 text-red-950 hover:bg-red-300/80',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    dotClass: 'bg-red-500',
    swatchColor: '#FECACA',
  },
  review: {
    label: '要復習',
    shortLabel: '要復習',
    cellClass: 'bg-orange-200 text-orange-950 hover:bg-orange-300/80',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-300',
    dotClass: 'bg-orange-500',
    swatchColor: '#FED7AA',
  },
};

const STATUS_ORDER: ProblemStatus[] = [
  'correct',
  'incorrect',
  'review',
  'in_progress',
  'unstarted',
];

// ============================================================================
// 3. HELPER UTILITIES
// ============================================================================

const formatLocalDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getTodayLocalStr = (): string => formatLocalDate(new Date());

const shiftLocalDate = (dateStr: string, deltaDays: number): string => {
  const parts = dateStr.split('-').map(Number);
  const d =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  d.setDate(d.getDate() + deltaDays);
  return formatLocalDate(d);
};

const buildLocalTimestampForDate = (dateStr: string): string => {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${dateStr}T${hh}:${mm}:${ss}`;
};

const formatDateTime = (iso: string | null): string => {
  if (!iso) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso.replace(/-/g, '/');
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10).replace(/-/g, '/');
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}/${m}/${day} ${hh}:${mm}`;
};

const recomputeRoundsMetadata = (
  rounds: Round[],
  roundProgress: Record<string, Record<number, RoundProblemState>>,
  historyLogs: HistoryLog[]
): Round[] => {
  return rounds.map((r) => {
    const prog = roundProgress[r.id];
    const stats = computeRoundStats(prog);
    const roundLogs = historyLogs.filter((l) => l.roundId === r.id && l.nextStatus !== 'unstarted');
    const logDates = roundLogs.map((l) => l.dateStr).filter(Boolean).sort();
    const progDates = prog
      ? Object.values(prog)
          .map((p) => p.studyDate)
          .filter((d): d is string => Boolean(d))
          .sort()
      : [];
    const allDates = [...logDates, ...progDates].sort();
    const oldest = allDates.length > 0 ? allDates[0] : null;
    const latest = allDates.length > 0 ? allDates[allDates.length - 1] : null;

    return {
      ...r,
      startedAt: oldest,
      completedAt: stats.completed === TOTAL_PROBLEMS ? latest || getTodayLocalStr() : null,
    };
  });
};

const createUid = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const isCompletedStatus = (s: ProblemStatus): boolean =>
  s === 'correct' || s === 'incorrect';

const createEmptyRoundProgress = (): Record<number, RoundProblemState> => {
  const map: Record<number, RoundProblemState> = {};
  for (let i = 1; i <= TOTAL_PROBLEMS; i++) {
    map[i] = {
      status: 'unstarted',
      studyDate: null,
      lastStudiedAt: null,
      reviewCount: 0,
    };
  }
  return map;
};

const createInitialAppData = (): AppData => {
  const now = new Date().toISOString();
  const firstRoundId = 'round-1';
  const meta: Record<number, ProblemMeta> = {};
  for (let i = 1; i <= TOTAL_PROBLEMS; i++) {
    meta[i] = { difficulty: 0, memo: '' };
  }
  return {
    schemaVersion: 1,
    updatedAt: now,
    activeRoundId: firstRoundId,
    rounds: [
      {
        id: firstRoundId,
        name: '1周目',
        createdAt: now,
        startedAt: null,
        completedAt: null,
      },
    ],
    problemMeta: meta,
    roundProgress: {
      [firstRoundId]: createEmptyRoundProgress(),
    },
    historyLogs: [],
    reviewEvents: [],
    unlockedAchievements: {},
  };
};

// ============================================================================
// 4. DETERMINISTIC METRICS, DP ENGINE & ACHIEVEMENTS
// ============================================================================

interface RoundStats {
  total: number;
  completed: number;
  unstarted: number;
  inProgress: number;
  correct: number;
  incorrect: number;
  review: number;
  progressRate: number;
  accuracyRate: number;
  subjectStats: Record<
    SubjectKey,
    { total: number; completed: number; correct: number; incorrect: number; progressRate: number; accuracyRate: number }
  >;
  chapterStats: Record<
    number,
    { total: number; completed: number; correct: number; incorrect: number; review: number; progressRate: number }
  >;
}

const computeRoundStats = (
  progress: Record<number, RoundProblemState> | undefined
): RoundStats => {
  let completed = 0;
  let unstarted = 0;
  let inProgress = 0;
  let correct = 0;
  let incorrect = 0;
  let review = 0;

  const subjectStats: RoundStats['subjectStats'] = {
    theory: { total: 0, completed: 0, correct: 0, incorrect: 0, progressRate: 0, accuracyRate: 0 },
    inorganic: { total: 0, completed: 0, correct: 0, incorrect: 0, progressRate: 0, accuracyRate: 0 },
    organic: { total: 0, completed: 0, correct: 0, incorrect: 0, progressRate: 0, accuracyRate: 0 },
  };

  const chapterStats: RoundStats['chapterStats'] = {};
  CHAPTERS.forEach((ch) => {
    chapterStats[ch.id] = {
      total: ch.end - ch.start + 1,
      completed: 0,
      correct: 0,
      incorrect: 0,
      review: 0,
      progressRate: 0,
    };
  });

  for (let i = 1; i <= TOTAL_PROBLEMS; i++) {
    const def = PROBLEM_MAP[i];
    const st: ProblemStatus = progress?.[i]?.status || 'unstarted';
    subjectStats[def.subject].total += 1;

    if (st === 'unstarted') unstarted += 1;
    else if (st === 'in_progress') inProgress += 1;
    else if (st === 'review') {
      review += 1;
      chapterStats[def.chapterId].review += 1;
    } else if (st === 'correct') {
      correct += 1;
      completed += 1;
      subjectStats[def.subject].completed += 1;
      subjectStats[def.subject].correct += 1;
      chapterStats[def.chapterId].completed += 1;
      chapterStats[def.chapterId].correct += 1;
    } else if (st === 'incorrect') {
      incorrect += 1;
      completed += 1;
      subjectStats[def.subject].completed += 1;
      subjectStats[def.subject].incorrect += 1;
      chapterStats[def.chapterId].completed += 1;
      chapterStats[def.chapterId].incorrect += 1;
    }
  }

  (['theory', 'inorganic', 'organic'] as SubjectKey[]).forEach((k) => {
    const s = subjectStats[k];
    s.progressRate = s.total > 0 ? (s.completed / s.total) * 100 : 0;
    s.accuracyRate = s.completed > 0 ? (s.correct / s.completed) * 100 : 0;
  });

  CHAPTERS.forEach((ch) => {
    const c = chapterStats[ch.id];
    c.progressRate = c.total > 0 ? (c.completed / c.total) * 100 : 0;
  });

  return {
    total: TOTAL_PROBLEMS,
    completed,
    unstarted,
    inProgress,
    correct,
    incorrect,
    review,
    progressRate: (completed / TOTAL_PROBLEMS) * 100,
    accuracyRate: completed > 0 ? (correct / completed) * 100 : 0,
    subjectStats,
    chapterStats,
  };
};

interface CityStage {
  name: 'Village' | 'Town' | 'City' | 'Metropolis' | 'Megacity';
  jpLabel: string;
  minDp: number;
  nextDp: number | null;
  levelIndex: number;
  description: string;
}

const CITY_STAGES: CityStage[] = [
  {
    name: 'Village',
    jpLabel: '研究村',
    minDp: 0,
    nextDp: 100,
    levelIndex: 1,
    description: '小さな化学研究室から都市の歩みが始まります。',
  },
  {
    name: 'Town',
    jpLabel: '学園都市（町）',
    minDp: 100,
    nextDp: 300,
    levelIndex: 2,
    description: '基礎研究所や素材ラボが建ち並び、研究者が集まり始めました。',
  },
  {
    name: 'City',
    jpLabel: '科学都市',
    minDp: 300,
    nextDp: 700,
    levelIndex: 3,
    description: '理論・無機・有機の3研究区画が連携し、交通網が整備されました。',
  },
  {
    name: 'Metropolis',
    jpLabel: '先端学術都市',
    minDp: 700,
    nextDp: 1300,
    levelIndex: 4,
    description: '高層研究棟とモノレール網を擁する国際的な科学拠点へ成長。',
  },
  {
    name: 'Megacity',
    jpLabel: '未来科学メガシティ',
    minDp: 1300,
    nextDp: null,
    levelIndex: 5,
    description: '全分野の叡智が結集した最高峰のサイエンス・メガシティ。',
  },
];

interface DPBreakdown {
  problemCompletedCount: number;
  problemDP: number;
  reviewEventCount: number;
  reviewDP: number;
  chapterCompletedCount: number;
  chapterDP: number;
  fullBookCompletedCount: number;
  fullBookDP: number;
  totalDP: number;
  stage: CityStage;
  subjectCompletedTotals: Record<SubjectKey, number>;
}

const computeDPBreakdown = (data: AppData): DPBreakdown => {
  let problemCompletedCount = 0;
  let chapterCompletedCount = 0;
  let fullBookCompletedCount = 0;
  const subjectCompletedTotals: Record<SubjectKey, number> = {
    theory: 0,
    inorganic: 0,
    organic: 0,
  };

  data.rounds.forEach((round) => {
    const stats = computeRoundStats(data.roundProgress[round.id]);
    problemCompletedCount += stats.completed;
    subjectCompletedTotals.theory += stats.subjectStats.theory.completed;
    subjectCompletedTotals.inorganic += stats.subjectStats.inorganic.completed;
    subjectCompletedTotals.organic += stats.subjectStats.organic.completed;

    CHAPTERS.forEach((ch) => {
      if (stats.chapterStats[ch.id].completed === stats.chapterStats[ch.id].total) {
        chapterCompletedCount += 1;
      }
    });

    if (stats.completed === TOTAL_PROBLEMS) {
      fullBookCompletedCount += 1;
    }
  });

  const reviewEventCount = data.reviewEvents.length;
  const problemDP = problemCompletedCount * 2;
  const reviewDP = reviewEventCount * 3;
  const chapterDP = chapterCompletedCount * 20;
  const fullBookDP = fullBookCompletedCount * 200;
  const totalDP = problemDP + reviewDP + chapterDP + fullBookDP;

  let stage = CITY_STAGES[0];
  for (const s of CITY_STAGES) {
    if (totalDP >= s.minDp) stage = s;
  }

  return {
    problemCompletedCount,
    problemDP,
    reviewEventCount,
    reviewDP,
    chapterCompletedCount,
    chapterDP,
    fullBookCompletedCount,
    fullBookDP,
    totalDP,
    stage,
    subjectCompletedTotals,
  };
};

interface AchievementDef {
  id: string;
  title: string;
  subtitle: string;
  category: 'progress' | 'subject' | 'mastery' | 'city';
  evaluate: (data: AppData, dp: DPBreakdown) => { unlocked: boolean; current: number; target: number };
}

const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_problem',
    title: 'First Problem',
    subtitle: '初めて問題を1問完了する',
    category: 'progress',
    evaluate: (data) => {
      const maxCompleted = Math.max(
        0,
        ...data.rounds.map((r) => computeRoundStats(data.roundProgress[r.id]).completed)
      );
      return { unlocked: maxCompleted >= 1, current: Math.min(maxCompleted, 1), target: 1 };
    },
  },
  {
    id: 'warming_up',
    title: 'Warming Up',
    subtitle: '1周の中で30問を完了する',
    category: 'progress',
    evaluate: (data) => {
      const maxCompleted = Math.max(
        0,
        ...data.rounds.map((r) => computeRoundStats(data.roundProgress[r.id]).completed)
      );
      return { unlocked: maxCompleted >= 30, current: Math.min(maxCompleted, 30), target: 30 };
    },
  },
  {
    id: '100_problems',
    title: '100 Problems',
    subtitle: '1周の中で100問を完了する',
    category: 'progress',
    evaluate: (data) => {
      const maxCompleted = Math.max(
        0,
        ...data.rounds.map((r) => computeRoundStats(data.roundProgress[r.id]).completed)
      );
      return { unlocked: maxCompleted >= 100, current: Math.min(maxCompleted, 100), target: 100 };
    },
  },
  {
    id: 'halfway',
    title: 'Halfway',
    subtitle: '全270問の折り返し（135問）を完了する',
    category: 'progress',
    evaluate: (data) => {
      const maxCompleted = Math.max(
        0,
        ...data.rounds.map((r) => computeRoundStats(data.roundProgress[r.id]).completed)
      );
      return { unlocked: maxCompleted >= 135, current: Math.min(maxCompleted, 135), target: 135 };
    },
  },
  {
    id: 'book_master',
    title: 'Book Master',
    subtitle: '全270問を完全攻略する',
    category: 'progress',
    evaluate: (data) => {
      const maxCompleted = Math.max(
        0,
        ...data.rounds.map((r) => computeRoundStats(data.roundProgress[r.id]).completed)
      );
      return { unlocked: maxCompleted >= 270, current: Math.min(maxCompleted, 270), target: 270 };
    },
  },
  {
    id: 'theory_master',
    title: 'Theory Master',
    subtitle: '理論化学（全144問）を完全攻略する',
    category: 'subject',
    evaluate: (data) => {
      const maxVal = Math.max(
        0,
        ...data.rounds.map((r) => computeRoundStats(data.roundProgress[r.id]).subjectStats.theory.completed)
      );
      return { unlocked: maxVal >= 144, current: Math.min(maxVal, 144), target: 144 };
    },
  },
  {
    id: 'inorganic_master',
    title: 'Inorganic Master',
    subtitle: '無機化学（全42問）を完全攻略する',
    category: 'subject',
    evaluate: (data) => {
      const maxVal = Math.max(
        0,
        ...data.rounds.map((r) => computeRoundStats(data.roundProgress[r.id]).subjectStats.inorganic.completed)
      );
      return { unlocked: maxVal >= 42, current: Math.min(maxVal, 42), target: 42 };
    },
  },
  {
    id: 'organic_master',
    title: 'Organic Master',
    subtitle: '有機化学（全84問）を完全攻略する',
    category: 'subject',
    evaluate: (data) => {
      const maxVal = Math.max(
        0,
        ...data.rounds.map((r) => computeRoundStats(data.roundProgress[r.id]).subjectStats.organic.completed)
      );
      return { unlocked: maxVal >= 84, current: Math.min(maxVal, 84), target: 84 };
    },
  },
  {
    id: 'review_master',
    title: 'Review Master',
    subtitle: '復習完了を累計10回達成する',
    category: 'mastery',
    evaluate: (data) => {
      const count = data.reviewEvents.length;
      return { unlocked: count >= 10, current: Math.min(count, 10), target: 10 };
    },
  },
  {
    id: 'accuracy_specialist',
    title: 'Accuracy Specialist',
    subtitle: '50問以上完了かつ正答率85%以上を達成',
    category: 'mastery',
    evaluate: (data) => {
      let bestQualified = false;
      let maxCompleted = 0;
      data.rounds.forEach((r) => {
        const s = computeRoundStats(data.roundProgress[r.id]);
        if (s.completed > maxCompleted) maxCompleted = s.completed;
        if (s.completed >= 50 && s.accuracyRate >= 85) bestQualified = true;
      });
      return { unlocked: bestQualified, current: bestQualified ? 1 : 0, target: 1 };
    },
  },
  {
    id: 'multi_lap',
    title: 'Multi-Lap Challenger',
    subtitle: '2周目以降で学習記録を残す',
    category: 'mastery',
    evaluate: (data) => {
      const hasSecondLap = data.rounds.slice(1).some((r) => {
        const s = computeRoundStats(data.roundProgress[r.id]);
        return s.completed > 0 || s.inProgress > 0 || s.review > 0;
      });
      return { unlocked: hasSecondLap, current: hasSecondLap ? 1 : 0, target: 1 };
    },
  },
  {
    id: 'megacity_architect',
    title: 'Megacity Architect',
    subtitle: '科学都市をMegacity（1300 DP）へ発展させる',
    category: 'city',
    evaluate: (_data, dp) => {
      return { unlocked: dp.totalDP >= 1300, current: Math.min(dp.totalDP, 1300), target: 1300 };
    },
  },
];

// ============================================================================
// 5. DEMO DATA GENERATOR (Optional, triggered only from Settings)
// ============================================================================

const generateDemoData = (): AppData => {
  const base = createInitialAppData();
  const round1 = base.rounds[0];
  const progress1 = base.roundProgress[round1.id];
  const logs: HistoryLog[] = [];
  const reviewEvents: ReviewEvent[] = [];

  const today = new Date();
  const getPastDateStr = (daysAgo: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - daysAgo);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  };

  // Populate realistic progress across Theory (Ch 1-5), Inorganic (Ch 10), Organic (Ch 13)
  const sampleRanges: Array<{ start: number; end: number; daysOffset: number }> = [
    { start: 1, end: 63, daysOffset: 35 },
    { start: 64, end: 79, daysOffset: 14 },
    { start: 145, end: 161, daysOffset: 10 },
    { start: 187, end: 200, daysOffset: 5 },
  ];

  let idx = 0;
  sampleRanges.forEach((range) => {
    for (let id = range.start; id <= range.end; id++) {
      idx++;
      const daysAgo = Math.max(0, range.daysOffset - Math.floor((id - range.start) / 3));
      const dateStr = getPastDateStr(daysAgo);
      const iso = `${dateStr}T19:${String((idx * 7) % 60).padStart(2, '0')}:00.000Z`;
      let status: ProblemStatus = 'correct';
      if (idx % 9 === 0) status = 'review';
      else if (idx % 7 === 0) status = 'incorrect';
      else if (id === 79 || id === 200) status = 'in_progress';

      progress1[id] = {
        status,
        studyDate: dateStr,
        lastStudiedAt: iso,
        reviewCount: idx % 11 === 0 ? 1 : 0,
      };

      logs.push({
        id: createUid(),
        roundId: round1.id,
        problemId: id,
        prevStatus: 'unstarted',
        nextStatus: status,
        type: 'status',
        timestamp: iso,
        dateStr,
      });

      if (idx % 11 === 0) {
        const revDate = getPastDateStr(Math.max(0, daysAgo - 2));
        const revIso = `${revDate}T21:15:00.000Z`;
        reviewEvents.push({
          id: createUid(),
          roundId: round1.id,
          problemId: id,
          timestamp: revIso,
          dateStr: revDate,
        });
        logs.push({
          id: createUid(),
          roundId: round1.id,
          problemId: id,
          prevStatus: 'review',
          nextStatus: 'correct',
          type: 'review',
          timestamp: revIso,
          dateStr: revDate,
          note: '復習完了',
        });
      }

      if (idx % 6 === 0) {
        base.problemMeta[id] = {
          difficulty: ((idx % 5) + 1) as 1 | 2 | 3 | 4 | 5,
          memo:
            id <= 144
              ? '有効数字と単位変換に注意。平衡定数の立式を再確認。'
              : id <= 186
              ? '沈殿の色と錯イオンの配位数をセットで暗記する。'
              : '構造異性体の数え上げと官能基の検出反応を整理。',
        };
      }
    }
  });

  round1.startedAt = getPastDateStr(35);
  base.historyLogs = logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  base.reviewEvents = reviewEvents;
  base.updatedAt = new Date().toISOString();
  return base;
};

// ============================================================================
// 6. MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  // Load persisted state safely
  const [data, setData] = useState<AppData>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppData;
        if (parsed && parsed.schemaVersion && parsed.rounds && parsed.roundProgress) {
          return parsed;
        }
      }
    } catch {
      // Fallback to clean initial state
    }
    return createInitialAppData();
  });

  const [activePage, setActivePage] = useState<PageKey>('tracker');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [saveIndicator, setSaveIndicator] = useState<'saved' | 'saving'>('saved');
  const [recordDate, setRecordDate] = useState<string>(() => getTodayLocalStr());

  // Undo stack (up to 25 snapshots)
  const [undoStack, setUndoStack] = useState<AppData[]>([]);

  // Problem Detail Slide-Over Panel
  const [detailProblemId, setDetailProblemId] = useState<number | null>(null);

  // Toast notification (for achievements & actions)
  const [toast, setToast] = useState<{ title: string; message: string; type?: 'info' | 'achievement' } | null>(
    null
  );
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (title: string, message: string, type: 'info' | 'achievement' = 'info') => {
      setToast({ title, message, type });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
    },
    []
  );

  // Persist to localStorage on every change
  useEffect(() => {
    setSaveIndicator('saving');
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors gracefully
    }
    const t = window.setTimeout(() => setSaveIndicator('saved'), 250);
    return () => window.clearTimeout(t);
  }, [data]);

  // Derived metrics
  const activeRound = useMemo(
    () => data.rounds.find((r) => r.id === data.activeRoundId) || data.rounds[0],
    [data.rounds, data.activeRoundId]
  );

  const activeProgress = useMemo(
    () => data.roundProgress[activeRound.id] || createEmptyRoundProgress(),
    [data.roundProgress, activeRound.id]
  );

  const activeStats = useMemo(() => computeRoundStats(activeProgress), [activeProgress]);
  const dpBreakdown = useMemo(() => computeDPBreakdown(data), [data]);

  // Check & unlock new achievements automatically
  useEffect(() => {
    const newlyUnlocked: AchievementDef[] = [];
    ACHIEVEMENTS.forEach((ach) => {
      if (!data.unlockedAchievements[ach.id]) {
        const res = ach.evaluate(data, dpBreakdown);
        if (res.unlocked) newlyUnlocked.push(ach);
      }
    });
    if (newlyUnlocked.length > 0) {
      const now = new Date().toISOString();
      setData((prev) => {
        const nextAch = { ...prev.unlockedAchievements };
        newlyUnlocked.forEach((a) => {
          if (!nextAch[a.id]) nextAch[a.id] = now;
        });
        return { ...prev, unlockedAchievements: nextAch };
      });
      showToast('実績解除！', `${newlyUnlocked[0].title} — ${newlyUnlocked[0].subtitle}`, 'achievement');
    }
  }, [data, dpBreakdown, showToast]);

  // Push undo snapshot helper
  const commitData = useCallback((updater: (prev: AppData) => AppData, recordUndo = true) => {
    setData((prev) => {
      if (recordUndo) {
        setUndoStack((stack) => [...stack.slice(-24), prev]);
      }
      const next = updater(prev);
      return { ...next, updatedAt: new Date().toISOString() };
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setData(previous);
      showToast('元に戻しました', '直前の操作を取り消しました。');
      return stack.slice(0, -1);
    });
  }, [showToast]);

  // Keyboard shortcut Ctrl/Cmd + Z for Undo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (undoStack.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, undoStack.length]);

  // Update status of one or multiple problems in active round
  const updateProblemsStatus = useCallback(
    (problemIds: number[], nextStatus: ProblemStatus, targetDate?: string, note?: string) => {
      if (problemIds.length === 0) return;
      const effectiveDate = targetDate || recordDate || getTodayLocalStr();
      const timestamp = buildLocalTimestampForDate(effectiveDate);

      commitData((prev) => {
        const roundId = prev.activeRoundId;
        const currentRoundProg = { ...(prev.roundProgress[roundId] || createEmptyRoundProgress()) };
        const newLogs: HistoryLog[] = [];

        problemIds.forEach((pid) => {
          const existing = currentRoundProg[pid] || {
            status: 'unstarted' as ProblemStatus,
            studyDate: null,
            lastStudiedAt: null,
            reviewCount: 0,
          };
          if (existing.status === nextStatus && existing.studyDate === effectiveDate) return;

          currentRoundProg[pid] = {
            ...existing,
            status: nextStatus,
            studyDate: nextStatus === 'unstarted' ? null : effectiveDate,
            lastStudiedAt: nextStatus === 'unstarted' ? null : timestamp,
          };

          newLogs.push({
            id: createUid(),
            roundId,
            problemId: pid,
            prevStatus: existing.status,
            nextStatus,
            type: 'status',
            timestamp,
            dateStr: effectiveDate,
            note,
          });
        });

        if (newLogs.length === 0) return prev;

        const nextRoundProgress = {
          ...prev.roundProgress,
          [roundId]: currentRoundProg,
        };
        const nextHistoryLogs = [...newLogs, ...prev.historyLogs].sort(
          (a, b) => b.dateStr.localeCompare(a.dateStr) || b.timestamp.localeCompare(a.timestamp)
        );
        const nextRounds = recomputeRoundsMetadata(prev.rounds, nextRoundProgress, nextHistoryLogs);

        return {
          ...prev,
          rounds: nextRounds,
          roundProgress: nextRoundProgress,
          historyLogs: nextHistoryLogs,
        };
      });
    },
    [commitData, recordDate]
  );

  // Sync studyDate changes for one or multiple problems without creating today-dated logs
  const updateProblemsStudyDate = useCallback(
    (problemIds: number[], newDate: string) => {
      if (problemIds.length === 0 || !newDate) return;
      const timestamp = buildLocalTimestampForDate(newDate);

      commitData((prev) => {
        const roundId = prev.activeRoundId;
        const currentRoundProg = { ...(prev.roundProgress[roundId] || createEmptyRoundProgress()) };
        let nextHistoryLogs = [...prev.historyLogs];
        let nextReviewEvents = [...prev.reviewEvents];

        problemIds.forEach((pid) => {
          const existing = currentRoundProg[pid] || {
            status: 'unstarted' as ProblemStatus,
            studyDate: null,
            lastStudiedAt: null,
            reviewCount: 0,
          };
          const oldDate = existing.studyDate;

          currentRoundProg[pid] = {
            ...existing,
            studyDate: newDate,
            lastStudiedAt: timestamp,
          };

          // Find matching logs for this problemId & roundId
          const matchingIndices: number[] = [];
          const oldDateIndices: number[] = [];
          nextHistoryLogs.forEach((log, idx) => {
            if (log.problemId === pid && log.roundId === roundId) {
              matchingIndices.push(idx);
              if (oldDate && log.dateStr === oldDate) {
                oldDateIndices.push(idx);
              }
            }
          });

          if (oldDateIndices.length > 0) {
            oldDateIndices.forEach((idx) => {
              nextHistoryLogs[idx] = {
                ...nextHistoryLogs[idx],
                dateStr: newDate,
                timestamp,
              };
            });
          } else if (matchingIndices.length > 0) {
            const latestIdx = matchingIndices[0];
            nextHistoryLogs[latestIdx] = {
              ...nextHistoryLogs[latestIdx],
              dateStr: newDate,
              timestamp,
            };
          } else if (existing.status !== 'unstarted') {
            nextHistoryLogs.unshift({
              id: createUid(),
              roundId,
              problemId: pid,
              prevStatus: 'unstarted',
              nextStatus: existing.status,
              type: 'status',
              timestamp,
              dateStr: newDate,
              note: '学習日を補完記録',
            });
          }

          // Also sync reviewEvents if oldDate matched
          if (oldDate) {
            nextReviewEvents = nextReviewEvents.map((ev) =>
              ev.problemId === pid && ev.roundId === roundId && ev.dateStr === oldDate
                ? { ...ev, dateStr: newDate, timestamp }
                : ev
            );
          }
        });

        nextHistoryLogs.sort(
          (a, b) => b.dateStr.localeCompare(a.dateStr) || b.timestamp.localeCompare(a.timestamp)
        );
        const nextRoundProgress = {
          ...prev.roundProgress,
          [roundId]: currentRoundProg,
        };
        const nextRounds = recomputeRoundsMetadata(prev.rounds, nextRoundProgress, nextHistoryLogs);

        return {
          ...prev,
          rounds: nextRounds,
          roundProgress: nextRoundProgress,
          historyLogs: nextHistoryLogs,
          reviewEvents: nextReviewEvents,
        };
      });

      showToast(
        '学習日を変更しました',
        `${problemIds.length === 1 ? `問題 ${problemIds[0]}` : `${problemIds.length}問`} の学習日を ${newDate} に変更しました（統計にも反映済み）`
      );
    },
    [commitData, showToast]
  );

  // Edit a single HistoryLog's date directly and resync problem's studyDate
  const updateHistoryLogDate = useCallback(
    (logId: string, newDate: string) => {
      if (!newDate) return;
      const timestamp = buildLocalTimestampForDate(newDate);

      commitData((prev) => {
        const target = prev.historyLogs.find((l) => l.id === logId);
        if (!target || target.dateStr === newDate) return prev;

        const nextHistoryLogs = prev.historyLogs
          .map((l) => (l.id === logId ? { ...l, dateStr: newDate, timestamp } : l))
          .sort(
            (a, b) => b.dateStr.localeCompare(a.dateStr) || b.timestamp.localeCompare(a.timestamp)
          );

        // Resync problem's studyDate from the max date of all logs for (problemId, roundId)
        const sameLogs = nextHistoryLogs.filter(
          (l) =>
            l.problemId === target.problemId &&
            l.roundId === target.roundId &&
            l.nextStatus !== 'unstarted'
        );
        const maxDate =
          sameLogs.length > 0
            ? sameLogs.reduce((acc, cur) => (cur.dateStr > acc ? cur.dateStr : acc), sameLogs[0].dateStr)
            : newDate;

        const roundProg = {
          ...(prev.roundProgress[target.roundId] || createEmptyRoundProgress()),
        };
        const existing = roundProg[target.problemId];
        if (existing) {
          roundProg[target.problemId] = {
            ...existing,
            studyDate: maxDate,
            lastStudiedAt: buildLocalTimestampForDate(maxDate),
          };
        }

        const nextRoundProgress = {
          ...prev.roundProgress,
          [target.roundId]: roundProg,
        };
        const nextRounds = recomputeRoundsMetadata(prev.rounds, nextRoundProgress, nextHistoryLogs);

        return {
          ...prev,
          rounds: nextRounds,
          roundProgress: nextRoundProgress,
          historyLogs: nextHistoryLogs,
        };
      });

      showToast('履歴の日付を更新', `学習日を ${newDate} に変更しました（統計にも反映済み）`);
    },
    [commitData, showToast]
  );

  // Complete a review event (+3 DP, increments reviewCount, optionally marks correct)
  const completeReview = useCallback(
    (problemId: number, markCorrect = true, targetDate?: string) => {
      const effectiveDate = targetDate || recordDate || getTodayLocalStr();
      const timestamp = buildLocalTimestampForDate(effectiveDate);

      commitData((prev) => {
        const roundId = prev.activeRoundId;
        const currentRoundProg = { ...(prev.roundProgress[roundId] || createEmptyRoundProgress()) };
        const existing = currentRoundProg[problemId] || {
          status: 'review' as ProblemStatus,
          studyDate: effectiveDate,
          lastStudiedAt: timestamp,
          reviewCount: 0,
        };

        const nextStatus: ProblemStatus = markCorrect ? 'correct' : existing.status;

        currentRoundProg[problemId] = {
          ...existing,
          status: nextStatus,
          studyDate: effectiveDate,
          lastStudiedAt: timestamp,
          reviewCount: existing.reviewCount + 1,
        };

        const revEvent: ReviewEvent = {
          id: createUid(),
          roundId,
          problemId,
          timestamp,
          dateStr: effectiveDate,
        };

        const log: HistoryLog = {
          id: createUid(),
          roundId,
          problemId,
          prevStatus: existing.status,
          nextStatus,
          type: 'review',
          timestamp,
          dateStr: effectiveDate,
          note: '復習完了 (+3 DP)',
        };

        const nextRoundProgress = {
          ...prev.roundProgress,
          [roundId]: currentRoundProg,
        };
        const nextHistoryLogs = [log, ...prev.historyLogs].sort(
          (a, b) => b.dateStr.localeCompare(a.dateStr) || b.timestamp.localeCompare(a.timestamp)
        );
        const nextRounds = recomputeRoundsMetadata(prev.rounds, nextRoundProgress, nextHistoryLogs);

        return {
          ...prev,
          rounds: nextRounds,
          roundProgress: nextRoundProgress,
          reviewEvents: [revEvent, ...prev.reviewEvents],
          historyLogs: nextHistoryLogs,
        };
      });

      showToast('復習完了', `問題 ${problemId} の復習を ${effectiveDate} 付で記録しました（+3 DP）`);
    },
    [commitData, recordDate, showToast]
  );

  // Update problem metadata (difficulty, memo)
  const updateProblemDetails = useCallback(
    (problemId: number, updates: { difficulty?: number; memo?: string }) => {
      commitData((prev) => {
        const nextMeta = { ...prev.problemMeta };
        const curMeta = nextMeta[problemId] || { difficulty: 0, memo: '' };
        nextMeta[problemId] = {
          difficulty: updates.difficulty !== undefined ? updates.difficulty : curMeta.difficulty,
          memo: updates.memo !== undefined ? updates.memo : curMeta.memo,
        };

        return {
          ...prev,
          problemMeta: nextMeta,
        };
      }, false);
    },
    [commitData]
  );

  // Add a new round
  const addNewRound = useCallback(() => {
    const nextNum = data.rounds.length + 1;
    const newId = `round-${Date.now().toString(36)}`;
    const now = new Date().toISOString();
    commitData((prev) => ({
      ...prev,
      activeRoundId: newId,
      rounds: [
        ...prev.rounds,
        {
          id: newId,
          name: `${nextNum}周目`,
          createdAt: now,
          startedAt: null,
          completedAt: null,
        },
      ],
      roundProgress: {
        ...prev.roundProgress,
        [newId]: createEmptyRoundProgress(),
      },
    }));
    showToast('新しい周回を追加', `${nextNum}周目に切り替えました。`);
  }, [commitData, data.rounds.length, showToast]);

  // Navigation items
  const navItems: Array<{ key: PageKey; label: string; icon: React.ReactNode; badge?: number }> = [
    { key: 'dashboard', label: 'ダッシュボード', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'tracker', label: '問題トラッカー', icon: <Grid3X3 className="w-4 h-4" /> },
    { key: 'history', label: '学習履歴', icon: <History className="w-4 h-4" /> },
    {
      key: 'review',
      label: '復習問題',
      icon: <RotateCcw className="w-4 h-4" />,
      badge: activeStats.review > 0 ? activeStats.review : undefined,
    },
    { key: 'analytics', label: '学習統計', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'city', label: '科学都市', icon: <Building2 className="w-4 h-4" /> },
    { key: 'achievements', label: '実績・称号', icon: <Trophy className="w-4 h-4" /> },
    { key: 'settings', label: '設定', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div
      className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col lg:flex-row"
      style={{
        fontFamily:
          "'Inter', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', sans-serif",
      }}
    >
      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-slate-200 px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="メニューを開く"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 truncate">
            <div className="w-7 h-7 rounded-md bg-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
              CQ
            </div>
            <span className="font-bold tracking-tight text-slate-900 text-sm truncate">
              CHEMISTRY QUEST
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <select
            value={data.activeRoundId}
            onChange={(e) => setData((p) => ({ ...p, activeRoundId: e.target.value }))}
            className="text-xs font-medium bg-slate-100 border border-slate-200 rounded-md px-2 py-1.5 text-slate-800"
          >
            {data.rounds.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <span className="text-[11px] font-semibold tabular-nums text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-md">
            {activeStats.progressRate.toFixed(1)}%
          </span>
        </div>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full shadow-xl flex flex-col border-r border-slate-200">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
                  CQ
                </div>
                <div>
                  <div className="font-bold text-sm tracking-tight text-slate-900">
                    CHEMISTRY QUEST
                  </div>
                  <div className="text-[10px] text-slate-500">全270問・18章 進捗管理</div>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 border-b border-slate-100">
              <div className="flex items-center gap-1.5">
                <select
                  value={data.activeRoundId}
                  onChange={(e) => setData((p) => ({ ...p, activeRoundId: e.target.value }))}
                  className="flex-1 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-md px-2.5 py-2 text-slate-800"
                >
                  {data.rounds.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={addNewRound}
                  className="p-2 rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200"
                  title="新しい周回を追加"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const active = activePage === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => {
                      setActivePage(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {item.icon}
                      {item.label}
                    </span>
                    {item.badge !== undefined && (
                      <span className="text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-800">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Desktop / Tablet Persistent Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-white border-r border-slate-200 sticky top-0 h-screen shrink-0 transition-all duration-200 ${
          sidebarCollapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="h-14 px-3.5 border-b border-slate-200 flex items-center justify-between">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs tracking-wider shrink-0">
                CQ
              </div>
              <div className="truncate">
                <div className="font-bold text-sm tracking-tight text-slate-900 truncate">
                  CHEMISTRY QUEST
                </div>
                <div className="text-[10px] text-slate-500 font-medium">重問化学 270 Tracker</div>
              </div>
            </div>
          )}
          <button
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 mx-auto"
            title={sidebarCollapsed ? 'サイドバーを展開' : 'サイドバーを折りたたむ'}
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>

        {/* Round Selector */}
        {!sidebarCollapsed && (
          <div className="p-3 border-b border-slate-100 bg-slate-50/60">
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              現在の周回
            </label>
            <div className="flex items-center gap-1.5">
              <select
                value={data.activeRoundId}
                onChange={(e) => setData((p) => ({ ...p, activeRoundId: e.target.value }))}
                className="flex-1 text-xs font-semibold bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              >
                {data.rounds.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <button
                onClick={addNewRound}
                className="p-1.5 rounded-md bg-white border border-slate-200 text-blue-600 hover:bg-blue-50 hover:border-blue-200"
                title="新しい周回を追加"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Nav Links */}
        <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const active = activePage === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setActivePage(item.key)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center ${
                  sidebarCollapsed ? 'justify-center px-0' : 'justify-between px-3'
                } py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
                  active
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  {!sidebarCollapsed && <span>{item.label}</span>}
                </span>
                {!sidebarCollapsed && item.badge !== undefined && (
                  <span className="text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-800">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Status Footer */}
        {!sidebarCollapsed && (
          <div className="p-3 border-t border-slate-200 bg-slate-50/70 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">都市ランク</span>
              <span className="font-semibold text-emerald-700 tabular-nums">
                {dpBreakdown.stage.name} ({dpBreakdown.totalDP} DP)
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-300"
                style={{ width: `${activeStats.progressRate}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span className="tabular-nums">
                完了 {activeStats.completed} / {TOTAL_PROBLEMS}
              </span>
              <span className="flex items-center gap-1 text-emerald-600">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    saveIndicator === 'saved' ? 'bg-emerald-500' : 'bg-amber-400'
                  }`}
                />
                {saveIndicator === 'saved' ? '自動保存済' : '保存中...'}
              </span>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 pb-16 lg:pb-8">
        {activePage === 'tracker' && (
          <ProblemTrackerPage
            data={data}
            activeRound={activeRound}
            activeProgress={activeProgress}
            activeStats={activeStats}
            recordDate={recordDate}
            onChangeRecordDate={setRecordDate}
            canUndo={undoStack.length > 0}
            onUndo={handleUndo}
            onUpdateStatus={updateProblemsStatus}
            onUpdateStudyDate={updateProblemsStudyDate}
            onOpenDetail={setDetailProblemId}
            onChangeRound={(rid) => setData((p) => ({ ...p, activeRoundId: rid }))}
          />
        )}
        {activePage === 'dashboard' && (
          <DashboardPage
            data={data}
            activeRound={activeRound}
            activeStats={activeStats}
            dpBreakdown={dpBreakdown}
            onNavigate={setActivePage}
            onOpenDetail={setDetailProblemId}
            onChangeRound={(rid) => setData((p) => ({ ...p, activeRoundId: rid }))}
          />
        )}
        {activePage === 'history' && (
          <StudyHistoryPage
            data={data}
            onOpenDetail={setDetailProblemId}
            onUpdateLogDate={updateHistoryLogDate}
            onDeleteLog={(logId) => {
              commitData((prev) => {
                const nextLogs = prev.historyLogs.filter((l) => l.id !== logId);
                return {
                  ...prev,
                  historyLogs: nextLogs,
                  rounds: recomputeRoundsMetadata(prev.rounds, prev.roundProgress, nextLogs),
                };
              });
              showToast('履歴を削除', '学習履歴ログを1件削除しました。');
            }}
          />
        )}
        {activePage === 'review' && (
          <ReviewPage
            data={data}
            activeProgress={activeProgress}
            recordDate={recordDate}
            onChangeRecordDate={setRecordDate}
            onCompleteReview={completeReview}
            onOpenDetail={setDetailProblemId}
          />
        )}
        {activePage === 'analytics' && (
          <AnalyticsPage data={data} activeRound={activeRound} activeStats={activeStats} />
        )}
        {activePage === 'city' && (
          <ScienceCityPage data={data} dpBreakdown={dpBreakdown} />
        )}
        {activePage === 'achievements' && (
          <AchievementsPage data={data} dpBreakdown={dpBreakdown} />
        )}
        {activePage === 'settings' && (
          <SettingsPage
            data={data}
            onAddRound={addNewRound}
            onRenameRound={(rid, name) =>
              commitData((prev) => ({
                ...prev,
                rounds: prev.rounds.map((r) => (r.id === rid ? { ...r, name } : r)),
              }))
            }
            onImportData={(imported) => {
              commitData(() => imported);
              showToast('インポート完了', '学習データを正常に読み込みました。');
            }}
            onLoadDemo={() => {
              commitData(() => generateDemoData());
              showToast('デモデータ読込完了', 'サンプルの学習記録を反映しました。');
            }}
            onResetAll={() => {
              commitData(() => createInitialAppData());
              showToast('初期化完了', 'すべての学習データをリセットしました。');
            }}
          />
        )}
      </main>

      {/* Problem Detail Slide-Over Panel */}
      {detailProblemId !== null && (
        <ProblemDetailDrawer
          problemId={detailProblemId}
          data={data}
          activeRound={activeRound}
          problemState={activeProgress[detailProblemId]}
          meta={data.problemMeta[detailProblemId] || { difficulty: 0, memo: '' }}
          recordDate={recordDate}
          onClose={() => setDetailProblemId(null)}
          onUpdateStatus={(st, dt) => updateProblemsStatus([detailProblemId], st, dt)}
          onUpdateStudyDate={(newDate) => updateProblemsStudyDate([detailProblemId], newDate)}
          onUpdateLogDate={updateHistoryLogDate}
          onCompleteReview={() => completeReview(detailProblemId, true, recordDate)}
          onUpdateDetails={(u) => updateProblemDetails(detailProblemId, u)}
          onNavigateProblem={(nextId) => {
            if (nextId >= 1 && nextId <= TOTAL_PROBLEMS) setDetailProblemId(nextId);
          }}
        />
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg border border-slate-700 flex items-start gap-3">
          <div
            className={`mt-0.5 p-1.5 rounded-lg shrink-0 ${
              toast.type === 'achievement' ? 'bg-amber-500/20 text-amber-400' : 'bg-blue-500/20 text-blue-400'
            }`}
          >
            {toast.type === 'achievement' ? (
              <Trophy className="w-4 h-4" />
            ) : (
              <Check className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold">{toast.title}</div>
            <div className="text-xs text-slate-300 mt-0.5">{toast.message}</div>
          </div>
          <button
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 7. PAGE: PROBLEM TRACKER (Faithful Numbers 270-Problem Grid)
// ============================================================================

interface ProblemTrackerProps {
  data: AppData;
  activeRound: Round;
  activeProgress: Record<number, RoundProblemState>;
  activeStats: RoundStats;
  recordDate: string;
  onChangeRecordDate: (dateStr: string) => void;
  canUndo: boolean;
  onUndo: () => void;
  onUpdateStatus: (problemIds: number[], status: ProblemStatus, targetDate?: string) => void;
  onUpdateStudyDate: (problemIds: number[], newDate: string) => void;
  onOpenDetail: (problemId: number) => void;
  onChangeRound: (roundId: string) => void;
}

function ProblemTrackerPage({
  data,
  activeRound,
  activeProgress,
  activeStats,
  recordDate,
  onChangeRecordDate,
  canUndo,
  onUndo,
  onUpdateStatus,
  onUpdateStudyDate,
  onOpenDetail,
  onChangeRound,
}: ProblemTrackerProps) {
  const [mode, setMode] = useState<TrackerMode>('standard');
  const [stampStatus, setStampStatus] = useState<ProblemStatus>('correct');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [popoverProblemId, setPopoverProblemId] = useState<number | null>(null);
  const [popoverDate, setPopoverDate] = useState<string>(recordDate);
  const [batchDate, setBatchDate] = useState<string>(recordDate);
  const [filterStatus, setFilterStatus] = useState<ProblemStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedChapters, setCollapsedChapters] = useState<Record<number, boolean>>({});

  const todayStr = getTodayLocalStr();
  const isPastRecordMode = recordDate !== todayStr;

  useEffect(() => {
    setBatchDate(recordDate);
  }, [recordDate]);

  // Close popover on outside click
  useEffect(() => {
    if (popoverProblemId === null) return;
    const handler = () => setPopoverProblemId(null);
    window.addEventListener('click', handler);
    return () => window.removeEventListener('click', handler);
  }, [popoverProblemId]);

  const toggleSelectId = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectChapter = (ch: ChapterDef) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      let allSelected = true;
      for (let i = ch.start; i <= ch.end; i++) {
        if (!next.has(i)) {
          allSelected = false;
          break;
        }
      }
      for (let i = ch.start; i <= ch.end; i++) {
        if (allSelected) next.delete(i);
        else next.add(i);
      }
      return next;
    });
  };

  const handleCellClick = (e: React.MouseEvent, problemId: number) => {
    e.stopPropagation();
    if (mode === 'stamp') {
      onUpdateStatus([problemId], stampStatus, recordDate);
    } else if (mode === 'batch') {
      toggleSelectId(problemId);
    } else {
      setPopoverProblemId((cur) => {
        if (cur === problemId) return null;
        const existingDate = activeProgress[problemId]?.studyDate;
        setPopoverDate(existingDate || recordDate);
        return problemId;
      });
    }
  };

  const searchNum = searchQuery.trim() ? Number(searchQuery.trim()) : null;

  const renderChapterCard = (ch: ChapterDef) => {
    const chStats = activeStats.chapterStats[ch.id];
    const isCollapsed = !!collapsedChapters[ch.id];
    const count = ch.end - ch.start + 1;
    const totalSlots = Math.ceil(count / 10) * 10;
    const slots: Array<number | null> = [];
    for (let i = 0; i < totalSlots; i++) {
      const num = ch.start + i;
      slots.push(num <= ch.end ? num : null);
    }

    return (
      <div
        key={ch.id}
        className="bg-white border border-slate-200 rounded-md overflow-visible shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
      >
        {/* Chapter Header Bar (Matches Numbers gray header) */}
        <div className="bg-slate-200/90 border-b border-slate-300/80 px-2.5 py-1.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() =>
              setCollapsedChapters((prev) => ({ ...prev, [ch.id]: !prev[ch.id] }))
            }
            className="flex items-center gap-1.5 text-left min-w-0 flex-1"
          >
            <span className="md:hidden text-slate-600">
              {isCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </span>
            <span className="text-xs font-bold text-slate-800 truncate">
              {ch.id} {ch.title}
            </span>
          </button>
          <div className="flex items-center gap-2 shrink-0">
            {mode === 'batch' && (
              <button
                type="button"
                onClick={() => toggleSelectChapter(ch)}
                className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white text-blue-700 border border-blue-200 hover:bg-blue-50"
              >
                章を一括選択
              </button>
            )}
            <span className="text-[11px] font-semibold tabular-nums text-slate-600">
              {chStats.completed}/{chStats.total}
            </span>
          </div>
        </div>

        {/* 10-Column Uniform Problem Grid */}
        <div className={`${isCollapsed ? 'hidden md:grid' : 'grid'} grid-cols-10`}>
          {slots.map((num, idx) => {
            const isLastCol = idx % 10 === 9;
            const isLastRow = idx >= totalSlots - 10;
            const borderCls = `${!isLastCol ? 'border-r' : ''} ${
              !isLastRow ? 'border-b' : ''
            } border-slate-200`;

            if (num === null) {
              return (
                <div
                  key={`empty-${ch.id}-${idx}`}
                  className={`h-9 sm:h-10 bg-slate-50/60 ${borderCls}`}
                />
              );
            }

            const pState = activeProgress[num];
            const status: ProblemStatus = pState?.status || 'unstarted';
            const meta = data.problemMeta[num];
            const hasMeta = !!(meta && (meta.memo.trim() || meta.difficulty > 0));
            const isSelected = selectedIds.has(num);
            const isPopoverOpen = popoverProblemId === num;
            const isSearchMatch = searchNum === num;
            const isDimmed =
              (filterStatus !== 'all' && status !== filterStatus) ||
              (searchNum !== null && searchNum !== num);

            return (
              <div key={num} className={`relative ${borderCls}`}>
                <button
                  type="button"
                  onClick={(e) => handleCellClick(e, num)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setPopoverProblemId(null);
                    onOpenDetail(num);
                  }}
                  title={`問題 ${num} (${STATUS_CONFIG[status].label}${
                    pState?.studyDate ? `・${pState.studyDate}` : ''
                  }) — ダブルクリックで詳細`}
                  className={`w-full h-9 sm:h-10 flex items-center justify-center text-xs sm:text-[13px] font-semibold tabular-nums select-none transition-all relative ${
                    STATUS_CONFIG[status].cellClass
                  } ${isDimmed ? 'opacity-25' : 'opacity-100'} ${
                    isSelected ? 'ring-2 ring-inset ring-blue-600 z-10' : ''
                  } ${isSearchMatch ? 'ring-2 ring-inset ring-amber-500 z-10' : ''}`}
                >
                  <span>{num}</span>
                  {hasMeta && (
                    <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-slate-600/70" />
                  )}
                  {pState && pState.reviewCount > 0 && (
                    <span className="absolute bottom-0.5 right-1 text-[8px] font-bold text-slate-600/80">
                      R{pState.reviewCount}
                    </span>
                  )}
                </button>

                {/* Fast Anchored Status & Date Popover */}
                {isPopoverOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`absolute z-40 top-full mt-1 w-56 bg-white rounded-xl shadow-xl border border-slate-200 p-2 ${
                      idx % 10 >= 5 ? 'right-0' : 'left-0'
                    }`}
                  >
                    <div className="px-1.5 py-1 border-b border-slate-100 flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold text-slate-800 tabular-nums">
                        問題 {num}
                      </span>
                      <span className="text-[10px] text-slate-500">状態・学習日</span>
                    </div>

                    {/* Inline Quick Date Editor inside Popover */}
                    <div className="mb-2 p-1.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-semibold text-slate-500">学習日</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const yest = shiftLocalDate(todayStr, -1);
                              setPopoverDate(yest);
                              if (status !== 'unstarted') onUpdateStudyDate([num], yest);
                            }}
                            className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                          >
                            昨日
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPopoverDate(todayStr);
                              if (status !== 'unstarted') onUpdateStudyDate([num], todayStr);
                            }}
                            className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                          >
                            今日
                          </button>
                        </div>
                      </div>
                      <input
                        type="date"
                        value={popoverDate}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPopoverDate(val);
                          if (val && status !== 'unstarted') {
                            onUpdateStudyDate([num], val);
                          }
                        }}
                        className="w-full text-[11px] font-semibold bg-white border border-slate-200 rounded px-1.5 py-1 text-slate-800 tabular-nums"
                      />
                    </div>

                    <div className="space-y-0.5">
                      {STATUS_ORDER.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            onUpdateStatus([num], st, popoverDate || recordDate);
                            setPopoverProblemId(null);
                          }}
                          className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            status === st
                              ? 'bg-slate-100 text-slate-900 font-semibold'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className={`w-2.5 h-2.5 rounded-full border border-slate-300/60 ${STATUS_CONFIG[st].dotClass}`}
                            />
                            {STATUS_CONFIG[st].label}
                          </span>
                          {status === st && <Check className="w-3.5 h-3.5 text-blue-600" />}
                        </button>
                      ))}
                    </div>
                    <div className="mt-1.5 pt-1.5 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setPopoverProblemId(null);
                          onOpenDetail(num);
                        }}
                        className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        詳細・メモを開く
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const theoryChapters = CHAPTERS.filter((c) => c.subject === 'theory');
  const inorganicChapters = CHAPTERS.filter((c) => c.subject === 'inorganic');
  const organicChapters = CHAPTERS.filter((c) => c.subject === 'organic');

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-5 py-4 sm:py-5 space-y-4">
      {/* Top Toolbar & Command Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
              PROBLEM TRACKER
            </h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200">
              {activeRound.name}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 tabular-nums">
              <span>
                進捗 <strong className="text-blue-700">{activeStats.progressRate.toFixed(1)}%</strong>
              </span>
              <span className="text-slate-300">|</span>
              <span>
                完了 <strong className="text-slate-900">{activeStats.completed}</strong>/270
              </span>
              <span className="text-slate-300 hidden sm:inline">|</span>
              <span className="hidden sm:inline">
                正答率 <strong className="text-emerald-700">{activeStats.accuracyRate.toFixed(0)}%</strong>
              </span>
            </div>

            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
              title="直前の操作を取り消す (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
              元に戻す
            </button>
          </div>
        </div>

        {/* Recording Study Date Selector Bar */}
        <div
          className={`pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5 ${
            isPastRecordMode ? 'bg-amber-50/70 -mx-3.5 px-3.5 py-2.5 border-y border-amber-200/80' : ''
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              記録する学習日:
            </span>
            <input
              type="date"
              value={recordDate}
              onChange={(e) => e.target.value && onChangeRecordDate(e.target.value)}
              className="text-xs font-bold bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onChangeRecordDate(shiftLocalDate(recordDate, -1))}
                className="px-2 py-1.5 rounded-md text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                ◀ 前日
              </button>
              <button
                type="button"
                onClick={() => onChangeRecordDate(shiftLocalDate(recordDate, 1))}
                className="px-2 py-1.5 rounded-md text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                翌日 ▶
              </button>
              <button
                type="button"
                onClick={() => onChangeRecordDate(shiftLocalDate(todayStr, -2))}
                className={`px-2 py-1.5 rounded-md text-[11px] font-semibold border ${
                  recordDate === shiftLocalDate(todayStr, -2)
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                一昨日
              </button>
              <button
                type="button"
                onClick={() => onChangeRecordDate(shiftLocalDate(todayStr, -1))}
                className={`px-2 py-1.5 rounded-md text-[11px] font-semibold border ${
                  recordDate === shiftLocalDate(todayStr, -1)
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                昨日
              </button>
              <button
                type="button"
                onClick={() => onChangeRecordDate(todayStr)}
                className={`px-2 py-1.5 rounded-md text-[11px] font-semibold border ${
                  !isPastRecordMode
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                今日
              </button>
            </div>
          </div>

          {isPastRecordMode && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 tabular-nums">
                過去日記録モード: {recordDate}
              </span>
              <button
                type="button"
                onClick={() => onChangeRecordDate(todayStr)}
                className="text-[11px] font-bold text-blue-700 hover:underline"
              >
                今日に戻す
              </button>
            </div>
          )}
        </div>

        {/* Mode Switcher, Stamp Brush, Filter & Search */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Interaction Mode Tabs */}
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setMode('standard');
                  setSelectedIds(new Set());
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  mode === 'standard'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MousePointerClick className="w-3.5 h-3.5" />
                通常
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('stamp');
                  setPopoverProblemId(null);
                  setSelectedIds(new Set());
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  mode === 'stamp'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Stamp className="w-3.5 h-3.5" />
                連続入力
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('batch');
                  setPopoverProblemId(null);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  mode === 'batch'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                一括選択
              </button>
            </div>

            {/* Stamp Mode Brush Selector */}
            {mode === 'stamp' && (
              <div className="flex flex-wrap items-center gap-1 bg-blue-50/70 border border-blue-200 px-2 py-1 rounded-lg">
                <span className="text-[11px] font-semibold text-blue-800 mr-1">ブラシ:</span>
                {STATUS_ORDER.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStampStatus(st)}
                    className={`px-2 py-1 rounded text-[11px] font-semibold transition-all border ${
                      stampStatus === st
                        ? 'border-slate-900 ring-1 ring-slate-900 shadow-xs'
                        : 'border-slate-200 opacity-75 hover:opacity-100'
                    } ${STATUS_CONFIG[st].cellClass}`}
                  >
                    {STATUS_CONFIG[st].shortLabel}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Search & Status Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                min={1}
                max={270}
                placeholder="問題番号..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-28 sm:w-32 pl-8 pr-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 tabular-nums"
              />
            </div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as ProblemStatus | 'all')}
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 font-medium"
            >
              <option value="all">すべて表示</option>
              {STATUS_ORDER.map((st) => (
                <option key={st} value={st}>
                  {STATUS_CONFIG[st].label}のみ強調
                </option>
              ))}
            </select>
            {data.rounds.length > 1 && (
              <select
                value={data.activeRoundId}
                onChange={(e) => onChangeRound(e.target.value)}
                className="hidden sm:block text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 font-semibold"
              >
                {data.rounds.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Status Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 pt-1">
          {(['unstarted', 'in_progress', 'correct', 'incorrect', 'review'] as ProblemStatus[]).map(
            (st) => (
              <span key={st} className="inline-flex items-center gap-1.5">
                <span
                  className="w-3 h-3 rounded-xs border border-slate-300"
                  style={{ backgroundColor: STATUS_CONFIG[st].swatchColor }}
                />
                <span>{STATUS_CONFIG[st].label}</span>
              </span>
            )
          )}
          <span className="inline-flex items-center gap-1.5 ml-auto text-slate-400">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-600/70" />
            メモ・難易度あり
          </span>
        </div>
      </div>

      {/* Main 2-Column Faithful Spreadsheet Grid (Desktop & iPad/Tablet) / 1-Column (Smartphone) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {/* LEFT COLUMN: §1 理論化学 (Chapters 1-9) */}
        <section className="space-y-2.5">
          <div className="bg-slate-600 text-white px-3 py-2 rounded-md flex items-center justify-between shadow-xs">
            <h2 className="text-sm font-bold tracking-wide">§1 理論化学</h2>
            <span className="text-xs font-semibold tabular-nums text-slate-200">
              {activeStats.subjectStats.theory.completed} / {activeStats.subjectStats.theory.total}{' '}
              ({activeStats.subjectStats.theory.progressRate.toFixed(0)}%)
            </span>
          </div>
          <div className="space-y-2.5">{theoryChapters.map(renderChapterCard)}</div>
        </section>

        {/* RIGHT COLUMN: §2 無機化学 (10-12) + §3 有機化学 (13-18) */}
        <div className="space-y-5">
          <section className="space-y-2.5">
            <div className="bg-slate-600 text-white px-3 py-2 rounded-md flex items-center justify-between shadow-xs">
              <h2 className="text-sm font-bold tracking-wide">§2 無機化学</h2>
              <span className="text-xs font-semibold tabular-nums text-slate-200">
                {activeStats.subjectStats.inorganic.completed} /{' '}
                {activeStats.subjectStats.inorganic.total} (
                {activeStats.subjectStats.inorganic.progressRate.toFixed(0)}%)
              </span>
            </div>
            <div className="space-y-2.5">{inorganicChapters.map(renderChapterCard)}</div>
          </section>

          <section className="space-y-2.5">
            <div className="bg-slate-600 text-white px-3 py-2 rounded-md flex items-center justify-between shadow-xs">
              <h2 className="text-sm font-bold tracking-wide">§3 有機化学</h2>
              <span className="text-xs font-semibold tabular-nums text-slate-200">
                {activeStats.subjectStats.organic.completed} /{' '}
                {activeStats.subjectStats.organic.total} (
                {activeStats.subjectStats.organic.progressRate.toFixed(0)}%)
              </span>
            </div>
            <div className="space-y-2.5">{organicChapters.map(renderChapterCard)}</div>
          </section>
        </div>
      </div>

      {/* Floating Batch Action Bar */}
      {mode === 'batch' && selectedIds.size > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-slate-700 flex flex-wrap items-center gap-2.5 max-w-[95vw]">
          <span className="text-xs font-bold tabular-nums px-2 py-1 rounded-md bg-blue-600">
            {selectedIds.size}問 選択中
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_ORDER.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  onUpdateStatus(Array.from(selectedIds), st, recordDate);
                  setSelectedIds(new Set());
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center gap-1.5"
              >
                <span className={`w-2 h-2 rounded-full ${STATUS_CONFIG[st].dotClass}`} />
                {STATUS_CONFIG[st].shortLabel}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 pl-2 border-l border-slate-700">
            <input
              type="date"
              value={batchDate}
              onChange={(e) => setBatchDate(e.target.value)}
              className="text-xs font-semibold bg-slate-800 border border-slate-600 rounded-lg px-2 py-1 text-white tabular-nums"
            />
            <button
              type="button"
              onClick={() => {
                if (batchDate) {
                  onUpdateStudyDate(Array.from(selectedIds), batchDate);
                  setSelectedIds(new Set());
                }
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              学習日を一括変更
            </button>
          </div>
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            className="text-xs text-slate-400 hover:text-white px-2 py-1"
          >
            解除
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 8. PROBLEM DETAIL SLIDE-OVER PANEL
// ============================================================================

interface ProblemDetailDrawerProps {
  problemId: number;
  data: AppData;
  activeRound: Round;
  problemState: RoundProblemState;
  meta: ProblemMeta;
  recordDate: string;
  onClose: () => void;
  onUpdateStatus: (status: ProblemStatus, targetDate?: string) => void;
  onUpdateStudyDate: (newDate: string) => void;
  onUpdateLogDate: (logId: string, newDate: string) => void;
  onCompleteReview: () => void;
  onUpdateDetails: (updates: { difficulty?: number; memo?: string }) => void;
  onNavigateProblem: (nextId: number) => void;
}

function ProblemDetailDrawer({
  problemId,
  data,
  activeRound,
  problemState,
  meta,
  recordDate,
  onClose,
  onUpdateStatus,
  onUpdateStudyDate,
  onUpdateLogDate,
  onCompleteReview,
  onUpdateDetails,
  onNavigateProblem,
}: ProblemDetailDrawerProps) {
  const def = PROBLEM_MAP[problemId];
  const chapter = CHAPTER_MAP[def.chapterId];
  const subj = SUBJECT_META[def.subject];
  const todayStr = getTodayLocalStr();
  const currentDateVal = problemState.studyDate || recordDate || todayStr;

  const problemLogs = useMemo(
    () => data.historyLogs.filter((l) => l.problemId === problemId),
    [data.historyLogs, problemId]
  );

  const roundMap = useMemo(() => {
    const m: Record<string, string> = {};
    data.rounds.forEach((r) => (m[r.id] = r.name));
    return m;
  }, [data.rounds]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded ${subj.bgSoft} ${subj.textAccent}`}
              >
                {subj.code} {subj.label}
              </span>
              <span className="text-xs text-slate-500 font-medium">{activeRound.name}</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-1 tabular-nums">
              問題 {problemId}
              <span className="text-xs font-medium text-slate-500 ml-2">
                {chapter.id}. {chapter.title}
              </span>
            </h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onNavigateProblem(problemId - 1)}
              disabled={problemId <= 1}
              className="px-2 py-1 text-xs font-semibold rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
            >
              前へ
            </button>
            <button
              onClick={() => onNavigateProblem(problemId + 1)}
              disabled={problemId >= TOTAL_PROBLEMS}
              className="px-2 py-1 text-xs font-semibold rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
            >
              次へ
            </button>
            <button
              onClick={onClose}
              className="p-1.5 ml-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Prominent Study Date Quick Editor */}
          <div className="bg-blue-50/60 border border-blue-200/80 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                学習日（統計・ヒートマップ連動）
              </label>
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                復習 {problemState.reviewCount} 回
              </span>
            </div>
            <input
              type="date"
              value={problemState.studyDate || ''}
              onChange={(e) => e.target.value && onUpdateStudyDate(e.target.value)}
              className="w-full text-sm font-bold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateStudyDate(shiftLocalDate(currentDateVal, -1))}
                className="px-2.5 py-1 rounded-md text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                -1日
              </button>
              <button
                type="button"
                onClick={() => onUpdateStudyDate(shiftLocalDate(currentDateVal, 1))}
                className="px-2.5 py-1 rounded-md text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                +1日
              </button>
              <button
                type="button"
                onClick={() => onUpdateStudyDate(shiftLocalDate(todayStr, -2))}
                className="px-2.5 py-1 rounded-md text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                一昨日
              </button>
              <button
                type="button"
                onClick={() => onUpdateStudyDate(shiftLocalDate(todayStr, -1))}
                className="px-2.5 py-1 rounded-md text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                昨日
              </button>
              <button
                type="button"
                onClick={() => onUpdateStudyDate(todayStr)}
                className="px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700"
              >
                今日
              </button>
            </div>
          </div>

          {/* Status Buttons */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">現在の状態</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {STATUS_ORDER.map((st) => {
                const active = problemState.status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onUpdateStatus(st, problemState.studyDate || recordDate)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-all flex items-center justify-center gap-1.5 ${
                      active
                        ? `${STATUS_CONFIG[st].cellClass} border-slate-900 ring-1 ring-slate-900`
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${STATUS_CONFIG[st].dotClass}`} />
                    {STATUS_CONFIG[st].label}
                  </button>
                );
              })}
            </div>
            {(problemState.status === 'review' || problemState.status === 'incorrect') && (
              <button
                type="button"
                onClick={onCompleteReview}
                className="mt-2.5 w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                復習完了として記録 (+3 DP / 正解にする)
              </button>
            )}
          </div>

          {/* Difficulty Rating */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              体感難易度 (★1〜★5)
            </label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() =>
                    onUpdateDetails({ difficulty: meta.difficulty === star ? 0 : star })
                  }
                  className={`p-1.5 rounded-lg border transition-colors ${
                    star <= meta.difficulty
                      ? 'bg-amber-50 border-amber-300 text-amber-500'
                      : 'bg-white border-slate-200 text-slate-300 hover:text-amber-400'
                  }`}
                >
                  <Star
                    className="w-4 h-4"
                    fill={star <= meta.difficulty ? 'currentColor' : 'none'}
                  />
                </button>
              ))}
              {meta.difficulty > 0 && (
                <span className="text-xs font-semibold text-slate-500 ml-2 tabular-nums">
                  ★{meta.difficulty}
                </span>
              )}
            </div>
          </div>

          {/* Memo */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              学習メモ・解法ポイント（自動保存）
            </label>
            <textarea
              rows={4}
              value={meta.memo}
              onChange={(e) => onUpdateDetails({ memo: e.target.value })}
              placeholder="間違えた原因、重要公式、次回復習時のポイントなどを記録..."
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          {/* Change History */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold text-slate-700">正誤・変更履歴（全周回）</h3>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {problemLogs.length}件
              </span>
            </div>
            {problemLogs.length === 0 ? (
              <div className="text-xs text-slate-400 bg-slate-50 border border-slate-200 rounded-lg p-4 text-center">
                まだ学習履歴がありません
              </div>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {problemLogs.map((log) => (
                  <div
                    key={log.id}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                          {roundMap[log.roundId] || '周回'}
                        </span>
                        <span className="font-semibold text-slate-800">
                          {STATUS_CONFIG[log.nextStatus].label}
                        </span>
                        {log.type === 'review' && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                            復習
                          </span>
                        )}
                      </div>
                      {log.note && (
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate">{log.note}</div>
                      )}
                    </div>
                    <input
                      type="date"
                      value={log.dateStr}
                      onChange={(e) => e.target.value && onUpdateLogDate(log.id, e.target.value)}
                      className="text-[11px] font-semibold bg-white border border-slate-200 rounded px-1.5 py-0.5 text-slate-700 tabular-nums shrink-0"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 9. PAGE: DASHBOARD
// ============================================================================

function DashboardPage({
  data,
  activeRound,
  activeStats,
  dpBreakdown,
  onNavigate,
  onOpenDetail,
  onChangeRound,
}: {
  data: AppData;
  activeRound: Round;
  activeStats: RoundStats;
  dpBreakdown: DPBreakdown;
  onNavigate: (p: PageKey) => void;
  onOpenDetail: (id: number) => void;
  onChangeRound: (rid: string) => void;
}) {
  const recentLogs = data.historyLogs.slice(0, 8);
  const roundMap: Record<string, string> = {};
  data.rounds.forEach((r) => (roundMap[r.id] = r.name));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">DASHBOARD</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            全体の学習進捗・科目別達成度・科学都市の成長状況
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={data.activeRoundId}
            onChange={(e) => onChangeRound(e.target.value)}
            className="text-xs font-semibold bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-800 shadow-xs"
          >
            {data.rounds.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <button
            onClick={() => onNavigate('tracker')}
            className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs"
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            問題トラッカーへ
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">全体進捗率 ({activeRound.name})</div>
          <div className="text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {activeStats.progressRate.toFixed(1)}%
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2.5 overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full transition-all"
              style={{ width: `${activeStats.progressRate}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">完了問題数 / 総問題数</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {activeStats.completed}
            <span className="text-sm font-normal text-slate-400"> / 270問</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-2 tabular-nums">
            正解 {activeStats.correct}・不正解 {activeStats.incorrect}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">正答率</div>
          <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {activeStats.accuracyRate.toFixed(1)}%
          </div>
          <div className="text-[11px] text-slate-500 mt-2 tabular-nums">
            挑戦中 {activeStats.inProgress}問・未着手 {activeStats.unstarted}問
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">要復習問題</div>
          <div className="text-2xl font-bold text-orange-600 tabular-nums mt-1">
            {activeStats.review}
            <span className="text-sm font-normal text-slate-400"> 問</span>
          </div>
          <button
            onClick={() => onNavigate('review')}
            className="text-[11px] font-semibold text-blue-600 hover:underline mt-2 inline-flex items-center gap-0.5"
          >
            復習リストを開く <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Subject Progress + Mini Science City */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-slate-800">科目別進捗率</h2>
          <div className="space-y-4">
            {(['theory', 'inorganic', 'organic'] as SubjectKey[]).map((key) => {
              const s = activeStats.subjectStats[key];
              const meta = SUBJECT_META[key];
              return (
                <div key={key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800">
                      {meta.code} {meta.label}
                    </span>
                    <span className="tabular-nums text-slate-600 font-medium">
                      完了 {s.completed}/{s.total}問（{s.progressRate.toFixed(1)}%） ・ 正答率{' '}
                      {s.accuracyRate.toFixed(0)}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                      style={{ width: `${s.progressRate}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Mini Science City Status Card */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                Science City
              </span>
              <Building2 className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-2xl font-bold mt-1">{dpBreakdown.stage.name}</div>
            <div className="text-xs text-slate-300 mt-0.5">{dpBreakdown.stage.jpLabel}</div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="text-xs text-slate-400">累計開発ポイント</span>
              <span className="text-lg font-bold text-emerald-400 tabular-nums">
                {dpBreakdown.totalDP} DP
              </span>
            </div>
            {dpBreakdown.stage.nextDp && (
              <div className="mt-2">
                <div className="w-full h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 rounded-full"
                    style={{
                      width: `${Math.min(
                        100,
                        ((dpBreakdown.totalDP - dpBreakdown.stage.minDp) /
                          (dpBreakdown.stage.nextDp - dpBreakdown.stage.minDp)) *
                          100
                      )}%`,
                    }}
                  />
                </div>
                <div className="text-[10px] text-slate-400 mt-1 tabular-nums text-right">
                  次のランクまであと {dpBreakdown.stage.nextDp - dpBreakdown.totalDP} DP
                </div>
              </div>
            )}
          </div>
          <button
            onClick={() => onNavigate('city')}
            className="mt-4 w-full py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
          >
            科学都市マップを見る
          </button>
        </div>
      </div>

      {/* Recent Study History */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-800">直近の学習履歴</h2>
          <button
            onClick={() => onNavigate('history')}
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            すべて見る
          </button>
        </div>
        {recentLogs.length === 0 ? (
          <div className="text-xs text-slate-400 py-8 text-center">
            まだ学習記録がありません。問題トラッカーから進捗を記録しましょう。
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentLogs.map((log) => {
              const p = PROBLEM_MAP[log.problemId];
              const ch = CHAPTER_MAP[p.chapterId];
              return (
                <div
                  key={log.id}
                  onClick={() => onOpenDetail(log.problemId)}
                  className="py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 px-2 -mx-2 rounded-lg cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs font-bold tabular-nums w-12 text-slate-900">
                      No.{log.problemId}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${STATUS_CONFIG[log.nextStatus].badgeClass}`}
                    >
                      {STATUS_CONFIG[log.nextStatus].label}
                    </span>
                    <span className="text-xs text-slate-600 truncate">
                      {ch.id}. {ch.title}
                    </span>
                    {log.note && (
                      <span className="text-[11px] text-slate-400 truncate hidden sm:inline">
                        ({log.note})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <input
                      type="date"
                      value={log.dateStr}
                      onChange={(e) => e.target.value && onUpdateLogDate(log.id, e.target.value)}
                      className="text-xs font-semibold bg-slate-50 hover:bg-white border border-slate-200 rounded-md px-2 py-1 text-slate-700 tabular-nums"
                      title="クリックして学習日を直接編集"
                    />
                    <button
                      onClick={() => onDeleteLog(log.id)}
                      className="p-1 rounded text-slate-300 hover:text-red-600 hover:bg-red-50"
                      title="この履歴を削除"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 11. PAGE: REVIEW QUEUE
// ============================================================================

function ReviewPage({
  data,
  activeProgress,
  recordDate,
  onChangeRecordDate,
  onCompleteReview,
  onOpenDetail,
}: {
  data: AppData;
  activeProgress: Record<number, RoundProblemState>;
  recordDate: string;
  onChangeRecordDate: (dateStr: string) => void;
  onCompleteReview: (problemId: number, markCorrect?: boolean, targetDate?: string) => void;
  onOpenDetail: (id: number) => void;
}) {
  const [includeIncorrect, setIncludeIncorrect] = useState(true);
  const [sortBy, setSortBy] = useState<'number' | 'difficulty' | 'oldest' | 'reviews'>('number');

  const items = useMemo(() => {
    const list: Array<{
      id: number;
      state: RoundProblemState;
      meta: ProblemMeta;
    }> = [];
    for (let i = 1; i <= TOTAL_PROBLEMS; i++) {
      const st = activeProgress[i];
      if (!st) continue;
      if (st.status === 'review' || (includeIncorrect && st.status === 'incorrect')) {
        list.push({
          id: i,
          state: st,
          meta: data.problemMeta[i] || { difficulty: 0, memo: '' },
        });
      }
    }
    list.sort((a, b) => {
      if (sortBy === 'difficulty') return b.meta.difficulty - a.meta.difficulty || a.id - b.id;
      if (sortBy === 'reviews') return a.state.reviewCount - b.state.reviewCount || a.id - b.id;
      if (sortBy === 'oldest') {
        const ta = a.state.lastStudiedAt || '';
        const tb = b.state.lastStudiedAt || '';
        return ta.localeCompare(tb);
      }
      return a.id - b.id;
    });
    return list;
  }, [activeProgress, data.problemMeta, includeIncorrect, sortBy]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">REVIEW QUEUE</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            要復習・不正解の問題を効率よく潰し込みます（復習完了で +3 DP 獲得）
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
            <span className="text-[11px] font-semibold text-slate-500">復習日:</span>
            <input
              type="date"
              value={recordDate}
              onChange={(e) => e.target.value && onChangeRecordDate(e.target.value)}
              className="text-xs font-bold text-slate-800 tabular-nums focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 px-3 py-1.5 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={includeIncorrect}
              onChange={(e) => setIncludeIncorrect(e.target.checked)}
              className="rounded text-blue-600"
            />
            不正解も含める
          </label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="text-xs font-medium bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700"
          >
            <option value="number">問題番号順</option>
            <option value="difficulty">難易度が高い順</option>
            <option value="oldest">最終学習が古い順</option>
            <option value="reviews">復習回数が少ない順</option>
          </select>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <Check className="w-5 h-5" />
          </div>
          <div className="text-sm font-bold text-slate-800">復習対象の問題はありません</div>
          <p className="text-xs text-slate-500">
            素晴らしいペースです！問題トラッカーで新しい問題に挑戦しましょう。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.map(({ id, state, meta }) => {
            const p = PROBLEM_MAP[id];
            const ch = CHAPTER_MAP[p.chapterId];
            return (
              <div
                key={id}
                className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onOpenDetail(id)}
                        className="text-sm font-bold text-slate-900 hover:text-blue-600 tabular-nums"
                      >
                        問題 {id}
                      </button>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${STATUS_CONFIG[state.status].badgeClass}`}
                      >
                        {STATUS_CONFIG[state.status].label}
                      </span>
                      {meta.difficulty > 0 && (
                        <span className="text-[11px] text-amber-500 font-bold">
                          {'★'.repeat(meta.difficulty)}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {ch.id}. {ch.title}
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                    復習 {state.reviewCount}回
                  </span>
                </div>

                {meta.memo && (
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg p-2.5 line-clamp-2">
                    {meta.memo}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                  <button
                    onClick={() => onOpenDetail(id)}
                    className="text-xs font-semibold text-slate-600 hover:text-blue-600"
                  >
                    詳細・メモ
                  </button>
                  <button
                    onClick={() => onCompleteReview(id, true, recordDate)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    復習完了 (+3 DP)
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 12. PAGE: ANALYTICS (Charts, Heatmap, Forecast, Round Comparison)
// ============================================================================

function AnalyticsPage({
  data,
  activeRound,
  activeStats,
}: {
  data: AppData;
  activeRound: Round;
  activeStats: RoundStats;
}) {
  const [periodTab, setPeriodTab] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  // Aggregate daily counts from historyLogs
  const dailyMap = useMemo(() => {
    const map: Record<string, { total: number; correct: number; incorrect: number }> = {};
    data.historyLogs.forEach((l) => {
      if (l.nextStatus === 'unstarted') return;
      if (!map[l.dateStr]) map[l.dateStr] = { total: 0, correct: 0, incorrect: 0 };
      map[l.dateStr].total += 1;
      if (l.nextStatus === 'correct') map[l.dateStr].correct += 1;
      if (l.nextStatus === 'incorrect') map[l.dateStr].incorrect += 1;
    });
    return map;
  }, [data.historyLogs]);

  // Chart data for Daily (14d), Weekly (8w), Monthly (6m)
  const activityChartData = useMemo(() => {
    const today = new Date();
    if (periodTab === 'daily') {
      const arr = [];
      for (let i = 13; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`;
        const rec = dailyMap[key] || { total: 0, correct: 0, incorrect: 0 };
        arr.push({
          label: `${d.getMonth() + 1}/${d.getDate()}`,
          学習数: rec.total,
          正答率:
            rec.correct + rec.incorrect > 0
              ? Math.round((rec.correct / (rec.correct + rec.incorrect)) * 100)
              : null,
        });
      }
      return arr;
    }
    if (periodTab === 'weekly') {
      const arr = [];
      for (let w = 7; w >= 0; w--) {
        let sum = 0;
        let cor = 0;
        let inc = 0;
        for (let day = 0; day < 7; day++) {
          const d = new Date(today);
          d.setDate(d.getDate() - (w * 7 + day));
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
            d.getDate()
          ).padStart(2, '0')}`;
          const rec = dailyMap[key];
          if (rec) {
            sum += rec.total;
            cor += rec.correct;
            inc += rec.incorrect;
          }
        }
        arr.push({
          label: w === 0 ? '今週' : `${w}週前`,
          学習数: sum,
          正答率: cor + inc > 0 ? Math.round((cor / (cor + inc)) * 100) : null,
        });
      }
      return arr;
    }
    const arr = [];
    for (let m = 5; m >= 0; m--) {
      const d = new Date(today.getFullYear(), today.getMonth() - m, 1);
      const prefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      let sum = 0;
      let cor = 0;
      let inc = 0;
      Object.entries(dailyMap).forEach(([k, v]) => {
        if (k.startsWith(prefix)) {
          sum += v.total;
          cor += v.correct;
          inc += v.incorrect;
        }
      });
      arr.push({
        label: `${d.getMonth() + 1}月`,
        学習数: sum,
        正答率: cor + inc > 0 ? Math.round((cor / (cor + inc)) * 100) : null,
      });
    }
    return arr;
  }, [dailyMap, periodTab]);

  // Completion Forecast (past 14 days pace)
  const forecast = useMemo(() => {
    const remaining = TOTAL_PROBLEMS - activeStats.completed;
    if (remaining <= 0) return { text: '完了済み！', pace: 0 };
    const today = new Date();
    let last14 = 0;
    for (let i = 0; i < 14; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      last14 += dailyMap[key]?.total || 0;
    }
    const pace = last14 / 14;
    if (pace <= 0.1) return { text: 'データ蓄積中', pace: 0 };
    const daysLeft = Math.ceil(remaining / pace);
    const target = new Date(today);
    target.setDate(target.getDate() + daysLeft);
    return {
      text: `${target.getFullYear()}/${target.getMonth() + 1}/${target.getDate()} (あと約${daysLeft}日)`,
      pace,
    };
  }, [activeStats.completed, dailyMap]);

  // 26-week GitHub-style Contribution Heatmap
  const heatmapWeeks = useMemo(() => {
    const weeks: Array<Array<{ dateStr: string; count: number }>> = [];
    const today = new Date();
    const totalDays = 26 * 7;
    const start = new Date(today);
    start.setDate(start.getDate() - totalDays + 1);
    for (let w = 0; w < 26; w++) {
      const col = [];
      for (let d = 0; d < 7; d++) {
        const cur = new Date(start);
        cur.setDate(start.getDate() + w * 7 + d);
        const key = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(
          cur.getDate()
        ).padStart(2, '0')}`;
        col.push({ dateStr: key, count: dailyMap[key]?.total || 0 });
      }
      weeks.push(col);
    }
    return weeks;
  }, [dailyMap]);

  const getHeatColor = (count: number) => {
    if (count === 0) return 'bg-slate-100';
    if (count <= 2) return 'bg-emerald-200';
    if (count <= 5) return 'bg-emerald-400';
    if (count <= 9) return 'bg-emerald-500';
    return 'bg-emerald-700';
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">ANALYTICS</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            学習量の推移・正答率・章別進捗・完成予測・周回比較
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 shadow-xs flex items-center gap-3">
          <Target className="w-4 h-4 text-blue-600" />
          <div>
            <div className="text-[10px] font-semibold text-slate-500">
              問題集 完成予測 ({activeRound.name})
            </div>
            <div className="text-xs font-bold text-slate-900 tabular-nums">{forecast.text}</div>
          </div>
        </div>
      </div>

      {/* Activity & Accuracy Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-800">学習問題数の推移</h2>
            <div className="inline-flex bg-slate-100 rounded-lg p-0.5 border border-slate-200">
              {(
                [
                  ['daily', '日別'],
                  ['weekly', '週別'],
                  ['monthly', '月別'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  onClick={() => setPeriodTab(k)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                    periodTab === k ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activityChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="学習数" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <h2 className="text-sm font-bold text-slate-800 mb-4">正答率の推移 (%)</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={activityChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="正答率"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#10B981' }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* GitHub Contribution Graph Style Study Heatmap */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-800">学習ヒートマップ（直近26週間）</h2>
            <p className="text-[11px] text-slate-500">毎日の学習アクティビティを可視化</p>
          </div>
          <div className="flex items-center gap-1 text-[10px] text-slate-500">
            <span>少</span>
            <span className="w-3 h-3 rounded-xs bg-slate-100 border border-slate-200" />
            <span className="w-3 h-3 rounded-xs bg-emerald-200" />
            <span className="w-3 h-3 rounded-xs bg-emerald-400" />
            <span className="w-3 h-3 rounded-xs bg-emerald-500" />
            <span className="w-3 h-3 rounded-xs bg-emerald-700" />
            <span>多</span>
          </div>
        </div>
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex gap-1">
            {heatmapWeeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-1">
                {week.map((cell) => (
                  <div
                    key={cell.dateStr}
                    title={`${cell.dateStr}: ${cell.count}件の学習`}
                    className={`w-3.5 h-3.5 rounded-[3px] ${getHeatColor(cell.count)}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Chapter-by-Chapter Progress */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <h2 className="text-sm font-bold text-slate-800 mb-4">
          章別進捗率（全18章・{activeRound.name}）
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5">
          {CHAPTERS.map((ch) => {
            const st = activeStats.chapterStats[ch.id];
            const barColor = SUBJECT_META[ch.subject].barClass;
            return (
              <div key={ch.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 truncate pr-2">
                    {ch.id}. {ch.title}
                  </span>
                  <span className="tabular-nums text-slate-500 font-semibold shrink-0">
                    {st.completed}/{st.total} ({st.progressRate.toFixed(0)}%)
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${barColor}`}
                    style={{ width: `${st.progressRate}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Round Comparison Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs overflow-x-auto">
        <h2 className="text-sm font-bold text-slate-800 mb-3">周回別パフォーマンス比較</h2>
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 px-3 font-semibold">周回</th>
              <th className="py-2 px-3 font-semibold">完了数</th>
              <th className="py-2 px-3 font-semibold">正解 / 不正解</th>
              <th className="py-2 px-3 font-semibold">正答率</th>
              <th className="py-2 px-3 font-semibold">要復習</th>
              <th className="py-2 px-3 font-semibold">完了率</th>
              <th className="py-2 px-3 font-semibold">開始日</th>
              <th className="py-2 px-3 font-semibold">完了日</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {data.rounds.map((r) => {
              const s = computeRoundStats(data.roundProgress[r.id]);
              return (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-bold text-slate-900">{r.name}</td>
                  <td className="py-2.5 px-3 font-semibold">{s.completed} / 270</td>
                  <td className="py-2.5 px-3">
                    <span className="text-emerald-700 font-semibold">{s.correct}</span> /{' '}
                    <span className="text-red-600 font-semibold">{s.incorrect}</span>
                  </td>
                  <td className="py-2.5 px-3 font-semibold">{s.accuracyRate.toFixed(1)}%</td>
                  <td className="py-2.5 px-3 text-orange-700 font-semibold">{s.review}</td>
                  <td className="py-2.5 px-3 font-bold text-blue-700">
                    {s.progressRate.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-3 text-slate-500">{r.startedAt || '—'}</td>
                  <td className="py-2.5 px-3 text-slate-500">{r.completedAt || '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================================
// 13. PAGE: SCIENCE CITY (2.5D Isometric SVG City Simulation)
// ============================================================================

interface CityBuilding {
  id: string;
  name: string;
  district: SubjectKey | 'civic';
  level: number;
  maxLevel: number;
  x: number;
  y: number;
  description: string;
  nextThreshold: string;
}

function ScienceCityPage({
  data,
  dpBreakdown,
}: {
  data: AppData;
  dpBreakdown: DPBreakdown;
}) {
  const [nightMode, setNightMode] = useState(false);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>('theory-uni');
  const [showAudit, setShowAudit] = useState(false);

  const th = dpBreakdown.subjectCompletedTotals.theory;
  const ino = dpBreakdown.subjectCompletedTotals.inorganic;
  const org = dpBreakdown.subjectCompletedTotals.organic;
  const stageLv = dpBreakdown.stage.levelIndex;

  const buildings: CityBuilding[] = useMemo(
    () => [
      // Theory District (Blue)
      {
        id: 'theory-uni',
        name: '理論化学大学',
        district: 'theory',
        level: Math.min(5, 1 + Math.floor(th / 30)),
        maxLevel: 5,
        x: 165,
        y: 135,
        description: '理論化学の学習に応じて研究棟と講義棟が拡張されます。',
        nextThreshold: th >= 120 ? '最大レベル到達' : `理論化学 あと${30 - (th % 30)}問完了で昇格`,
      },
      {
        id: 'theory-lab',
        name: '基礎研究所',
        district: 'theory',
        level: Math.min(5, 1 + Math.floor(th / 25)),
        maxLevel: 5,
        x: 245,
        y: 100,
        description: '化学平衡・熱化学・電気化学の基礎研究を担う施設。',
        nextThreshold: th >= 100 ? '最大レベル到達' : `理論化学 あと${25 - (th % 25)}問完了で昇格`,
      },
      // Inorganic District (Cyan/Slate)
      {
        id: 'inorganic-mat',
        name: '素材研究所',
        district: 'inorganic',
        level: Math.min(5, 1 + Math.floor(ino / 10)),
        maxLevel: 5,
        x: 420,
        y: 115,
        description: '非金属・金属元素の特性を解析する先端マテリアル拠点。',
        nextThreshold: ino >= 40 ? '最大レベル到達' : `無機化学 あと${10 - (ino % 10)}問完了で昇格`,
      },
      {
        id: 'inorganic-plant',
        name: '化学プラント',
        district: 'inorganic',
        level: Math.min(5, 1 + Math.floor(ino / 12)),
        maxLevel: 5,
        x: 495,
        y: 160,
        description: '工業的製法と無機反応プロセスを稼働させる基幹プラント。',
        nextThreshold: ino >= 48 ? '最大レベル到達' : `無機化学 あと${12 - (ino % 12)}問完了で昇格`,
      },
      // Organic District (Emerald)
      {
        id: 'organic-mol',
        name: '分子科学センター',
        district: 'organic',
        level: Math.min(5, 1 + Math.floor(org / 18)),
        maxLevel: 5,
        x: 215,
        y: 255,
        description: '脂肪族・芳香族化合物の構造解析を行う中核施設。',
        nextThreshold: org >= 72 ? '最大レベル到達' : `有機化学 あと${18 - (org % 18)}問完了で昇格`,
      },
      {
        id: 'organic-poly',
        name: '高分子研究施設',
        district: 'organic',
        level: Math.min(5, 1 + Math.floor(org / 20)),
        maxLevel: 5,
        x: 305,
        y: 295,
        description: '天然・合成高分子の新素材開発を進めるバイオ・ポリマー棟。',
        nextThreshold: org >= 80 ? '最大レベル到達' : `有機化学 あと${20 - (org % 20)}問完了で昇格`,
      },
      // Civic / Central Landmark
      {
        id: 'civic-tower',
        name: '中央科学タワー',
        district: 'civic',
        level: stageLv,
        maxLevel: 5,
        x: 345,
        y: 185,
        description: '都市全体の発展段階を象徴するランドマーク。全分野の学習で高層化します。',
        nextThreshold: dpBreakdown.stage.nextDp
          ? `あと ${dpBreakdown.stage.nextDp - dpBreakdown.totalDP} DP で都市ランク昇格`
          : '最高ランク Megacity 到達',
      },
    ],
    [th, ino, org, stageLv, dpBreakdown.stage.nextDp, dpBreakdown.totalDP]
  );

  const selectedBuilding =
    buildings.find((b) => b.id === selectedBuildingId) || buildings[0];

  const getPalette = (district: CityBuilding['district']) => {
    if (district === 'theory') return { top: '#60A5FA', left: '#2563EB', right: '#1D4ED8' };
    if (district === 'inorganic') return { top: '#67E8F9', left: '#0891B2', right: '#0E7490' };
    if (district === 'organic') return { top: '#6EE7B7', left: '#10B981', right: '#047857' };
    return { top: '#FDE68A', left: '#475569', right: '#334155' };
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">SCIENCE CITY</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            学習の積み重ねが自分だけの科学都市を発展させます（二重計上防止エンジン搭載）
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setNightMode((n) => !n)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {nightMode ? <Sun className="w-3.5 h-3.5 text-amber-500" /> : <Moon className="w-3.5 h-3.5 text-indigo-600" />}
            {nightMode ? '昼間モード' : '夜景モード'}
          </button>
          <button
            onClick={() => setShowAudit((s) => !s)}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            DP内訳 {showAudit ? '▲' : '▼'}
          </button>
        </div>
      </div>

      {/* Expandable DP Audit Breakdown */}
      {showAudit && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs shadow-xs">
          <div className="p-2.5 rounded-lg bg-slate-50">
            <div className="text-slate-500">問題完了 (+2 DP)</div>
            <div className="font-bold text-slate-900 tabular-nums mt-0.5">
              {dpBreakdown.problemCompletedCount}問 = {dpBreakdown.problemDP} DP
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50">
            <div className="text-slate-500">復習完了 (+3 DP)</div>
            <div className="font-bold text-slate-900 tabular-nums mt-0.5">
              {dpBreakdown.reviewEventCount}回 = {dpBreakdown.reviewDP} DP
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50">
            <div className="text-slate-500">章の完全攻略 (+20 DP)</div>
            <div className="font-bold text-slate-900 tabular-nums mt-0.5">
              {dpBreakdown.chapterCompletedCount}章 = {dpBreakdown.chapterDP} DP
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50">
            <div className="text-slate-500">全270問攻略 (+200 DP)</div>
            <div className="font-bold text-slate-900 tabular-nums mt-0.5">
              {dpBreakdown.fullBookCompletedCount}回 = {dpBreakdown.fullBookDP} DP
            </div>
          </div>
        </div>
      )}

      {/* Main Isometric Map + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div
          className={`lg:col-span-2 rounded-2xl border overflow-hidden shadow-sm relative transition-colors duration-300 ${
            nightMode
              ? 'bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 border-slate-800'
              : 'bg-gradient-to-b from-sky-50 via-slate-50 to-emerald-50/40 border-slate-200'
          }`}
        >
          {/* Stage Badge */}
          <div className="absolute top-3 left-3 z-10 bg-slate-900/85 backdrop-blur-xs text-white px-3 py-1.5 rounded-lg border border-white/10">
            <div className="text-[10px] uppercase tracking-wider text-emerald-400 font-bold">
              {dpBreakdown.stage.name} — {dpBreakdown.stage.jpLabel}
            </div>
            <div className="text-xs font-bold tabular-nums">{dpBreakdown.totalDP} DP</div>
          </div>

          <svg viewBox="0 0 680 400" className="w-full h-auto block select-none">
            {/* Isometric Ground Platform */}
            <polygon
              points="340,45 630,195 340,350 50,195"
              fill={nightMode ? '#1E293B' : '#E2E8F0'}
              stroke={nightMode ? '#334155' : '#CBD5E1'}
              strokeWidth="2"
            />
            <polygon
              points="50,195 340,350 340,368 50,213"
              fill={nightMode ? '#0F172A' : '#CBD5E1'}
            />
            <polygon
              points="630,195 340,350 340,368 630,213"
              fill={nightMode ? '#020617' : '#94A3B8'}
            />

            {/* Roads & Transit Lines (Expand with Stage) */}
            <line
              x1="165"
              y1="135"
              x2="495"
              y2="160"
              stroke={nightMode ? '#38BDF8' : '#94A3B8'}
              strokeWidth={stageLv >= 3 ? 3 : 1.5}
              strokeDasharray={stageLv >= 3 ? 'none' : '4 4'}
              opacity="0.55"
            />
            <line
              x1="215"
              y1="255"
              x2="420"
              y2="115"
              stroke={nightMode ? '#34D399' : '#94A3B8'}
              strokeWidth={stageLv >= 3 ? 3 : 1.5}
              strokeDasharray={stageLv >= 3 ? 'none' : '4 4'}
              opacity="0.55"
            />

            {/* Isometric Buildings */}
            {buildings.map((b) => {
              const h = 22 + b.level * 15;
              const w = b.district === 'civic' ? 34 : 28;
              const d = w * 0.52;
              const pal = getPalette(b.district);
              const isSelected = b.id === selectedBuilding.id;

              return (
                <g
                  key={b.id}
                  onClick={() => setSelectedBuildingId(b.id)}
                  className="cursor-pointer transition-transform"
                >
                  {isSelected && (
                    <ellipse
                      cx={b.x}
                      cy={b.y + 4}
                      rx={w + 10}
                      ry={d + 6}
                      fill="none"
                      stroke="#F59E0B"
                      strokeWidth="2.5"
                      strokeDasharray="4 3"
                    />
                  )}
                  {/* Left face */}
                  <polygon
                    points={`${b.x - w},${b.y - h} ${b.x},${b.y + d - h} ${b.x},${b.y + d} ${b.x - w},${b.y}`}
                    fill={pal.left}
                  />
                  {/* Right face */}
                  <polygon
                    points={`${b.x},${b.y + d - h} ${b.x + w},${b.y - h} ${b.x + w},${b.y} ${b.x},${b.y + d}`}
                    fill={pal.right}
                  />
                  {/* Roof */}
                  <polygon
                    points={`${b.x},${b.y - d - h} ${b.x + w},${b.y - h} ${b.x},${b.y + d - h} ${b.x - w},${b.y - h}`}
                    fill={pal.top}
                  />
                  {/* Glowing windows in night mode */}
                  {nightMode &&
                    Array.from({ length: b.level }).map((_, wi) => (
                      <circle
                        key={wi}
                        cx={b.x - w * 0.45}
                        cy={b.y - 10 - wi * 13}
                        r="2.2"
                        fill="#FEF08A"
                      />
                    ))}
                  {/* Building Label */}
                  <text
                    x={b.x}
                    y={b.y + d + 16}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    fill={nightMode ? '#E2E8F0' : '#1E293B'}
                  >
                    {b.name} Lv.{b.level}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Building Inspector & Stage Roadmap */}
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                施設詳細
              </span>
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 tabular-nums">
                Lv.{selectedBuilding.level} / {selectedBuilding.maxLevel}
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900">{selectedBuilding.name}</h2>
            <p className="text-xs text-slate-600 leading-relaxed">{selectedBuilding.description}</p>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700">
              {selectedBuilding.nextThreshold}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-2.5">
            <h3 className="text-xs font-bold text-slate-800">都市成長ステージ</h3>
            {CITY_STAGES.map((st) => {
              const reached = dpBreakdown.totalDP >= st.minDp;
              const current = dpBreakdown.stage.name === st.name;
              return (
                <div
                  key={st.name}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs border ${
                    current
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-bold'
                      : reached
                      ? 'bg-slate-50 border-slate-200 text-slate-700'
                      : 'bg-white border-slate-100 text-slate-400'
                  }`}
                >
                  <span>
                    {st.name} ({st.jpLabel})
                  </span>
                  <span className="tabular-nums">{st.minDp} DP〜</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 14. PAGE: ACHIEVEMENTS
// ============================================================================

function AchievementsPage({
  data,
  dpBreakdown,
}: {
  data: AppData;
  dpBreakdown: DPBreakdown;
}) {
  const unlockedCount = ACHIEVEMENTS.filter(
    (a) => a.evaluate(data, dpBreakdown).unlocked || !!data.unlockedAchievements[a.id]
  ).length;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">ACHIEVEMENTS</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            学習の節目で獲得できる実績・称号コレクション
          </p>
        </div>
        <div className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold tabular-nums text-slate-800 shadow-xs">
          達成 {unlockedCount} / {ACHIEVEMENTS.length}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {ACHIEVEMENTS.map((ach) => {
          const res = ach.evaluate(data, dpBreakdown);
          const unlockedAt = data.unlockedAchievements[ach.id];
          const isUnlocked = res.unlocked || !!unlockedAt;
          const pct = Math.min(100, (res.current / res.target) * 100);

          return (
            <div
              key={ach.id}
              className={`rounded-xl border p-4 transition-all ${
                isUnlocked
                  ? 'bg-white border-emerald-300 shadow-xs'
                  : 'bg-slate-50/70 border-slate-200 opacity-80'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                    isUnlocked
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 text-slate-400'
                  }`}
                >
                  <Trophy className="w-4 h-4" />
                </div>
                {isUnlocked && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    解除済
                  </span>
                )}
              </div>
              <h3 className="text-sm font-bold text-slate-900 mt-3">{ach.title}</h3>
              <p className="text-xs text-slate-500 mt-0.5">{ach.subtitle}</p>
              <div className="mt-3 space-y-1">
                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      isUnlocked ? 'bg-emerald-500' : 'bg-blue-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 tabular-nums">
                  <span>
                    {res.current} / {res.target}
                  </span>
                  {unlockedAt && <span>{formatDateTime(unlockedAt).split(' ')[0]}</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// 15. PAGE: SETTINGS (Rounds, Export/Import, Demo Data, Safe Reset)
// ============================================================================

function SettingsPage({
  data,
  onAddRound,
  onRenameRound,
  onImportData,
  onLoadDemo,
  onResetAll,
}: {
  data: AppData;
  onAddRound: () => void;
  onRenameRound: (rid: string, name: string) => void;
  onImportData: (imported: AppData) => void;
  onLoadDemo: () => void;
  onResetAll: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chemistry-quest-backup-${getTodayLocalStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCSV = () => {
    const activeProg = data.roundProgress[data.activeRoundId] || {};
    const rows = [['問題番号', '分野', '章', '状態', '学習日', '復習回数', '難易度', 'メモ']];
    PROBLEMS.forEach((p) => {
      const ch = CHAPTER_MAP[p.chapterId];
      const st = activeProg[p.id];
      const meta = data.problemMeta[p.id];
      rows.push([
        String(p.id),
        SUBJECT_META[p.subject].label,
        `${ch.id}. ${ch.title}`,
        STATUS_CONFIG[st?.status || 'unstarted'].label,
        st?.studyDate || '',
        String(st?.reviewCount || 0),
        String(meta?.difficulty || 0),
        `"${(meta?.memo || '').replace(/"/g, '""')}"`,
      ]);
    });
    const csv = '\uFEFF' + rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chemistry-quest-270-${getTodayLocalStr()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppData;
        if (!parsed.schemaVersion || !Array.isArray(parsed.rounds) || !parsed.roundProgress) {
          throw new Error('不正なファイル形式です。');
        }
        onImportData(parsed);
      } catch {
        setImportError('JSONファイルの読み込みに失敗しました。正しいバックアップファイルを選択してください。');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">SETTINGS</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          周回管理・データのバックアップ・エクスポート/インポート
        </p>
      </div>

      {/* Round Management */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">周回管理</h2>
          <button
            onClick={onAddRound}
            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            新しい周回を追加
          </button>
        </div>
        <div className="space-y-2">
          {data.rounds.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200"
            >
              <input
                type="text"
                value={r.name}
                onChange={(e) => onRenameRound(r.id, e.target.value)}
                className="text-xs font-bold bg-white border border-slate-200 rounded px-2.5 py-1 text-slate-800 w-40"
              />
              <span className="text-[11px] text-slate-500 tabular-nums">
                開始: {r.startedAt || '未開始'} / 完了: {r.completedAt || '未完了'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Backup & Export */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
        <h2 className="text-sm font-bold text-slate-800">データのエクスポート・インポート</h2>
        <p className="text-xs text-slate-500">
          すべての学習記録はブラウザ（LocalStorage）に自動保存されます。端末移行やバックアップにはJSONエクスポートをご利用ください。
        </p>
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            onClick={handleExportJSON}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            JSONバックアップ保存
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-semibold flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            JSONインポート
          </button>
          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-1.5"
          >
            <Database className="w-3.5 h-3.5" />
            CSV出力 (270問)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
        {importError && <p className="text-xs text-red-600 font-medium">{importError}</p>}
      </div>

      {/* Demo Data & Reset */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-800">テスト・初期化</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            統計グラフや科学都市の動作をすぐに確認したい場合はデモデータを読み込めます。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={onLoadDemo}
            className="px-3.5 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-semibold flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            デモデータを読み込む
          </button>

          {!confirmReset ? (
            <button
              onClick={() => setConfirmReset(true)}
              className="px-3.5 py-2 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              すべてのデータを初期化
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-red-50 border border-red-300 px-3 py-1.5 rounded-lg">
              <span className="text-xs font-bold text-red-800">本当に初期化しますか？</span>
              <button
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
                className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                はい、初期化
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1 rounded bg-white border border-slate-200 text-slate-700 text-xs font-semibold"
              >
                キャンセル
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
