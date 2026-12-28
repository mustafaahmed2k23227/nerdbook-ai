import {
  useEffect,
  useState,
} from 'react';

import { Link } from 'react-router-dom';

import {
  CalendarDays,
  ClipboardList,
  CheckCircle2,
  Circle,
  Clock,
  BookOpen,
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  List,
  AlertCircle,
  LoaderCircle,
  X,
  ArrowRight,
  Sparkles,
  Save,
  Target,
  CalendarClock,
  Award,
} from 'lucide-react';

import api from '../api/client';
import AdaptivePlanner from './AdaptivePlanner';
import {
  FocusTools,
  FocusHistory,
} from './Focus';


// ============================================
// CONSTANTS
// ============================================

const DAYS = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
];

const PRIORITIES = {

  1: {
    name: 'Low',
    style: 'bg-emerald-50 text-emerald-700',
  },

  2: {
    name: 'Medium',
    style: 'bg-orange-50 text-orange-700',
  },

  3: {
    name: 'High',
    style: 'bg-red-50 text-red-700',
  },
};

const CARD = `
  bg-white
  border border-slate-200
  rounded-2xl
  shadow-sm
  p-4 sm:p-6
  min-w-0
`;

const INPUT = `
  w-full min-w-0
  border border-slate-200
  bg-white
  rounded-xl
  px-4 py-3
  text-sm text-slate-700
  focus:outline-none
  focus:ring-2
  focus:ring-blue-200
`;

const PRIMARY_BUTTON = `
  inline-flex items-center
  justify-center gap-2
  bg-blue-600 text-white
  px-4 py-2.5
  rounded-xl text-sm font-medium
  hover:bg-blue-700
  transition cursor-pointer
  disabled:opacity-50
`;

const SECONDARY_BUTTON = `
  inline-flex items-center
  justify-center gap-2
  bg-white text-slate-600
  border border-slate-200
  px-4 py-2.5
  rounded-xl text-sm font-medium
  hover:bg-slate-50
  transition cursor-pointer
  disabled:opacity-40
`;


// ============================================
// DATE HELPERS
// ============================================

function toDate(value) {

  return new Date(
    `${value}T00:00:00Z`
  );
}


function addDays(value, amount) {

  const date = toDate(value);

  date.setUTCDate(
    date.getUTCDate() + amount
  );

  return date.toISOString().slice(0, 10);
}


function getWeekday(value) {

  return (
    toDate(value).getUTCDay() + 6
  ) % 7;
}


function shortDate(value) {

  return toDate(value).toLocaleDateString(
    'en-GB',

    {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }
  );
}


function fullDate(value) {

  return toDate(value).toLocaleDateString(
    'en-GB',

    {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }
  );
}


function formatDuration(minutes) {

  const hours = Math.floor(minutes / 60);

  const remaining = minutes % 60;

  if (!hours) return `${remaining} min`;

  if (!remaining) return `${hours}h`;

  return `${hours}h ${remaining}m`;
}


function totalMinutes(tasks) {

  return tasks.reduce(

    (sum, task) => sum + task.minutes,

    0
  );
}


// ============================================
// STATISTICS CARD
// ============================================

function StatCard({
  title,
  value,
  description,
  icon,
  color,
}) {

  return (

    <div
      className={`
        ${CARD}
        transition-all duration-300
        hover:shadow-md
        motion-safe:hover:-translate-y-1
      `}
    >

      <div
        className={`
          w-11 h-11
          rounded-xl
          flex items-center justify-center
          mb-4
          ${color}
        `}
      >

        {icon}

      </div>

      <p className="text-xs sm:text-sm font-medium text-slate-500">

        {title}

      </p>

      <h3 className="text-2xl sm:text-3xl font-bold text-slate-800 mt-2">

        {value}

      </h3>

      <p className="text-xs text-slate-500 mt-3">

        {description}

      </p>

    </div>
  );
}


// ============================================
// WEEKLY CALENDAR
// ============================================

function WeeklyCalendar({
  plan,
  selectedDate,
  setSelectedDate,
}) {

  const settings = plan.settings;

  const weekStart = addDays(
    selectedDate,
    -getWeekday(selectedDate)
  );

  const weekEnd = addDays(
    weekStart,
    6
  );

  return (

    <section className={CARD}>

      {/* Calendar Header */}

      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">

        <div className="flex items-center gap-3">

          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">

            <CalendarDays size={23} />

          </div>

          <div>

            <h2 className="text-lg font-semibold text-slate-800">
              Weekly Schedule
            </h2>

            <p className="text-sm text-slate-500 mt-1">

              {shortDate(weekStart)} – {shortDate(weekEnd)}

            </p>

          </div>

        </div>


        {/* Navigation */}

        <div className="flex items-center gap-2">

          <button
            type="button"
            aria-label="Previous week"
            disabled={weekStart <= settings.start}
            onClick={() =>
              setSelectedDate(
                addDays(weekStart, -1)
              )
            }
            className={SECONDARY_BUTTON}
          >

            <ChevronLeft size={17} />

          </button>


          {plan.today >= settings.start &&
            plan.today <= settings.deadline && (

            <button
              type="button"
              onClick={() =>
                setSelectedDate(plan.today)
              }
              className={SECONDARY_BUTTON}
            >

              Today

            </button>

          )}


          <button
            type="button"
            aria-label="Next week"
            disabled={weekEnd >= settings.deadline}
            onClick={() =>
              setSelectedDate(
                addDays(weekStart, 7)
              )
            }
            className={SECONDARY_BUTTON}
          >

            <ChevronRight size={17} />

          </button>

        </div>

      </div>


      {/* Week Days */}

      <div className="grid grid-cols-7 gap-1.5 sm:gap-3">

        {DAYS.map((day, index) => {

          const date = addDays(
            weekStart,
            index
          );

          const dayTasks = plan.tasks.filter(
            (task) => task.day === date
          );

          const completed = dayTasks.filter(
            (task) => task.done
          ).length;

          const isSelected = selectedDate === date;

          const isToday = plan.today === date;

          const outsidePlan =
            date < settings.start ||
            date > settings.deadline;

          const restDay =
            !settings.weekdays.includes(index);

          const overdue =
            date < plan.today &&
            completed < dayTasks.length;

          let indicator = 'bg-slate-300';

          if (
            dayTasks.length > 0 &&
            completed === dayTasks.length
          ) {

            indicator = 'bg-emerald-400';

          } else if (overdue) {

            indicator = 'bg-red-400';

          } else if (completed > 0) {

            indicator = 'bg-orange-400';

          } else if (dayTasks.length > 0) {

            indicator = 'bg-blue-300';
          }

          return (

            <button
              key={date}
              type="button"
              disabled={outsidePlan}
              aria-pressed={isSelected}
              onClick={() => setSelectedDate(date)}
              className={`
                rounded-xl
                py-3 sm:py-5
                border
                transition-all
                cursor-pointer
                disabled:opacity-30
                disabled:cursor-not-allowed

                ${
                  isSelected

                    ? 'bg-blue-600 border-blue-600 text-white shadow-sm'

                    : 'bg-slate-50 border-slate-100 text-slate-600 hover:bg-blue-50'
                }

                ${
                  isToday
                    ? 'ring-2 ring-blue-300'
                    : ''
                }
              `}
            >

              <p className="text-[10px] sm:text-sm font-medium">

                {day}

              </p>

              <p className="text-base sm:text-2xl font-bold my-2">

                {toDate(date).getUTCDate()}

              </p>

              <p className="text-[10px] sm:text-xs">

                {outsidePlan

                  ? '—'

                  : dayTasks.length > 0

                  ? `${completed}/${dayTasks.length}`

                  : restDay

                  ? 'Rest'

                  : 'Free'}

              </p>

              <span
                className={`
                  block w-2 h-2
                  rounded-full mx-auto mt-3
                  ${indicator}
                `}
              />

              {date === settings.deadline && (

                <span className="block text-[10px] mt-1">
                  Due
                </span>

              )}

            </button>

          );
        })}

      </div>


      {/* Calendar Legend */}

      <div className="flex flex-wrap gap-4 sm:gap-6 mt-6 text-xs text-slate-500">

        <span className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
          Completed
        </span>

        <span className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-400" />
          In Progress
        </span>

        <span className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-300" />
          Scheduled
        </span>

        <span className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
          Overdue
        </span>

        <span className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
          No Tasks
        </span>

      </div>

    </section>
  );
}


// ============================================
// INDIVIDUAL STUDY TASK
// ============================================

function StudyTaskCard({
  task,
  plan,
  updateTask,
  busy,
}) {

  const [editing, setEditing] = useState(false);

  const [title, setTitle] = useState(task.title);

  const [day, setDay] = useState(task.day);

  const overdue =
    task.day < plan.today &&
    !task.done;

  const priority = PRIORITIES[task.priority];


  const saveChanges = async () => {

    if (!title.trim() || !day) return;

    const success = await updateTask(

      task.id,

      {
        title: title.trim(),
        day,
      }
    );

    if (success) {

      setEditing(false);
    }
  };


  if (editing) {

    return (

      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 space-y-4">

        <div>

          <label className="block text-sm font-medium text-slate-700 mb-2">
            Task Title
          </label>

          <input
            type="text"
            maxLength={240}
            value={title}
            onChange={(event) =>
              setTitle(event.target.value)
            }
            className={INPUT}
          />

        </div>

        <div>

          <label className="block text-sm font-medium text-slate-700 mb-2">
            Study Date
          </label>

          <input
            type="date"
            min={plan.settings.start}
            max={plan.settings.deadline}
            value={day}
            onChange={(event) =>
              setDay(event.target.value)
            }
            className={INPUT}
          />

        </div>

        <div className="flex flex-wrap gap-3">

          <button
            type="button"
            onClick={saveChanges}
            disabled={busy || !title.trim() || !day}
            className={PRIMARY_BUTTON}
          >

            <Save size={16} />

            Save Changes

          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => {

              setTitle(task.title);

              setDay(task.day);

              setEditing(false);
            }}
            className={SECONDARY_BUTTON}
          >

            Cancel

          </button>

        </div>

      </div>
    );
  }


  return (

    <div
      className={`
        flex items-start gap-3
        rounded-xl border
        p-4 transition-all

        ${
          task.done

            ? 'bg-emerald-50/60 border-emerald-100'

            : overdue

            ? 'bg-red-50/50 border-red-100'

            : 'bg-white border-slate-200 hover:border-blue-200'
        }
      `}
    >

      {/* Completion Button */}

      <button
        type="button"
        role="checkbox"
        aria-checked={task.done}
        aria-label={`Complete ${task.title}`}
        disabled={busy}
        onClick={() =>
          updateTask(
            task.id,
            {
              done: !task.done,
            }
          )
        }
        className="shrink-0 mt-0.5 cursor-pointer disabled:opacity-50"
      >

        {task.done ? (

          <CheckCircle2
            size={23}
            className="text-emerald-500"
          />

        ) : (

          <Circle
            size={23}
            className="text-slate-300 hover:text-blue-500"
          />

        )}

      </button>


      {/* Task Information */}

      <div className="flex-1 min-w-0">

        <h3
          className={`
            text-sm sm:text-base
            font-semibold break-words

            ${
              task.done

                ? 'line-through text-slate-400'

                : 'text-slate-800'
            }
          `}
        >

          {task.title}

        </h3>

        <p className="text-sm text-slate-500 leading-relaxed mt-2 break-words">

          {task.notes}

        </p>


        {/* Task Details */}

        <div className="flex flex-wrap items-center gap-3 mt-4">

          <span
            className={`
              text-xs font-medium
              rounded-lg px-2.5 py-1
              ${priority.style}
            `}
          >

            {priority.name}

          </span>

          <span className="flex items-center gap-1 text-xs text-slate-500">

            <Clock size={14} />

            {task.minutes} min

          </span>

          <span className="flex items-center gap-1 text-xs text-slate-500">

            <CalendarDays size={14} />

            {shortDate(task.day)}

          </span>


          {overdue && (

            <span className="text-xs font-medium text-red-600">

              Overdue

            </span>

          )}


          {task.done && (

            <span className="text-xs font-medium text-emerald-600">

              Completed

            </span>

          )}

        </div>


        {/* Associated PDF */}

        {task.document_id && (

          <Link
            to={`/document/${task.document_id}`}
            className="inline-flex items-center gap-1.5 text-blue-600 text-sm font-medium hover:text-blue-800 mt-4"
          >

            <BookOpen size={16} />

            Open PDF

            <ArrowRight size={14} />

          </Link>

        )}

        <FocusTools task={task} />
      </div>


      {/* Edit Task */}

      <button
        type="button"
        aria-label="Edit task"
        disabled={busy}
        onClick={() => setEditing(true)}
        className="p-2 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer shrink-0"
      >

        <Pencil size={17} />

      </button>

    </div>
  );
}


// ============================================
// CIRCULAR PROGRESS CARD
// ============================================

function ProgressCard({
  completed,
  total,
  remainingMinutes,
  overdueCount,
}) {

  const percentage = total
    ? Math.round((completed / total) * 100)
    : 0;

  const radius = 78;

  const circumference =
    2 * Math.PI * radius;

  const offset =
    circumference -
    (percentage / 100) * circumference;


  return (

    <section className={CARD}>

      <div className="flex items-center gap-3">

        <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">

          <Target size={21} />

        </div>

        <h2 className="text-lg font-semibold text-slate-800">

          Plan Progress

        </h2>

      </div>


      {/* Circular Progress */}

      <div className="relative w-48 max-w-full aspect-square mx-auto my-6">

        <svg
          viewBox="0 0 200 200"
          className="w-full h-full -rotate-90"
          aria-hidden="true"
        >

          <circle
            cx="100"
            cy="100"
            r={radius}
            fill="none"
            stroke="#F1F5F9"
            strokeWidth="16"
          />

          <circle
            cx="100"
            cy="100"
            r={radius}
            fill="none"
            stroke={
              percentage === 100
                ? '#10B981'
                : '#2563EB'
            }
            strokeWidth="16"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{
              transition:
                'stroke-dashoffset 0.6s ease',
            }}
          />

        </svg>


        <div className="absolute inset-0 flex flex-col items-center justify-center">

          <span className="text-3xl font-bold text-slate-800">

            {percentage}%

          </span>

          <span className="text-xs text-slate-500 mt-1">

            Completed

          </span>

        </div>

      </div>


      {/* Status */}

      <div className="text-center mb-6">

        {percentage === 100 ? (

          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 text-emerald-700 text-sm font-medium">

            <Award size={17} />

            Plan Completed

          </span>

        ) : overdueCount > 0 ? (

          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-orange-50 text-orange-700 text-sm font-medium">

            <AlertCircle size={17} />

            Behind Schedule

          </span>

        ) : (

          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 text-blue-700 text-sm font-medium">

            <CheckCircle2 size={17} />

            On Track

          </span>

        )}

      </div>


      {/* Progress Details */}

      <div className="border-t border-slate-100 pt-5 space-y-4">

        <div className="flex justify-between text-sm">

          <span className="text-slate-500">
            Completed
          </span>

          <span className="font-semibold text-slate-800">
            {completed} / {total}
          </span>

        </div>

        <div className="flex justify-between text-sm">

          <span className="text-slate-500">
            Remaining
          </span>

          <span className="font-semibold text-slate-800">
            {total - completed}
          </span>

        </div>

        <div className="flex justify-between text-sm">

          <span className="text-slate-500">
            Study Time Left
          </span>

          <span className="font-semibold text-slate-800">
            {formatDuration(remainingMinutes)}
          </span>

        </div>

        <div className="flex justify-between text-sm">

          <span className="text-slate-500">
            Overdue Tasks
          </span>

          <span
            className={`font-semibold ${
              overdueCount > 0
                ? 'text-red-500'
                : 'text-emerald-600'
            }`}
          >
            {overdueCount}
          </span>

        </div>

      </div>

    </section>
  );
}


// ============================================
// UPCOMING AND OVERDUE TASKS
// ============================================

function TaskSummary({
  title,
  tasks,
  overdue,
  onSelect,
}) {

  return (

    <section className={CARD}>

      <div className="flex items-center justify-between gap-3 mb-5">

        <div className="flex items-center gap-2">

          {overdue ? (

            <AlertCircle
              size={20}
              className="text-red-500"
            />

          ) : (

            <CalendarClock
              size={20}
              className="text-blue-500"
            />

          )}

          <h3 className="font-semibold text-slate-800">

            {title}

          </h3>

        </div>

        <span
          className={`
            text-xs font-semibold
            px-2.5 py-1 rounded-lg

            ${
              overdue

                ? 'bg-red-50 text-red-600'

                : 'bg-blue-50 text-blue-600'
            }
          `}
        >

          {tasks.length}

        </span>

      </div>


      {tasks.length === 0 ? (

        <p className="text-sm text-slate-400 py-3">

          {overdue
            ? 'You have no overdue tasks.'
            : 'No upcoming tasks.'}

        </p>

      ) : (

        <div className="space-y-3">

          {tasks.slice(0, 4).map((task) => (

            <button
              type="button"
              key={task.id}
              onClick={() => onSelect(task.day)}
              className="w-full text-left rounded-xl bg-slate-50 p-3 hover:bg-blue-50 transition cursor-pointer"
            >

              <p className="text-sm font-medium text-slate-700 break-words">

                {task.title}

              </p>

              <div className="flex justify-between gap-2 mt-2 text-xs text-slate-500">

                <span>
                  {shortDate(task.day)}
                </span>

                <span>
                  {task.minutes} min
                </span>

              </div>

            </button>

          ))}

        </div>

      )}

    </section>
  );
}


// ============================================
// MAIN PLANNER DASHBOARD
// ============================================

export default function PlannerDashboard({
  initialPlanId,
  onNewPlan,
  onEmpty,
}) {

  const [plan, setPlan] = useState(null);

  const [savedPlans, setSavedPlans] = useState([]);

  const [selectedDate, setSelectedDate] =
    useState('');

  const [view, setView] = useState('week');

  const [filter, setFilter] = useState('all');

  const [loading, setLoading] = useState(true);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState('');

  const [renaming, setRenaming] = useState(false);

  const [newName, setNewName] = useState('');

  const [deleteModal, setDeleteModal] =
    useState(false);

  const [retry, setRetry] = useState(0);


  // ==========================================
  // SELECT INITIAL CALENDAR DATE
  // ==========================================

  const getInitialDate = (data) => {

    if (data.today < data.settings.start) {

      return data.settings.start;
    }

    if (data.today > data.settings.deadline) {

      return data.settings.deadline;
    }

    return data.today;
  };


  // ==========================================
  // INITIAL DATA LOADING
  // ==========================================

  useEffect(() => {

    const controller = new AbortController();

    const loadDashboard = async () => {

      try {

        setLoading(true);

        setError('');

        const response = await api.get(
          '/plans/saved',

          {
            params: {
              plan_id: initialPlanId,
            },

            signal: controller.signal,
          }
        );

        if (controller.signal.aborted) return;

        const data = response.data;

        setSavedPlans(data.plans);

        setPlan(data.plan);

        if (data.plan) {

          setSelectedDate(
            getInitialDate(data.plan)
          );
        }

      } catch (err) {

        if (controller.signal.aborted) return;

        console.error(err);

        setError(
          'Unable to load your saved study plans.'
        );

      } finally {

        if (!controller.signal.aborted) {

          setLoading(false);
        }
      }
    };

    loadDashboard();

    return () => controller.abort();

  }, [initialPlanId, retry]);


  // ==========================================
  // SWITCH STUDY PLANS
  // ==========================================

  const switchPlan = async (id) => {

    if (busy) return;

    try {

      setBusy(true);

      setError('');

      const response = await api.get(
        '/plans/saved',

        {
          params: {
            plan_id: id,
          },
        }
      );

      const data = response.data;

      setSavedPlans(data.plans);

      setPlan(data.plan);

      if (!data.plan) {

        onEmpty();

        return;
      }

      setSelectedDate(
        getInitialDate(data.plan)
      );

      setRenaming(false);

      setFilter('all');

      setView('week');

    } catch (err) {

      console.error(err);

      setError(
        'Unable to switch study plans.'
      );

    } finally {

      setBusy(false);
    }
  };


  // ==========================================
  // UPDATE TASK
  // ==========================================

  const updateTask = async (taskId, changes) => {

    if (busy) return false;

    const previousPlan = plan;

    setBusy(true);

    setError('');

    // Immediately update completion status

    if (typeof changes.done === 'boolean') {

      setPlan((previous) => ({

        ...previous,

        tasks: previous.tasks.map((task) =>

          task.id === taskId

            ? {
                ...task,
                ...changes,
              }

            : task
        ),
      }));
    }

    try {

      await api.patch(

        `/plans/saved/${plan.id}/tasks/${taskId}`,

        changes
      );

      // Update titles and scheduled dates locally

      if (typeof changes.done !== 'boolean') {

        setPlan((previous) => ({

          ...previous,

          tasks: previous.tasks

            .map((task) =>

              task.id === taskId

                ? {
                    ...task,
                    ...changes,
                  }

                : task
            )

            .sort(
              (a, b) =>
                a.day.localeCompare(b.day) ||
                a.id - b.id
            ),
        }));

        if (changes.day) {

          setSelectedDate(changes.day);
        }
      }

      return true;

    } catch (err) {

      console.error(err);

      setPlan(previousPlan);

      const detail =
        err.response?.data?.detail;

      setError(

        typeof detail === 'string'

          ? detail

          : 'Unable to update this task.'
      );

      return false;

    } finally {

      setBusy(false);
    }
  };


  // ==========================================
  // RENAME PLAN
  // ==========================================

  const renamePlan = async () => {

    if (!newName.trim() || busy) return;

    try {

      setBusy(true);

      setError('');

      await api.patch(

        `/plans/saved/${plan.id}`,

        {
          name: newName.trim(),
        }
      );

      setPlan((previous) => ({

        ...previous,

        name: newName.trim(),
      }));

      setSavedPlans((previous) =>

        previous.map((item) =>

          item.id === plan.id

            ? {
                ...item,
                name: newName.trim(),
              }

            : item
        )
      );

      setRenaming(false);

    } catch (err) {

      console.error(err);

      setError(
        'Unable to rename the study plan.'
      );

    } finally {

      setBusy(false);
    }
  };


  // ==========================================
  // DELETE PLAN
  // ==========================================

  const deletePlan = async () => {

    if (busy) return;

    try {

      setBusy(true);

      setError('');

      await api.delete(
        `/plans/saved/${plan.id}`
      );

      setDeleteModal(false);

      const remaining = savedPlans.filter(
        (item) => item.id !== plan.id
      );

      setSavedPlans(remaining);

      setPlan(null);

      if (remaining.length === 0) {

        onEmpty();

        return;
      }

      const response = await api.get(
        '/plans/saved',

        {
          params: {
            plan_id: remaining[0].id,
          },
        }
      );

      const data = response.data;

      setPlan(data.plan);

      setSavedPlans(data.plans);

      if (data.plan) {

        setSelectedDate(
          getInitialDate(data.plan)
        );

      } else {

        onEmpty();
      }

      setFilter('all');

      setView('week');

      setRenaming(false);

    } catch (err) {

      console.error(err);

      setDeleteModal(false);

      setError(
        'Unable to update your saved plans. Please refresh.'
      );

    } finally {

      setBusy(false);
    }
  };


  // ==========================================
  // LOADING STATE
  // ==========================================

  if (loading) {

    return (

      <div className="space-y-6 motion-safe:animate-pulse">

        <div className="h-20 rounded-2xl bg-white border border-slate-200" />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

          {[1, 2, 3, 4].map((item) => (

            <div
              key={item}
              className="h-44 bg-white border border-slate-200 rounded-2xl p-5"
            >

              <div className="w-11 h-11 bg-slate-200 rounded-xl mb-5" />

              <div className="h-3 bg-slate-200 rounded w-3/4 mb-4" />

              <div className="h-7 bg-slate-200 rounded w-1/2" />

            </div>

          ))}

        </div>

        <div className="h-56 bg-white border border-slate-200 rounded-2xl" />

        <div className="h-72 bg-white border border-slate-200 rounded-2xl" />

      </div>
    );
  }


  if (!plan) {

    return (

      <div className={`${CARD} text-center py-12`}>

        <AlertCircle
          size={38}
          className="text-blue-500 mx-auto mb-4"
        />

        <p className="text-slate-500 mb-5">

          {error || 'No saved plans available.'}

        </p>

        <button
          type="button"
          onClick={() =>

            error

              ? setRetry((previous) => previous + 1)

              : onEmpty()
          }
          className={PRIMARY_BUTTON}
        >

          {error ? 'Try Again' : 'Create New Plan'}

        </button>

      </div>
    );
  }


  // ==========================================
  // CALCULATE STATISTICS
  // ==========================================

  const tasks = plan.tasks;

  const totalTasks = tasks.length;

  const completedTasks = tasks.filter(
    (task) => task.done
  );

  const pendingTasks = tasks.filter(
    (task) => !task.done
  );

  const overdueTasks = pendingTasks.filter(
    (task) => task.day < plan.today
  );

  const upcomingTasks = pendingTasks.filter(
    (task) => task.day > plan.today
  );

  const completionPercentage = totalTasks

    ? Math.round(
        completedTasks.length / totalTasks * 100
      )

    : 0;

  const daysLeft = Math.max(

    0,

    Math.ceil(

      (
        toDate(plan.settings.deadline) -
        toDate(plan.today)
      ) / 86400000
    )
  );

  const remainingMinutes =
    totalMinutes(pendingTasks);


  // ==========================================
  // TASK FILTERING
  // ==========================================

  let visibleTasks = view === 'week'

    ? tasks.filter(
        (task) => task.day === selectedDate
      )

    : tasks;

  if (filter === 'completed') {

    visibleTasks = visibleTasks.filter(
      (task) => task.done
    );
  }

  if (filter === 'pending') {

    visibleTasks = visibleTasks.filter(
      (task) => !task.done
    );
  }

  if (filter === 'overdue') {

    visibleTasks = visibleTasks.filter(
      (task) =>
        !task.done &&
        task.day < plan.today
    );
  }


 const openTaskDay = (day) => {

  setSelectedDate(day);

  setFilter('all');

  setView('week');

  requestAnimationFrame(() => {

    document.getElementById(
      'planner-tasks'
    )?.scrollIntoView({

      behavior: 'smooth',

      block: 'start',
    });
  });
};

  // ==========================================
  // DASHBOARD LAYOUT
  // ==========================================

  return (

    <div className="space-y-6">


      {/* ERROR MESSAGE */}

      {error && (

        <div
          role="alert"
          className="sticky top-3 z-20 flex justify-between items-center gap-3 bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700"
        >

          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Dismiss error"
          >

            <X size={18} />

          </button>

        </div>

      )}


      {/* ======================================
          STUDY PLAN MANAGEMENT
      ====================================== */}

      <section className={CARD}>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">

          <div className="flex-1 min-w-0">

            <p className="text-xs text-slate-500 mb-2">

              My Study Plans

            </p>

            <select
              value={plan.id}
              disabled={busy}
              aria-label="Select saved study plan"
              onChange={(event) =>
                switchPlan(
                  Number(event.target.value)
                )
              }
              className={`${INPUT} max-w-md`}
            >

              {savedPlans.map((item) => (

                <option
                  key={item.id}
                  value={item.id}
                >

                  {item.name}

                </option>

              ))}

            </select>

          </div>


          {/* Actions */}

          <div className="flex flex-wrap gap-3">

            <button
              type="button"
              disabled={busy}
              onClick={() => {

                setNewName(plan.name);

                setRenaming(!renaming);
              }}
              className={SECONDARY_BUTTON}
            >

              <Pencil size={16} />

              Rename

            </button>


            <button
              type="button"
              disabled={busy}
              onClick={() => setDeleteModal(true)}
              className="inline-flex items-center gap-2 bg-red-50 text-red-600 border border-red-100 px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-red-100 transition cursor-pointer"
            >

              <Trash2 size={16} />

              Delete

            </button>


            <button
              type="button"
              disabled={busy}
              onClick={onNewPlan}
              className={PRIMARY_BUTTON}
            >

              <Plus size={18} />

              New Plan

            </button>

          </div>

        </div>


        {/* Rename Form */}

        {renaming && (

          <div className="flex flex-col sm:flex-row gap-3 mt-5">

            <input
              type="text"
              maxLength={100}
              value={newName}
              onChange={(event) =>
                setNewName(event.target.value)
              }
              className={INPUT}
              placeholder="Enter a new plan name"
            />

            <button
              type="button"
              onClick={renamePlan}
              disabled={busy || !newName.trim()}
              className={PRIMARY_BUTTON}
            >

              <Save size={17} />

              Save

            </button>

            <button
              type="button"
              onClick={() => setRenaming(false)}
              className={SECONDARY_BUTTON}
            >
              Cancel
            </button>

          </div>

        )}


        {/* Plan Information */}

        <div className="flex flex-wrap gap-3 sm:gap-5 mt-5 pt-5 border-t border-slate-100 text-xs text-slate-500">

          <span className="flex items-center gap-1.5">

            <Target size={15} />

            {plan.settings.goal}

          </span>

          <span className="flex items-center gap-1.5">

            <CalendarDays size={15} />

            {shortDate(plan.settings.start)}
            {' – '}
            {shortDate(plan.settings.deadline)}

          </span>

          <span className="flex items-center gap-1.5">

            <Clock size={15} />

            {formatDuration(plan.settings.daily)} daily

          </span>

          <span>

            {plan.settings.intensity} Intensity

          </span>

          <span className="flex items-center gap-1.5 text-violet-600">

            <Sparkles size={15} />

            {plan.source === 'AI'
              ? 'AI Generated'
              : 'Standard Plan'}

          </span>

        </div>

      </section>


      {/* ======================================
          STATISTICS CARDS
      ====================================== */}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">

        <StatCard
          title="Total Tasks"
          value={totalTasks}
          description={`${formatDuration(
            totalMinutes(tasks)
          )} scheduled`}
          icon={<ClipboardList size={23} />}
          color="bg-blue-50 text-blue-600"
        />

        <StatCard
          title="Completed"
          value={completedTasks.length}
          description={`${completionPercentage}% completed`}
          icon={<CheckCircle2 size={23} />}
          color="bg-emerald-50 text-emerald-600"
        />

        <StatCard
          title="Remaining"
          value={pendingTasks.length}
          description={`${formatDuration(
            remainingMinutes
          )} remaining`}
          icon={<Clock size={23} />}
          color="bg-violet-50 text-violet-600"
        />

        <StatCard
          title="Days Left"
          value={daysLeft}
          description={
            plan.today > plan.settings.deadline

              ? 'Deadline passed'

              : daysLeft === 0

              ? 'Deadline today'

              : `Until ${shortDate(
                  plan.settings.deadline
                )}`
          }
          icon={<CalendarDays size={23} />}
          color="bg-orange-50 text-orange-600"
        />

      </div>

    {/* ======================================
            PHASE 4 — ADAPTIVE AI PLANNING
        ====================================== */}

        <AdaptivePlanner

        key={plan.id}

        plan={plan}

        busy={busy}

        onApplied={switchPlan}

        onSelect={openTaskDay}

        />

    {/* ======================================
          VIEW SWITCHER
      ====================================== */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <h2 className="text-xl font-bold text-slate-800">

          Study Schedule

        </h2>

        <div className="flex bg-slate-200/70 rounded-xl p-1 gap-1">

          <button
            type="button"
            onClick={() => {

              setView('week');

              setFilter('all');
            }}
            className={`
              flex items-center gap-2
              px-4 py-2 rounded-lg
              text-sm font-medium transition
              cursor-pointer

              ${
                view === 'week'

                  ? 'bg-white text-blue-600 shadow-sm'

                  : 'text-slate-500'
              }
            `}
          >

            <CalendarDays size={17} />

            Weekly

          </button>

          <button
            type="button"
            onClick={() => {

              setView('list');

              setFilter('all');
            }}
            className={`
              flex items-center gap-2
              px-4 py-2 rounded-lg
              text-sm font-medium transition
              cursor-pointer

              ${
                view === 'list'

                  ? 'bg-white text-blue-600 shadow-sm'

                  : 'text-slate-500'
              }
            `}
          >

            <List size={17} />

            List

          </button>

        </div>

      </div>


      {/* ======================================
          WEEKLY CALENDAR
      ====================================== */}

      {view === 'week' && (

        <WeeklyCalendar

          plan={plan}

          selectedDate={selectedDate}

          setSelectedDate={(date) => {

            setSelectedDate(date);

            setFilter('all');
          }}
        />

      )}


      {/* ======================================
          TASKS AND PROGRESS
      ====================================== */}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">


        {/* LEFT SIDE — STUDY TASKS */}

        <section
          id="planner-tasks"
          className={`${CARD} xl:col-span-2`}
        >

          <div className="flex flex-wrap justify-between items-start gap-4 mb-6">

            <div>

              <h2 className="text-lg font-semibold text-slate-800">

                {view === 'list'

                  ? 'All Study Tasks'

                  : selectedDate === plan.today

                  ? "Today's Tasks"

                  : 'Scheduled Tasks'}

              </h2>

              <p className="text-sm text-slate-500 mt-1">

                {view === 'list'

                  ? `${visibleTasks.length} tasks displayed`

                  : fullDate(selectedDate)}

              </p>

            </div>


            {/* Task Filters */}

            <select
              value={filter}
              aria-label="Filter study tasks"
              onChange={(event) =>
                setFilter(event.target.value)
              }
              className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-600 cursor-pointer"
            >

              <option value="all">
                All Tasks
              </option>

              <option value="pending">
                Pending
              </option>

              <option value="completed">
                Completed
              </option>

              <option value="overdue">
                Overdue
              </option>

            </select>

          </div>


          {visibleTasks.length === 0 ? (

            <div className="text-center py-12">

              <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-500 flex items-center justify-center mx-auto mb-4">

                <BookOpen size={30} />

              </div>

              <h3 className="font-semibold text-slate-700">

                No tasks to display

              </h3>

              <p className="text-sm text-slate-500 mt-2">

                {filter !== 'all'

                  ? 'Try changing your task filter.'

                  : 'There are no study sessions scheduled for this day.'}

              </p>

            </div>

          ) : (

            <div className="space-y-4">

              {visibleTasks.map((task) => (

                <StudyTaskCard

                  key={task.id}

                  task={task}

                  plan={plan}

                  updateTask={updateTask}

                  busy={busy}
                />

              ))}

            </div>

          )}

        </section>


        {/* RIGHT SIDE — PROGRESS */}

        <div className="space-y-6">

          <ProgressCard

            completed={completedTasks.length}

            total={totalTasks}

            remainingMinutes={remainingMinutes}

            overdueCount={overdueTasks.length}
          />


          <TaskSummary

            title="Overdue Tasks"

            tasks={overdueTasks}

            overdue={true}

            onSelect={openTaskDay}
          />


          <TaskSummary

            title="Upcoming Tasks"

            tasks={upcomingTasks}

            overdue={false}

            onSelect={openTaskDay}
          />

        </div>

      </div>

    {/* ======================================
        PHASE 3 — STUDY SESSION HISTORY
        ====================================== */}

        <FocusHistory />

    {/* ======================================
          COMPLETION MESSAGE
      ====================================== */}

      {completionPercentage === 100 && (

        <div className="bg-gradient-to-r from-emerald-50 to-green-50 border border-emerald-200 rounded-2xl p-6 text-center">

          <Award
            size={44}
            className="text-emerald-600 mx-auto mb-4"
          />

          <h2 className="text-xl font-bold text-emerald-800">

            Congratulations!

          </h2>

          <p className="text-sm text-emerald-700 mt-2">

            You have completed every task in
            your study plan.

          </p>

          <Link
            to="/analytics"
            className="inline-flex items-center gap-2 bg-emerald-600 text-white px-5 py-3 mt-5 rounded-xl hover:bg-emerald-700 transition"
          >

            View Performance Analytics

            <ArrowRight size={17} />

          </Link>

        </div>

      )}

      {/* ======================================
          DELETE CONFIRMATION
      ====================================== */}

      {deleteModal && (

        <div className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-plan-title"
            className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 text-center"
          >

            <div className="w-16 h-16 bg-red-50 rounded-2xl text-red-500 flex items-center justify-center mx-auto mb-5">

              <Trash2 size={30} />

            </div>

            <h2
              id="delete-plan-title"
              className="text-xl font-bold text-slate-800"
            >

              Delete Study Plan?

            </h2>

            <p className="text-sm text-slate-500 mt-3">

              Are you sure you want to delete this
              study plan and all its tasks?

            </p>

            <p className="font-semibold text-slate-800 text-sm mt-3 break-words">

              {plan.name}

            </p>

            <p className="text-xs text-red-500 mt-3">

              This action cannot be undone.

            </p>

            <div className="flex gap-3 mt-6">

              <button
                type="button"
                autoFocus
                disabled={busy}
                onClick={() => setDeleteModal(false)}
                className="flex-1 bg-slate-100 text-slate-700 py-3 rounded-xl hover:bg-slate-200 cursor-pointer"
              >

                Cancel

              </button>

              <button
                type="button"
                disabled={busy}
                onClick={deletePlan}
                className="flex-1 flex items-center justify-center gap-2 bg-red-600 text-white py-3 rounded-xl hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >

                {busy && (

                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />

                )}

                {busy ? 'Deleting...' : 'Delete'}

              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
}