import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  ReferenceLine,
} from 'recharts';

import {
  ClipboardList,
  Target,
  Trophy,
  Flame,
  TrendingUp,
  TrendingDown,
  Minus,
  ChartNoAxesCombined,
  BookOpen,
  AlertCircle,
  RefreshCw,
  CircleCheck,
  ArrowRight,
  Brain,
  CalendarDays,
  History,
  FileText,
  ChevronLeft,
  ChevronRight,
  Activity,
  Award,
  ChartColumn,
  ExternalLink,
} from 'lucide-react';

import Sidebar from '../components/Sidebar';
import AIInsights from '../components/AIInsights';
import PracticeQuiz from '../components/PracticeQuiz';
import TopicMastery from '../components/TopicMastery';
import api from '../api/client';

const TARGET_SCORE = 80;

const PAGE_SIZE = 5;

const CARD =
  'bg-white rounded-2xl border border-slate-200 shadow-sm';

const PERIODS = {
  0: 'All Time',
  7: 'Last 7 Days',
  30: 'Last 30 Days',
  90: 'Last 90 Days',
};


// ============================================
// ANIMATED COUNTER
// ============================================

function AnimatedCounter({ value, suffix = '' }) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let frame;
    let start = null;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const animate = (time) => {
      if (start === null) start = time;

      const progress = reducedMotion
        ? 1
        : Math.min((time - start) / 800, 1);

      const eased = 1 - Math.pow(1 - progress, 3);

      setDisplayValue(value * eased);

      if (progress < 1) {
        frame = requestAnimationFrame(animate);
      }
    };

    frame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <span>
      {Number.isInteger(value)
        ? Math.round(displayValue)
        : displayValue.toFixed(1)}
      {suffix}
    </span>
  );
}


// ============================================
// PERFORMANCE STATUS
// ============================================

function getStatus(score) {
  if (score >= 90) {
    return {
      label: 'Excellent',
      color: '#8B5CF6',
      badge: 'bg-purple-50 text-purple-700',
      message: 'Excellent work. Keep challenging yourself!',
    };
  }

  if (score >= 80) {
    return {
      label: 'Very Good',
      color: '#10B981',
      badge: 'bg-emerald-50 text-emerald-700',
      message: 'You have achieved your performance target.',
    };
  }

  if (score >= 60) {
    return {
      label: 'Good Progress',
      color: '#3B82F6',
      badge: 'bg-blue-50 text-blue-700',
      message: 'You are getting closer to your target.',
    };
  }

  if (score >= 40) {
    return {
      label: 'Needs Improvement',
      color: '#F59E0B',
      badge: 'bg-amber-50 text-amber-700',
      message: 'Review your weak topics and practice again.',
    };
  }

  return {
    label: 'Needs Attention',
    color: '#EF4444',
    badge: 'bg-red-50 text-red-700',
    message: 'Focus on the topics you find most difficult.',
  };
}


// ============================================
// COMPARISON INDICATOR
// ============================================

function Comparison({ current, previous, unit = 'pts' }) {
  if (previous === null || previous === undefined) {
    return (
      <span className="text-slate-400">
        No previous data
      </span>
    );
  }

  const difference = Number(
    (current - previous).toFixed(1)
  );

  if (difference === 0) {
    return (
      <span className="flex items-center gap-1 text-slate-500">
        <Minus size={14} />
        No change
      </span>
    );
  }

  const Icon = difference > 0
    ? TrendingUp
    : TrendingDown;

  return (
    <div
      className={`flex flex-wrap items-center gap-1 ${
        difference > 0
          ? 'text-emerald-600'
          : 'text-red-500'
      }`}
    >
      <Icon size={15} />

      <span className="font-semibold">
        {difference > 0 ? '+' : ''}
        {difference} {unit}
      </span>

      <span className="text-slate-400">
        vs. previous period
      </span>
    </div>
  );
}


// ============================================
// STATISTICS CARD
// ============================================

function StatCard({
  title,
  value,
  suffix = '',
  icon,
  iconStyle,
  description,
}) {
  return (
    <div
      className={`${CARD} min-w-0 p-4 sm:p-5
        transition-all duration-300
        hover:shadow-md
        motion-safe:hover:-translate-y-1`}
    >
      <div
        className={`w-11 h-11 rounded-xl flex
          items-center justify-center mb-4 ${iconStyle}`}
      >
        {icon}
      </div>

      <p className="text-slate-500 text-xs sm:text-sm font-medium">
        {title}
      </p>

      <h2 className="text-2xl sm:text-3xl font-bold text-slate-800 mt-2">
        {value === null ? (
          '—'
        ) : (
          <AnimatedCounter
            value={value}
            suffix={suffix}
          />
        )}
      </h2>

      <div className="text-xs text-slate-500 mt-3">
        {description}
      </div>
    </div>
  );
}


// ============================================
// GRAPH TOOLTIP
// ============================================

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;

  const item = payload[0].payload;

  return (
    <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-4 max-w-56">

      <p className="font-semibold text-slate-800 break-words">
        {item.filename}
      </p>

      <p className="text-xs text-slate-500 mt-1">
        {item.date} · {item.time}
      </p>

      <div className="border-t border-slate-100 my-3" />

      <p className="text-xl font-bold text-blue-600">
        {item.score}%
      </p>

      <p className="text-sm text-slate-500">
        {item.correct} / {item.total} correct
      </p>

    </div>
  );
}


// ============================================
// PERFORMANCE GRAPH
// ============================================

function PerformanceChart({ history }) {
  const chartData = history.map((item) => ({
    ...item,
    name: `Q${item.quiz_number}`,
  }));

  const latest = history[history.length - 1];

  const previous = history[history.length - 2];

  const difference = previous
    ? Number((latest.score - previous.score).toFixed(1))
    : null;

  return (
    <section
      className={`${CARD} lg:col-span-2 min-w-0 p-4 sm:p-6`}
    >
      <div className="flex flex-wrap justify-between items-start gap-3 mb-6">

        <div>
          <h2 className="text-lg font-semibold text-slate-800">
            Quiz Performance
          </h2>

          <p className="text-sm text-slate-500 mt-1">
            {history.length} completed quizzes
          </p>
        </div>

        <div className="flex items-center gap-2 bg-blue-50 text-blue-600 px-3 py-2 rounded-lg text-xs font-medium">
          <Target size={15} />
          Target {TARGET_SCORE}%
        </div>

      </div>

      <div className="h-64 sm:h-72 w-full min-w-0">

        <ResponsiveContainer width="100%" height="100%">

          <AreaChart
            data={chartData}
            margin={{
              top: 12,
              right: 15,
              left: -12,
              bottom: 5,
            }}
          >

            <defs>
              <linearGradient
                id="scoreGradient"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor="#3B82F6"
                  stopOpacity={0.35}
                />

                <stop
                  offset="100%"
                  stopColor="#3B82F6"
                  stopOpacity={0.02}
                />
              </linearGradient>
            </defs>

            <CartesianGrid
              vertical={false}
              strokeDasharray="4 4"
              stroke="#E2E8F0"
            />

            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#64748B', fontSize: 12 }}
              tickMargin={12}
              minTickGap={16}
              padding={{ left: 12, right: 12 }}
            />

            <YAxis
              domain={[0, 100]}
              ticks={[0, 20, 40, 60, 80, 100]}
              tickFormatter={(value) => `${value}%`}
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#64748B', fontSize: 12 }}
            />

            <Tooltip
              content={<CustomTooltip />}
              cursor={{
                stroke: '#93C5FD',
                strokeDasharray: '4 4',
              }}
            />

            <ReferenceLine
              y={TARGET_SCORE}
              stroke="#10B981"
              strokeDasharray="6 5"
              strokeWidth={2}
            />

            <Area
              type="monotone"
              dataKey="score"
              stroke="#2563EB"
              strokeWidth={3}
              fill="url(#scoreGradient)"
              dot={
                chartData.length <= 30
                  ? {
                      r: 4,
                      fill: '#FFFFFF',
                      stroke: '#2563EB',
                      strokeWidth: 2,
                    }
                  : false
              }
              activeDot={{
                r: 6,
                fill: '#2563EB',
                stroke: '#FFFFFF',
                strokeWidth: 3,
              }}
              animationDuration={900}
            />

          </AreaChart>

        </ResponsiveContainer>

      </div>

      <div className="flex flex-wrap justify-center gap-5 mt-5">

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="w-3 h-3 bg-blue-600 rounded-full" />
          Quiz Score
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="w-5 border-t-2 border-dashed border-emerald-500" />
          Target Score
        </div>

      </div>

      {difference !== null && (
        <div className="border-t border-slate-100 pt-4 mt-5 flex items-center flex-wrap gap-2 text-sm">

          {difference > 0 ? (
            <TrendingUp size={18} className="text-emerald-600" />
          ) : difference < 0 ? (
            <TrendingDown size={18} className="text-red-500" />
          ) : (
            <Minus size={18} className="text-slate-500" />
          )}

          <span
            className={`font-medium ${
              difference > 0
                ? 'text-emerald-600'
                : difference < 0
                ? 'text-red-500'
                : 'text-slate-500'
            }`}
          >
            {difference > 0 ? '+' : ''}
            {difference} percentage points
          </span>

          <span className="text-xs text-slate-400">
            vs. previous quiz
          </span>

        </div>
      )}

    </section>
  );
}


// ============================================
// CIRCULAR PERFORMANCE INDICATOR
// ============================================

function PerformanceRing({ data }) {
  const score = data.average_score;

  const status = getStatus(score);

  const remaining = Math.max(
    0,
    TARGET_SCORE - score
  );

  const chartData = [
    { value: score },
    { value: 100 - score },
  ];

  return (
    <section className={`${CARD} min-w-0 p-5 sm:p-6`}>

      <h2 className="text-lg font-semibold text-slate-800">
        Overall Performance
      </h2>

      <p className="text-sm text-slate-500 mt-1">
        Your average quiz score
      </p>

      <div className="relative h-56 w-full mt-3">

        <ResponsiveContainer width="100%" height="100%">

          <PieChart>

            <Pie
              data={chartData}
              dataKey="value"
              cx="50%"
              cy="50%"
              innerRadius="72%"
              outerRadius="90%"
              startAngle={90}
              endAngle={-270}
              stroke="none"
              animationDuration={900}
            >
              <Cell fill={status.color} />
              <Cell fill="#F1F5F9" />
            </Pie>

          </PieChart>

        </ResponsiveContainer>

        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">

          <span className="text-3xl font-bold text-slate-800">
            <AnimatedCounter value={score} suffix="%" />
          </span>

          <span className="text-xs text-slate-500 mt-1">
            Average Score
          </span>

        </div>

      </div>

      <div className="text-center">

        <span
          className={`inline-flex px-4 py-2 rounded-full
            text-sm font-semibold ${status.badge}`}
        >
          {status.label}
        </span>

        <p className="text-sm text-slate-500 mt-3">
          {status.message}
        </p>

      </div>

      <div className="border-t border-slate-100 mt-5 pt-4 space-y-3 text-sm">

        <div className="flex justify-between">
          <span className="text-slate-500">
            Target Score
          </span>

          <span className="font-semibold text-slate-800">
            {TARGET_SCORE}%
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-slate-500">
            Correct Answers
          </span>

          <span className="font-semibold text-slate-800">
            {data.total_correct} / {data.total_questions}
          </span>
        </div>

        {remaining > 0 ? (
          <div className="flex justify-between">

            <span className="text-slate-500">
              Gap to Target
            </span>

            <span className="text-amber-600 font-semibold">
              {Number(remaining.toFixed(1))} pts
            </span>

          </div>
        ) : (
          <div className="flex items-center gap-2 text-emerald-600">
            <CircleCheck size={17} />
            Target Achieved
          </div>
        )}

      </div>

    </section>
  );
}


// ============================================
// QUIZ HISTORY
// ============================================

function QuizHistory({ history }) {
  const [page, setPage] = useState(1);

  const sortedHistory = [...history].reverse();

  const totalPages = Math.ceil(
    sortedHistory.length / PAGE_SIZE
  );

  const start = (page - 1) * PAGE_SIZE;

  const visibleHistory = sortedHistory.slice(
    start,
    start + PAGE_SIZE
  );

  return (
    <section className={`${CARD} overflow-hidden`}>

      <div className="flex items-center justify-between gap-3 p-5 sm:p-6">

        <div className="flex items-center gap-3">

          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <History size={23} />
          </div>

          <div>
            <h2 className="text-lg font-semibold text-slate-800">
              Quiz History
            </h2>

            <p className="text-sm text-slate-500 mt-1">
              Review your previous quiz attempts
            </p>
          </div>

        </div>

        <span className="bg-slate-100 text-slate-600 px-3 py-2 text-xs rounded-lg shrink-0">
          {history.length} Attempts
        </span>

      </div>

      <div className="overflow-x-auto">

        <table className="w-full min-w-[720px] text-left">

          <thead className="bg-slate-50 border-y border-slate-100">

            <tr className="text-xs font-semibold text-slate-500 uppercase tracking-wide">

              <th className="px-6 py-4">Document</th>
              <th className="px-4 py-4">Date</th>
              <th className="px-4 py-4">Correct</th>
              <th className="px-4 py-4">Score</th>
              <th className="px-4 py-4">Status</th>
              <th className="px-6 py-4">Action</th>

            </tr>

          </thead>

          <tbody className="divide-y divide-slate-100">

            {visibleHistory.map((quiz) => {
              const status = getStatus(quiz.score);

              return (
                <tr
                  key={quiz.quiz_id}
                  className="hover:bg-slate-50 transition-colors"
                >

                  <td className="px-6 py-4">

                    <div className="flex items-center gap-3">

                      <div
                        className={`w-9 h-9 rounded-lg flex
                          items-center justify-center shrink-0 ${
                          quiz.document_id
                            ? 'bg-blue-50 text-blue-600'
                            : 'bg-slate-100 text-slate-400'
                        }`}
                      >
                        <FileText size={18} />
                      </div>

                      <span
                        title={quiz.filename}
                        className={`text-sm font-medium max-w-48 truncate ${
                          quiz.document_id
                            ? 'text-slate-700'
                            : 'text-slate-400 italic'
                        }`}
                      >
                        {quiz.filename}
                      </span>

                    </div>

                  </td>

                  <td className="px-4 py-4 whitespace-nowrap">

                    <p className="text-sm text-slate-700">
                      {quiz.date}
                    </p>

                    <p className="text-xs text-slate-400 mt-1">
                      {quiz.time}
                    </p>

                  </td>

                  <td className="px-4 py-4 text-sm text-slate-600 whitespace-nowrap">
                    {quiz.correct} / {quiz.total}
                  </td>

                  <td className="px-4 py-4 font-bold text-slate-800 text-sm">
                    {quiz.score}%
                  </td>

                  <td className="px-4 py-4">

                    <span
                      className={`inline-flex px-3 py-1.5 rounded-full
                        text-xs font-medium whitespace-nowrap ${status.badge}`}
                    >
                      {status.label}
                    </span>

                  </td>

                  <td className="px-6 py-4">

                    {quiz.document_id ? (
                      <Link
                        to={`/document/${quiz.document_id}`}
                        className="inline-flex items-center gap-1.5 text-blue-600 hover:text-blue-800 text-sm font-medium whitespace-nowrap"
                      >
                        Open PDF
                        <ExternalLink size={14} />
                      </Link>
                    ) : (
                      <span className="text-xs text-slate-400">
                        Unavailable
                      </span>
                    )}

                  </td>

                </tr>
              );
            })}

          </tbody>

        </table>

      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 p-5 border-t border-slate-100">

        <p className="text-xs sm:text-sm text-slate-500">
          Showing {start + 1}–{Math.min(
            start + PAGE_SIZE,
            history.length
          )} of {history.length}
        </p>

        <div className="flex items-center gap-3">

          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage((prev) => prev - 1)}
            aria-label="Previous page"
            className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft size={17} />
          </button>

          <span className="text-sm font-medium text-slate-600">
            {page} / {totalPages}
          </span>

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((prev) => prev + 1)}
            aria-label="Next page"
            className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight size={17} />
          </button>

        </div>

      </div>

    </section>
  );
}


// ============================================
// DOCUMENT-WISE PERFORMANCE
// ============================================

function DocumentPerformance({ documents }) {
  const [showAll, setShowAll] = useState(false);

  const visibleDocuments = showAll
    ? documents
    : documents.slice(0, 5);

  return (
    <section className={`${CARD} p-5 sm:p-6 min-w-0`}>

      <div className="flex items-center gap-3 mb-6">

        <div className="w-11 h-11 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center shrink-0">
          <ChartColumn size={23} />
        </div>

        <div>
          <h2 className="text-lg font-semibold text-slate-800">
            Document Performance
          </h2>

          <p className="text-sm text-slate-500 mt-1">
            Lowest average scores appear first
          </p>
        </div>

      </div>

      {documents.length === 0 ? (
        <p className="text-sm text-slate-500 text-center py-10">
          No available documents with quiz results.
        </p>
      ) : (

        <div className="space-y-6">

          {visibleDocuments.map((doc) => {

            const status = getStatus(doc.average_score);

            return (
              <div key={doc.id}>

                <div className="flex items-center justify-between gap-3 mb-3">

                  <Link
                    to={`/document/${doc.id}`}
                    title={doc.name}
                    className="flex items-center gap-2 min-w-0 text-slate-700 hover:text-blue-600 transition"
                  >
                    <FileText
                      size={18}
                      className="text-blue-500 shrink-0"
                    />

                    <span className="text-sm font-medium truncate">
                      {doc.name}
                    </span>
                  </Link>

                  <span
                    className="font-bold text-sm shrink-0"
                    style={{ color: status.color }}
                  >
                    {doc.average_score}%
                  </span>

                </div>

                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">

                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${doc.average_score}%`,
                      backgroundColor: status.color,
                    }}
                  />

                </div>

                <div className="flex justify-between mt-2 text-xs text-slate-500">

                  <span>
                    {doc.total_quizzes} quizzes
                  </span>

                  <span>
                    Best: {doc.best_score}%
                  </span>

                </div>

              </div>
            );
          })}

        </div>
      )}

      {documents.length > 5 && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="block mx-auto mt-6 text-sm text-blue-600 hover:text-blue-800 font-medium cursor-pointer"
        >
          {showAll
            ? 'Show Less'
            : `View All ${documents.length} Documents`}
        </button>
      )}

    </section>
  );
}


// ============================================
// WEAK TOPICS
// ============================================

function WeakTopics({ topics, onPractice }) {
  const [showAll, setShowAll] = useState(false);

  const maxCount = Math.max(
    1,
    ...topics.map((item) => item.count)
  );

  const visibleTopics = showAll
    ? topics
    : topics.slice(0, 5);

  return (
    <section className={`${CARD} p-5 sm:p-6 min-w-0`}>

      <div className="flex items-center gap-3 mb-6">

        <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
          <Brain size={23} />
        </div>

        <div>

          <h2 className="text-lg font-semibold text-slate-800">
            Topics to Improve
          </h2>

          <p className="text-sm text-slate-500 mt-1">
            Ranked by recorded mistakes
          </p>

        </div>

      </div>

      {topics.length === 0 ? (

        <div className="text-center py-10">

          <CircleCheck
            size={35}
            className="text-emerald-500 mx-auto mb-3"
          />

          <p className="text-sm text-slate-500">
            No weak topics recorded.
          </p>

        </div>

      ) : (

        <div className="space-y-5">

          {visibleTopics.map((item, index) => {

            const priority =
              item.count >= 4
                ? {
                    label: 'High',
                    bar: 'bg-red-500',
                    badge: 'bg-red-50 text-red-700',
                  }
                : item.count >= 2
                ? {
                    label: 'Medium',
                    bar: 'bg-orange-400',
                    badge: 'bg-orange-50 text-orange-700',
                  }
                : {
                    label: 'Low',
                    bar: 'bg-amber-400',
                    badge: 'bg-amber-50 text-amber-700',
                  };

            return (
              <div key={item.topic}>

                <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">

                  <div className="flex items-center gap-2 min-w-0">

                    <span className="w-6 h-6 shrink-0 flex items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">
                      {index + 1}
                    </span>

                    <span
                      title={item.topic}
                      className="text-sm text-slate-700 font-medium break-words min-w-0"
                    >
                      {item.topic}
                    </span>

                  </div>

                  <div className="flex items-center gap-2 shrink-0">

                    <span className="text-xs text-slate-500">
                      {item.count}×
                    </span>

                    <span
                      className={`px-2 py-1 rounded-lg
                        text-xs font-medium ${priority.badge}`}
                    >
                      {priority.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => onPractice(item.topic)}
                      className="
                        inline-flex
                        items-center
                        gap-1.5
                        bg-violet-50
                        text-violet-700
                        hover:bg-violet-600
                        hover:text-white
                        border border-violet-100
                        px-3 py-1.5
                        rounded-lg
                        text-xs
                        font-medium
                        transition-all
                        duration-200
                        cursor-pointer
                      "
                    >

                      <Target size={13} />

                      Practice

                    </button>

                  </div>

                </div>

                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">

                  <div
                    className={`h-full rounded-full ${priority.bar}`}
                    style={{
                      width: `${(item.count / maxCount) * 100}%`,
                    }}
                  />

                </div>

              </div>
            );
          })}

        </div>
      )}

      {topics.length > 5 && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="block mx-auto text-blue-600 hover:text-blue-800 text-sm font-medium mt-6 cursor-pointer"
        >
          {showAll
            ? 'Show Less'
            : `View All ${topics.length} Topics`}
        </button>
      )}

    </section>
  );
}


// ============================================
// STUDY ACTIVITY HEATMAP
// ============================================

function ActivityHeatmap({ data }) {
  const scrollRef = useRef(null);

  const activity = data.activity;

  const [selectedDay, setSelectedDay] = useState(null);

  const getColor = (count) => {
    if (count >= 4) return 'bg-emerald-700';
    if (count >= 3) return 'bg-emerald-500';
    if (count >= 2) return 'bg-emerald-400';
    if (count >= 1) return 'bg-emerald-200';

    return 'bg-slate-100';
  };

  const formatDate = (date) => {
    return new Date(`${date}T00:00:00Z`)
      .toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      });
  };

  // Align activity columns from Monday to Sunday
  const firstDay = activity.length
    ? (
        new Date(
          `${activity[0].date}T00:00:00Z`
        ).getUTCDay() + 6
      ) % 7
    : 0;

  const cells = [
    ...Array(firstDay).fill(null),
    ...activity,
  ];

  const weeks = [];

  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  const busiestDay = activity.reduce(
    (best, item) =>
      item.count > best.count ? item : best,
    { count: 0, date: null }
  );

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollLeft =
        scrollRef.current.scrollWidth;
    }
  }, [activity]);

  return (
    <section className={`${CARD} p-5 sm:p-6 min-w-0`}>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">

        <div className="flex items-center gap-3">

          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Activity size={23} />
          </div>

          <div>

            <h2 className="text-lg font-semibold text-slate-800">
              Study Activity
            </h2>

            <p className="text-sm text-slate-500 mt-1">
              Your daily quiz activity
            </p>

          </div>

        </div>

        <span className="text-sm font-medium text-emerald-600">
          {data.total_quizzes} quizzes completed
        </span>

      </div>


      {/* Activity Calendar */}

      <div
        ref={scrollRef}
        className="overflow-x-auto pb-3"
      >

        <div className="flex gap-3 w-max">

          <div className="grid grid-rows-7 gap-1.5 pt-7">

            {['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map(
              (day, index) => (
                <span
                  key={index}
                  className="text-xs text-slate-400 h-3.5 leading-[14px]"
                >
                  {day}
                </span>
              )
            )}

          </div>

          <div className="flex gap-1.5">

            {weeks.map((week, weekIndex) => {

              const firstRealDay = week.find(Boolean);

              const monthStart = week.find(
                (day) => day && day.date.endsWith('-01')
              );

              const labelDay =
                monthStart || (
                  weekIndex === 0 ? firstRealDay : null
                );

              const monthLabel = labelDay
                ? new Date(
                    `${labelDay.date}T00:00:00Z`
                  ).toLocaleDateString('en-US', {
                    month: 'short',
                    timeZone: 'UTC',
                  })
                : '';

              return (
                <div key={weekIndex}>

                  <div className="h-7 w-3.5 text-xs text-slate-400 whitespace-nowrap">
                    {weekIndex === 1 && monthStart
                      ? ''
                      : monthLabel}
                  </div>

                  <div className="grid grid-rows-7 gap-1.5">

                    {week.map((day, dayIndex) => {

                      if (!day) {
                        return (
                          <div
                            key={dayIndex}
                            className="w-3.5 h-3.5"
                          />
                        );
                      }

                      const description =
                        `${formatDate(day.date)} — ` +
                        `${day.count} quizzes`;

                      return (
                        <button
                          key={day.date}
                          type="button"
                          title={description}
                          aria-label={description}
                          onClick={() => setSelectedDay(day)}
                          onFocus={() => setSelectedDay(day)}
                          onMouseEnter={() => setSelectedDay(day)}
                          className={`
                            w-3.5 h-3.5 rounded-[3px]
                            cursor-pointer
                            hover:ring-2
                            hover:ring-emerald-300
                            focus:ring-2
                            focus:ring-blue-400
                            transition
                            ${getColor(day.count)}
                          `}
                        />
                      );
                    })}

                  </div>

                </div>
              );
            })}

          </div>

        </div>

      </div>


      {/* Heatmap Legend */}

      <div className="flex flex-wrap gap-3 items-center justify-between mt-3">

        <p className="text-xs text-slate-500">

          {selectedDay
            ? `${formatDate(selectedDay.date)} — ${selectedDay.count} quizzes`
            : 'Select a day to see its activity'}

        </p>

        <div className="flex items-center gap-1.5">

          <span className="text-xs text-slate-400 mr-1">
            Less
          </span>

          {[0, 1, 2, 3, 4].map((count) => (
            <span
              key={count}
              title={count === 4 ? '4+ quizzes' : `${count} quizzes`}
              className={`w-3.5 h-3.5 rounded-[3px] ${getColor(count)}`}
            />
          ))}

          <span className="text-xs text-slate-400 ml-1">
            More
          </span>

        </div>

      </div>


      {/* Study Statistics */}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-100 pt-6 mt-6">

        <div className="bg-orange-50 rounded-xl p-4">

          <Flame size={21} className="text-orange-500 mb-3" />

          <p className="text-xs text-slate-500">
            Current Streak
          </p>

          <p className="text-xl font-bold text-slate-800 mt-1">
            {data.study_streak} Days
          </p>

        </div>

        <div className="bg-purple-50 rounded-xl p-4">

          <Award size={21} className="text-purple-500 mb-3" />

          <p className="text-xs text-slate-500">
            Longest Streak
          </p>

          <p className="text-xl font-bold text-slate-800 mt-1">
            {data.longest} Days
          </p>

        </div>

        <div className="bg-blue-50 rounded-xl p-4">

          <CalendarDays size={21} className="text-blue-500 mb-3" />

          <p className="text-xs text-slate-500">
            Active Days
          </p>

          <p className="text-xl font-bold text-slate-800 mt-1">
            {data.active_days}
          </p>

        </div>

        <div className="bg-emerald-50 rounded-xl p-4">

          <Activity size={21} className="text-emerald-500 mb-3" />

          <p className="text-xs text-slate-500">
            Most Active Day
          </p>

          <p className="text-sm font-bold text-slate-800 mt-1">
            {busiestDay.date
              ? formatDate(busiestDay.date)
              : '—'}
          </p>

          <p className="text-xs text-emerald-600 mt-1">
            {busiestDay.count} quizzes
          </p>

        </div>

      </div>

    </section>
  );
}


// ============================================
// LOADING SKELETON
// ============================================

function AnalyticsSkeleton() {
  return (
    <div
      role="status"
      className="space-y-6 motion-safe:animate-pulse"
    >

      <span className="sr-only">
        Loading analytics...
      </span>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

        {[1, 2, 3, 4].map((item) => (
          <div key={item} className={`${CARD} p-5`}>

            <div className="w-11 h-11 bg-slate-200 rounded-xl mb-4" />

            <div className="h-3 bg-slate-200 rounded w-3/4 mb-4" />

            <div className="h-8 bg-slate-200 rounded w-1/2 mb-4" />

            <div className="h-3 bg-slate-100 rounded w-2/3" />

          </div>
        ))}

      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        <div className={`${CARD} p-6 lg:col-span-2`}>

          <div className="h-5 bg-slate-200 rounded w-1/3 mb-8" />

          <div className="h-64 bg-slate-100 rounded-xl" />

        </div>

        <div className={`${CARD} p-6`}>

          <div className="h-5 bg-slate-200 rounded w-1/2 mb-8" />

          <div className="w-40 h-40 rounded-full bg-slate-100 mx-auto" />

        </div>

      </div>

      <div className={`${CARD} p-6`}>

        {[1, 2, 3, 4, 5].map((item) => (
          <div
            key={item}
            className="h-8 bg-slate-100 rounded mb-4"
          />
        ))}

      </div>

    </div>
  );
}


// ============================================
// MAIN ANALYTICS PAGE
// ============================================

export default function Analytics() {
  const [analytics, setAnalytics] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState('');

  const [period, setPeriod] = useState(0);

  const [refreshKey, setRefreshKey] = useState(0);

  // Targeted practice topic
  const [practiceTopic, setPracticeTopic] = useState(null);

  // Refresh mastery after quiz submission
  const [masteryRefreshKey, setMasteryRefreshKey] = useState(0);


  // Fetch analytics whenever the period changes

  useEffect(() => {
    const controller = new AbortController();

    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        setError('');

        const response = await api.get(
          '/pdf/analytics/overview',
          {
            params: {
              days: period,
            },
            signal: controller.signal,
          }
        );

        if (!controller.signal.aborted) {
          setAnalytics(response.data);
        }

      } catch (err) {
        if (controller.signal.aborted) return;

        console.error('Analytics error:', err);

        setError(
          err.response?.status === 401
            ? 'Your session has expired. Please log in again.'
            : 'Unable to load analytics. Please try again.'
        );

      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchAnalytics();

    return () => controller.abort();

  }, [period, refreshKey]);


  const previous = analytics?.previous;

  const refresh = () => {
    setRefreshKey((prev) => prev + 1);
  };


  return (
    <div className="flex min-h-screen bg-slate-50">

      <Sidebar />

      <main className="flex-1 min-w-0 p-4 md:p-8 lg:p-10 pb-28 md:pb-10">

        <div className="max-w-7xl mx-auto">


          {/* =================================
              PAGE HEADER
          ================================= */}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">

            <div>

              <h1 className="text-2xl md:text-3xl font-bold text-slate-800 tracking-tight">
                Performance Analytics
              </h1>

              <p className="text-sm text-slate-500 mt-2">
                Track your progress and discover what to revise next.
              </p>

            </div>


            {/* Date Filter and Refresh */}

            <div className="flex items-center gap-3">

              <div className="relative flex-1 sm:flex-none">

                <CalendarDays
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />

                <select
                  value={period}
                  aria-label="Analytics date range"
                  onChange={(event) =>
                    setPeriod(Number(event.target.value))
                  }
                  className="
                    w-full
                    bg-white
                    border border-slate-200
                    rounded-xl
                    pl-10 pr-5 py-3
                    text-sm font-medium
                    text-slate-700
                    shadow-sm
                    focus:outline-none
                    focus:ring-2
                    focus:ring-blue-200
                    cursor-pointer
                  "
                >
                  {Object.entries(PERIODS).map(
                    ([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    )
                  )}
                </select>

              </div>

              <button
                type="button"
                onClick={refresh}
                disabled={loading}
                aria-label="Refresh analytics"
                className="
                  flex items-center justify-center gap-2
                  bg-white
                  border border-slate-200
                  rounded-xl
                  p-3
                  text-slate-600
                  shadow-sm
                  hover:bg-blue-50
                  hover:text-blue-600
                  transition
                  disabled:opacity-50
                  cursor-pointer
                "
              >
                <RefreshCw
                  size={18}
                  className={loading ? 'animate-spin' : ''}
                />

                <span className="hidden md:inline text-sm font-medium">
                  Refresh
                </span>

              </button>

            </div>

          </div>


          {/* =================================
              LOADING
          ================================= */}

          {loading ? (

            <AnalyticsSkeleton />


          ) : error || !analytics ? (


            /* Error State */

            <div
              role="alert"
              className={`${CARD} p-10 text-center`}
            >

              <AlertCircle
                size={38}
                className="text-red-500 mx-auto mb-4"
              />

              <h2 className="text-lg font-semibold text-slate-800">
                Something went wrong
              </h2>

              <p className="text-slate-500 mt-2 mb-6">
                {error || 'Analytics data is unavailable.'}
              </p>

              <button
                type="button"
                onClick={refresh}
                className="bg-blue-600 text-white px-5 py-2.5 rounded-xl hover:bg-blue-700 transition cursor-pointer"
              >
                Try Again
              </button>

            </div>


          ) : analytics.total_quizzes === 0 ? (


            /* Empty State */

            <div className={`${CARD} py-16 px-6 text-center`}>

              <div className="w-20 h-20 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-6">

                <ChartNoAxesCombined
                  size={40}
                  className="text-blue-600"
                />

              </div>

              <h2 className="text-2xl font-bold text-slate-800">

                {period === 0
                  ? 'No quiz results yet'
                  : 'No quizzes in this period'}

              </h2>

              <p className="text-slate-500 mt-3 max-w-md mx-auto">

                {period === 0
                  ? 'Complete your first quiz to start tracking your performance.'
                  : 'Choose a different date range to view your previous results.'}

              </p>

              <div className="flex flex-wrap justify-center gap-3 mt-6">

                {period !== 0 && (
                  <button
                    type="button"
                    onClick={() => setPeriod(0)}
                    className="bg-blue-50 text-blue-600 px-5 py-3 rounded-xl hover:bg-blue-100 cursor-pointer"
                  >
                    View All Time
                  </button>
                )}

                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-xl hover:bg-blue-700 transition"
                >
                  <BookOpen size={18} />
                  Go to Documents
                </Link>

              </div>

            </div>


          ) : (

            <div className="space-y-6">


              {/* =================================
                  STATISTICS CARDS
              ================================= */}

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">

                <StatCard
                  title="Total Quizzes"
                  value={analytics.total_quizzes}
                  icon={<ClipboardList size={23} />}
                  iconStyle="bg-blue-50 text-blue-600"
                  description={
                    period === 0
                      ? `${analytics.total_questions} questions attempted`
                      : (
                        <Comparison
                          current={analytics.total_quizzes}
                          previous={previous?.total_quizzes}
                          unit="quizzes"
                        />
                      )
                  }
                />

                <StatCard
                  title="Average Score"
                  value={analytics.average_score}
                  suffix="%"
                  icon={<Target size={23} />}
                  iconStyle="bg-purple-50 text-purple-600"
                  description={
                    period === 0
                      ? 'Across all quizzes'
                      : (
                        <Comparison
                          current={analytics.average_score}
                          previous={previous?.average_score}
                        />
                      )
                  }
                />

                <StatCard
                  title="Best Score"
                  value={analytics.best_score}
                  suffix="%"
                  icon={<Trophy size={23} />}
                  iconStyle="bg-emerald-50 text-emerald-600"
                  description={
                    period === 0
                      ? 'Your personal best'
                      : (
                        <Comparison
                          current={analytics.best_score}
                          previous={previous?.best_score}
                        />
                      )
                  }
                />

                <StatCard
                  title="Study Streak"
                  value={analytics.study_streak}
                  suffix={
                    analytics.study_streak === 1
                      ? ' Day'
                      : ' Days'
                  }
                  icon={<Flame size={23} />}
                  iconStyle="bg-orange-50 text-orange-600"
                  description={`Longest streak: ${analytics.longest} days`}
                />

              </div>


              {/* =================================
                  PERFORMANCE CHARTS
              ================================= */}

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                <PerformanceChart
                  history={analytics.performance_history}
                />

                <PerformanceRing data={analytics} />

              </div>

              {/* =================================
                  AI INSIGHTS & RECOMMENDATIONS
              ================================= */}

              <AIInsights
                key={`insights-${period}-${refreshKey}`}
                analytics={analytics}
                period={period}
              />

              {/* =================================
                  QUIZ HISTORY
              ================================= */}

              <QuizHistory
                key={`history-${period}-${refreshKey}`}
                history={analytics.performance_history}
              />


              {/* =================================
                  DOCUMENTS AND WEAK TOPICS
              ================================= */}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                <DocumentPerformance
                  documents={analytics.documents}
                />

                <WeakTopics
                  topics={analytics.weak_topics}
                  onPractice={setPracticeTopic}
                />
              </div>

              {/* =================================
                  TOPIC MASTERY
              ================================= */}

              <TopicMastery
                refreshKey={`${masteryRefreshKey}-${refreshKey}`}
                onPractice={setPracticeTopic}
              />

              {/* =================================
                  STUDY ACTIVITY
              ================================= */}

              <ActivityHeatmap
                key={`activity-${period}-${refreshKey}`}
                data={analytics}
              />

            </div>

          )}

        </div>

            </main>


      {/* =================================
          TARGETED PRACTICE MODAL
      ================================= */}

      {practiceTopic && (

        <PracticeQuiz

          topic={practiceTopic}

          onClose={() => setPracticeTopic(null)}

          onComplete={() => {

            setMasteryRefreshKey(
              (previous) => previous + 1
            );

          }}

        />

      )}

    </div>
  );
}