import {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  Sparkles,
  CalendarClock,
  RefreshCw,
  Brain,
  Clock,
  Target,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  LoaderCircle,
  CalendarDays,
  Zap,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

import api from '../api/client';


// ============================================
// BUTTON STYLES
// ============================================

const BUTTON = `
  inline-flex
  items-center
  justify-center
  gap-2
  rounded-xl
  px-4 py-2.5
  text-sm font-semibold
  transition-all
  duration-200
  cursor-pointer
  disabled:opacity-50
  disabled:cursor-not-allowed
`;


const BLUE_BUTTON = `
  ${BUTTON}
  bg-blue-600
  text-white
  hover:bg-blue-700
`;


const WHITE_BUTTON = `
  ${BUTTON}
  bg-white
  border border-slate-200
  text-slate-700
  hover:bg-slate-50
`;


const AI_BUTTON = `
  ${BUTTON}
  bg-gradient-to-r
  from-violet-600
  to-purple-600
  text-white
  hover:from-violet-700
  hover:to-purple-700
  shadow-sm
`;


// ============================================
// FORMAT DATES
// ============================================

function formatDate(value) {

  if (!value) return '';

  return new Date(

    `${value}T00:00:00Z`

  ).toLocaleDateString(

    'en-GB',

    {
      day: 'numeric',

      month: 'short',

      year: 'numeric',

      timeZone: 'UTC',
    }
  );
}


// ============================================
// FORMAT DURATION
// ============================================

function formatDuration(minutes) {

  const hours = Math.floor(
    minutes / 60
  );

  const remaining = minutes % 60;

  if (!hours) {

    return `${remaining} min`;
  }

  if (!remaining) {

    return `${hours}h`;
  }

  return `${hours}h ${remaining}m`;
}


// ============================================
// MASTERY STATUS
// ============================================

function getMasteryStatus(accuracy) {

  if (accuracy === null || accuracy === undefined) {

    return {

      label: 'Not assessed',

      style: 'bg-slate-100 text-slate-600',
    };
  }

  if (accuracy >= 80) {

    return {

      label: 'Mastered',

      style: 'bg-emerald-50 text-emerald-700',
    };
  }

  if (accuracy >= 60) {

    return {

      label: 'Improving',

      style: 'bg-blue-50 text-blue-700',
    };
  }

  if (accuracy >= 40) {

    return {

      label: 'Learning',

      style: 'bg-orange-50 text-orange-700',
    };
  }

  return {

    label: 'Needs Practice',

    style: 'bg-red-50 text-red-700',
  };
}


// ============================================
// MAIN ADAPTIVE PLANNER COMPONENT
// ============================================

export default function AdaptivePlanner({

  plan,

  busy,

  onApplied,

  onSelect,

}) {

  const [mode, setMode] = useState('overdue');

  const [preview, setPreview] = useState(null);

  const [advice, setAdvice] = useState('');

  const [showPreview, setShowPreview] =
    useState(false);

  const [working, setWorking] = useState('');

  const [error, setError] = useState('');

  const [refreshKey, setRefreshKey] =
    useState(0);

  const [notice, setNotice] = useState('');

  const version = useRef(0);


  const baseURL = `/plans/saved/${plan.id}`;


  // ==========================================
  // FETCH SCHEDULE PREVIEW
  // ==========================================

  useEffect(() => {

    const controller = new AbortController();

    version.current += 1;

    setPreview(null);

    setError('');

    setWorking('');

    setAdvice('');

    setShowPreview(false);


    const fetchPreview = async () => {

      try {

        const response = await api.post(

          `${baseURL}/preview`,

          null,

          {
            params: {

              mode,
            },

            signal: controller.signal,
          }
        );

        if (!controller.signal.aborted) {

          setPreview(response.data);
        }

      } catch (err) {

        if (controller.signal.aborted) return;

        console.error(err);

        setError(
          'Unable to load schedule suggestions. Please refresh.'
        );
      }
    };

    fetchPreview();


    return () => {

      controller.abort();

      version.current += 1;
    };

  }, [

    baseURL,

    plan.tasks,

    mode,

    refreshKey,
  ]);


  // ==========================================
  // GENERATE AI TIP OR APPLY CHANGES
  // ==========================================

  const runAction = async (action) => {

    if (
      busy ||
      working ||
      !preview
    ) {

      return;
    }

    const currentVersion = version.current;

    setWorking(action);

    setError('');

    setNotice('');


    try {

      // ======================================
      // GENERATE AI ADVICE
      // ======================================

      if (action === 'advice') {

        const response = await api.post(

          `${baseURL}/advice`,

          null,

          {
            timeout: 40000,
          }
        );

        if (
          currentVersion === version.current
        ) {

          setAdvice(response.data.tip);
        }

      } else {


        // ====================================
        // APPLY RESCHEDULING
        // ====================================

        const response = await api.post(

          `${baseURL}/apply`,

          {

            day: preview.day,

            mode,

            moves: preview.moves,
          }
        );

        if (
          currentVersion !== version.current
        ) {

          return;
        }

        setNotice(

          `${response.data.updated} tasks successfully rescheduled.`
        );

        setShowPreview(false);

        setRefreshKey(
          (previous) => previous + 1
        );

        await onApplied(plan.id);
      }

    } catch (err) {

      if (
        currentVersion !== version.current
      ) {

        return;
      }

      console.error(err);

      const detail =
        err.response?.data?.detail;

      setError(

        typeof detail === 'string'

          ? detail

          : 'Request failed. Refresh before trying again.'
      );

      if (action === 'apply') {

        setShowPreview(false);
      }

    } finally {

      if (
        currentVersion === version.current
      ) {

        setWorking('');
      }
    }
  };


  // ==========================================
  // PREPARE DISPLAY INFORMATION
  // ==========================================

  const suggestion = preview?.suggestion;

  const locked = busy || Boolean(working);

  const mastery = getMasteryStatus(
    suggestion?.accuracy
  );

  const totalMovedMinutes =

    preview?.moves?.reduce(

      (sum, task) => sum + task.minutes,

      0

    ) ?? 0;


  // ==========================================
  // COMPONENT LAYOUT
  // ==========================================

  return (

    <section className="space-y-5">


      {/* ERROR MESSAGE */}

      {error && (

        <div
          role="alert"
          className="flex items-start gap-3 bg-red-50 border border-red-100 text-red-700 rounded-xl p-4 text-sm"
        >

          <AlertTriangle
            size={19}
            className="shrink-0"
          />

          {error}

        </div>

      )}


      {/* SUCCESS MESSAGE */}

      {notice && (

        <div
          role="status"
          className="flex items-center gap-3 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-xl p-4 text-sm"
        >

          <CheckCircle2 size={19} />

          {notice}

        </div>

      )}


      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">


        {/* ====================================
            AI DAILY SUGGESTIONS
        ==================================== */}

        <div
          className="
            bg-gradient-to-br
            from-violet-50
            via-white
            to-purple-50
            border border-violet-200
            rounded-2xl
            shadow-sm
            p-5 sm:p-6
            min-w-0
          "
        >

          {/* Header */}

          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">

            <div className="flex items-center gap-3">

              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white shadow-sm shrink-0">

                <Sparkles size={24} />

              </div>

              <div>

                <h2 className="text-lg font-semibold text-slate-800">

                  AI Study Suggestion

                </h2>

                <p className="text-xs text-violet-600 mt-1">

                  Personalized learning guidance

                </p>

              </div>

            </div>

            <span className="flex items-center gap-1.5 bg-violet-100 text-violet-700 rounded-full text-xs font-medium px-3 py-1.5">

              <Zap size={13} />

              Adaptive

            </span>

          </div>


          {/* Loading State */}

          {!preview && !error ? (

            <div className="space-y-4 motion-safe:animate-pulse">

              <div className="w-3/4 h-5 bg-violet-100 rounded" />

              <div className="w-full h-3 bg-violet-100 rounded" />

              <div className="w-5/6 h-3 bg-violet-100 rounded" />

              <div className="h-24 bg-violet-100/60 rounded-xl" />

            </div>


          ) : suggestion ? (


            <div>


              {/* Recommended Task */}

              <div className="bg-white/90 border border-violet-100 rounded-xl p-4">

                <div className="flex items-center gap-2 text-violet-600 mb-3">

                  <Brain size={18} />

                  <span className="text-xs font-semibold uppercase tracking-wide">

                    Recommended Task

                  </span>

                </div>

                <h3 className="text-base font-bold text-slate-800 break-words">

                  {suggestion.title}

                </h3>


                {/* Task Information */}

                <div className="flex flex-wrap items-center gap-3 mt-4">

                  <span className="flex items-center gap-1.5 text-xs text-slate-500">

                    <CalendarDays size={15} />

                    {formatDate(suggestion.day)}

                  </span>

                  <span className="flex items-center gap-1.5 text-xs text-slate-500">

                    <Clock size={15} />

                    {suggestion.minutes} min

                  </span>

                  <span
                    className={`
                      text-xs font-medium
                      px-2.5 py-1
                      rounded-full
                      ${mastery.style}
                    `}
                  >

                    {mastery.label}

                  </span>

                </div>


                {/* Accuracy */}

                {suggestion.accuracy !== null && (

                  <div className="mt-4">

                    <div className="flex justify-between items-center text-xs mb-2">

                      <span className="text-slate-500">

                        Recent Topic Accuracy

                      </span>

                      <span className="font-semibold text-slate-700">

                        {suggestion.accuracy}%

                      </span>

                    </div>

                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">

                      <div
                        className={`
                          h-full rounded-full
                          transition-all duration-700

                          ${
                            suggestion.accuracy >= 80

                              ? 'bg-emerald-500'

                              : suggestion.accuracy >= 60

                              ? 'bg-blue-500'

                              : 'bg-orange-400'
                          }
                        `}
                        style={{

                          width: `${suggestion.accuracy}%`,
                        }}
                      />

                    </div>

                  </div>

                )}

              </div>


              {/* Generated AI Tip */}

              <div className="mt-5">

                {working === 'advice' ? (

                  <div className="flex items-center gap-3 text-violet-600 py-5">

                    <LoaderCircle
                      size={21}
                      className="animate-spin"
                    />

                    <span className="text-sm">

                      Generating personalized advice...

                    </span>

                  </div>

                ) : (

                  <div>

                    <p className="text-xs font-semibold text-violet-600 mb-2">

                      {advice

                        ? 'AI Recommended Approach'

                        : 'Suggested Activity'}

                    </p>

                    <p className="text-sm text-slate-600 leading-relaxed break-words">

                      {advice || suggestion.notes}

                    </p>

                  </div>

                )}

              </div>


              {/* Actions */}

              <div className="flex flex-wrap gap-3 mt-6">

                <button
                  type="button"
                  disabled={locked}
                  onClick={() =>
                    onSelect(suggestion.day)
                  }
                  className={WHITE_BUTTON}
                >

                  <CalendarDays size={16} />

                  View Day

                </button>

                <button
                  type="button"
                  disabled={locked}
                  onClick={() =>
                    runAction('advice')
                  }
                  className={AI_BUTTON}
                >

                  {working === 'advice' ? (

                    <LoaderCircle
                      size={17}
                      className="animate-spin"
                    />

                  ) : (

                    <Sparkles size={17} />

                  )}

                  {working === 'advice'

                    ? 'Generating...'

                    : advice

                    ? 'Regenerate Tip'

                    : 'Get AI Tip'}

                </button>

              </div>

              <p className="text-xs text-slate-400 mt-4">

                AI tips use your task details,
                study preferences and topic accuracy
                through Groq.

              </p>

            </div>


          ) : preview ? (


            /* All Tasks Completed */

            <div className="text-center py-10">

              <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">

                <CheckCircle2 size={34} />

              </div>

              <h3 className="text-lg font-semibold text-slate-800">

                You're all caught up!

              </h3>

              <p className="text-sm text-slate-500 mt-2">

                All study tasks have been completed.

              </p>

            </div>

          ) : (

            <p className="text-sm text-slate-500">

              Suggestions are currently unavailable.

            </p>

          )}

        </div>


        {/* ====================================
            SMART RESCHEDULING
        ==================================== */}

        <div
          className="
            bg-white
            border border-slate-200
            rounded-2xl
            shadow-sm
            p-5 sm:p-6
            min-w-0
          "
        >

          {/* Header */}

          <div className="flex items-center justify-between gap-3 mb-6">

            <div className="flex items-center gap-3">

              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">

                <CalendarClock size={24} />

              </div>

              <div>

                <h2 className="text-lg font-semibold text-slate-800">

                  Smart Rescheduling

                </h2>

                <p className="text-xs text-slate-500 mt-1">

                  Adjust your remaining workload

                </p>

              </div>

            </div>

            <button
              type="button"
              aria-label="Refresh suggestions"
              title="Refresh suggestions"
              disabled={locked}
              onClick={() => {

                setNotice('');

                setRefreshKey(
                  (previous) => previous + 1
                );
              }}
              className="p-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-blue-50 hover:text-blue-600 transition cursor-pointer"
            >

              <RefreshCw size={17} />

            </button>

          </div>


          {/* Rescheduling Mode */}

          <label className="block text-sm font-medium text-slate-700 mb-2">

            Rescheduling Mode

          </label>

          <select
            aria-label="Rescheduling mode"
            value={mode}
            disabled={locked}
            onChange={(event) => {

              setMode(event.target.value);

              setNotice('');

              setShowPreview(false);
            }}
            className="
              w-full
              border border-slate-200
              bg-white
              rounded-xl
              px-4 py-3
              text-sm text-slate-700
              focus:outline-none
              focus:ring-2
              focus:ring-blue-200
              cursor-pointer
            "
          >

            <option value="overdue">

              Move overdue tasks only

            </option>

            <option value="balance">

              Rebalance all unfinished tasks

            </option>

          </select>


          {preview && (

            <div>


              {/* Schedule Statistics */}

              <div className="grid grid-cols-2 gap-3 my-5">

                <div
                  className={`
                    rounded-xl
                    p-4

                    ${
                      preview.overdue > 0

                        ? 'bg-red-50'

                        : 'bg-emerald-50'
                    }
                  `}
                >

                  <p className="text-xs text-slate-500">

                    Overdue Tasks

                  </p>

                  <h3
                    className={`
                      text-2xl font-bold mt-2

                      ${
                        preview.overdue > 0

                          ? 'text-red-600'

                          : 'text-emerald-600'
                      }
                    `}
                  >

                    {preview.overdue}

                  </h3>

                </div>


                <div className="rounded-xl bg-blue-50 p-4">

                  <p className="text-xs text-slate-500">

                    Study Days Left

                  </p>

                  <h3 className="text-2xl font-bold text-blue-600 mt-2">

                    {preview.available_days}

                  </h3>

                </div>

              </div>


              {/* Active Timer Protection */}

              {preview.frozen > 0 && (

                <div className="bg-violet-50 text-violet-700 rounded-xl p-3 text-xs mb-4">

                  {preview.frozen} tasks are protected
                  because they have active or paused timers.

                </div>

              )}


              {/* Insufficient Capacity */}

              {preview.missing > 0 ? (

                <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl">

                  <div className="flex items-center gap-2 text-amber-700 mb-2">

                    <AlertTriangle size={19} />

                    <h3 className="font-semibold text-sm">

                      Insufficient Study Time

                    </h3>

                  </div>

                  <p className="text-sm text-amber-800 leading-relaxed">

                    {preview.missing} tasks requiring
                    {' '}{formatDuration(
                      preview.missing_minutes
                    )}{' '}
                    could not fit into the remaining schedule.

                  </p>

                  <p className="text-xs text-amber-700 mt-3">

                    Create a revised plan with more
                    available time, fewer topics or
                    a later deadline.

                  </p>

                  <p className="text-xs font-semibold text-amber-800 mt-3">

                    Your existing schedule has not changed.

                  </p>

                </div>


              ) : preview.moves.length === 0 ? (


                /* Healthy Schedule */

                <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4">

                  <div className="flex items-center gap-2 text-emerald-700">

                    <CheckCircle2 size={19} />

                    <span className="text-sm font-semibold">

                      {preview.frozen > 0 &&
                        preview.overdue > 0

                        ? 'No movable tasks'

                        : 'No changes needed'}

                    </span>

                  </div>

                  <p className="text-sm text-emerald-700 leading-relaxed mt-2">

                    {preview.frozen > 0 &&
                      preview.overdue > 0

                      ? 'Finish or reset your active timer before rescheduling its task.'

                      : 'Your current schedule requires no adjustments in this mode.'}

                  </p>

                </div>


              ) : (


                /* Proposed Changes */

                <div>

                  <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 mb-4">

                    <div className="flex items-center gap-2 text-blue-700">

                      <Target size={18} />

                      <h3 className="text-sm font-semibold">

                        Schedule Adjustment Available

                      </h3>

                    </div>

                    <p className="text-sm text-blue-700 leading-relaxed mt-2">

                      {preview.moves.length} tasks totaling
                      {' '}{formatDuration(
                        totalMovedMinutes
                      )}{' '}
                      can be redistributed across your
                      remaining study days.

                    </p>

                  </div>


                  {/* Preview Button */}

                  <button
                    type="button"
                    disabled={locked}
                    onClick={() =>
                      setShowPreview(
                        (previous) => !previous
                      )
                    }
                    className={`${BLUE_BUTTON} w-full`}
                  >

                    {showPreview ? (

                      <>
                        <ChevronUp size={17} />
                        Hide Preview
                      </>

                    ) : (

                      <>
                        <ChevronDown size={17} />
                        Preview Changes
                      </>

                    )}

                  </button>


                  {/* Preview List */}

                  {showPreview && (

                    <div className="mt-5">

                      <div className="space-y-3 max-h-80 overflow-y-auto">

                        {preview.moves.map((move) => (

                          <div
                            key={move.id}
                            className="bg-slate-50 border border-slate-100 rounded-xl p-4"
                          >

                            <h3 className="text-sm font-semibold text-slate-800 break-words">

                              {move.title}

                            </h3>


                            {/* Old and New Dates */}

                            <div className="flex flex-wrap items-center gap-2 mt-3">

                              <span className="text-xs text-red-500 line-through">

                                {formatDate(move.old)}

                              </span>

                              <ArrowRight
                                size={15}
                                className="text-slate-400"
                              />

                              <span className="text-xs text-emerald-600 font-semibold">

                                {formatDate(move.new)}

                              </span>

                            </div>


                            {/* Additional Details */}

                            <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-slate-500">

                              <span className="flex items-center gap-1">

                                <Clock size={13} />

                                {move.minutes} min

                              </span>

                              {move.accuracy !== null && (

                                <span>

                                  {move.accuracy}% accuracy

                                </span>

                              )}

                            </div>

                          </div>

                        ))}

                      </div>


                      {/* Confirmation Buttons */}

                      <div className="flex flex-wrap gap-3 mt-5">

                        <button
                          type="button"
                          disabled={locked}
                          onClick={() =>
                            setShowPreview(false)
                          }
                          className={WHITE_BUTTON}
                        >

                          Keep Schedule

                        </button>

                        <button
                          type="button"
                          disabled={locked}
                          onClick={() =>
                            runAction('apply')
                          }
                          className={BLUE_BUTTON}
                        >

                          {working === 'apply' ? (

                            <>

                              <LoaderCircle
                                size={17}
                                className="animate-spin"
                              />

                              Applying...

                            </>

                          ) : (

                            <>

                              <CheckCircle2 size={17} />

                              Apply Changes

                            </>

                          )}

                        </button>

                      </div>

                      <p className="text-xs text-slate-400 mt-4">

                        Completed tasks and protected
                        focus sessions will remain unchanged.

                      </p>

                    </div>

                  )}

                </div>

              )}

            </div>

          )}


          {!preview && !error && (

            <div className="flex items-center justify-center gap-2 text-slate-500 py-8 text-sm">

              <LoaderCircle
                size={20}
                className="animate-spin"
              />

              Checking your schedule...

            </div>

          )}

        </div>

      </div>

    </section>
  );
}