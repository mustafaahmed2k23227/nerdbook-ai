import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  Timer,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Coffee,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  Brain,
  Target,
  RefreshCw,
  X,
} from 'lucide-react';

import PracticeQuiz from './PracticeQuiz';

import api from '../api/client';


// ============================================
// FOCUS CONTEXT
// ============================================

const FocusContext = createContext(null);


const BUTTON = `
  inline-flex items-center
  justify-center gap-2
  rounded-xl
  bg-slate-100
  px-3 py-2.5
  text-sm font-medium
  text-slate-700
  hover:bg-blue-100
  transition cursor-pointer
  disabled:opacity-50
`;


const BLUE_BUTTON = `
  inline-flex items-center
  justify-center gap-2
  rounded-xl
  bg-blue-600
  px-4 py-2.5
  text-sm font-semibold
  text-white
  hover:bg-blue-700
  transition cursor-pointer
  disabled:opacity-50
`;


const SESSION_NAMES = {

  focus: 'Focus Session',

  short: 'Short Break',

  long: 'Long Break',
};


// ============================================
// TIME FORMATTING
// ============================================

function formatClock(milliseconds) {

  const seconds = Math.ceil(
    milliseconds / 1000
  );

  const minutes = Math.floor(
    seconds / 60
  );

  const remaining = seconds % 60;

  return (
    String(minutes).padStart(2, '0') +
    ':' +
    String(remaining).padStart(2, '0')
  );
}


function formatStudyTime(milliseconds) {

  const totalMinutes = Math.floor(
    milliseconds / 60000
  );

  const hours = Math.floor(
    totalMinutes / 60
  );

  const minutes = totalMinutes % 60;

  if (hours === 0) {

    return `${minutes} min`;
  }

  return `${hours}h ${minutes}m`;
}


// ============================================
// GLOBAL FOCUS PROVIDER
// ============================================

export function FocusProvider({ children }) {

  const [data, setData] = useState({

    active: null,

    history: [],

    total: 0,

    rounds: 0,
  });

  const [tick, setTick] = useState(Date.now);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState('');

  const [expanded, setExpanded] = useState(false);

  const [sound, setSound] = useState(false);

  const audioRef = useRef(null);

  const requestLock = useRef(false);

  const alertedSession = useRef(null);


  const active = data.active;


  // Calculate remaining time using timestamp

  const remaining = !active

    ? 0

    : active.paused

    ? active.left

    : Math.max(
        0,
        active.until - tick
      );


  // ==========================================
  // SEND TIMER COMMAND
  // ==========================================

  const sendCommand = useCallback(

    async (action = 'sync', fields = {}) => {

      if (requestLock.current) return;

      requestLock.current = true;

      setBusy(true);

      setError('');

      try {

        const response = await api.post(

          '/focus',

          {
            action,
            ...fields,
          },

          {
            timeout: 15000,
          }
        );

        const next = response.data;

        const now = Date.now();

        if (next.active) {

          next.active.until =
            now + next.active.left;
        }

        setTick(now);

        setData(next);

        if (action === 'start') {

          setExpanded(true);
        }

        if (action === 'reset') {

          setExpanded(false);
        }

      } catch (err) {

        console.error('Focus timer error:', err);

        const detail = err.response?.data?.detail;

        setError(

          typeof detail === 'string'

            ? detail

            : 'Timer unavailable. Please sync again.'
        );

      } finally {

        requestLock.current = false;

        setBusy(false);
      }
    },

    []
  );


  // ==========================================
  // RESTORE TIMER
  // ==========================================

  useEffect(() => {

    const sync = () => {

      sendCommand('sync');
    };

    sync();

    window.addEventListener(
      'focus',
      sync
    );

    return () => {

      window.removeEventListener(
        'focus',
        sync
      );
    };

  }, [sendCommand]);


  // ==========================================
  // COUNTDOWN
  // ==========================================

  useEffect(() => {

    if (!active || active.paused) return;

    const interval = setInterval(() => {

      setTick(Date.now());

    }, 500);

    return () => clearInterval(interval);

  }, [active]);


  // ==========================================
  // TIMER COMPLETION
  // ==========================================

  useEffect(() => {

    if (
      !active ||
      active.paused ||
      remaining > 0 ||
      busy ||
      error
    ) {

      return;
    }

    if (alertedSession.current !== active.id) {

      alertedSession.current = active.id;

      setExpanded(true);


      // Optional notification sound

      if (sound && audioRef.current) {

        const context = audioRef.current;

        const beep = context.createOscillator();

        const volume = context.createGain();

        volume.gain.value = 0.07;

        beep.frequency.value = 700;

        beep.connect(volume);

        volume.connect(context.destination);

        beep.start();

        beep.stop(context.currentTime + 0.25);
      }
    }

    sendCommand('sync');

  }, [
    active,
    remaining,
    busy,
    error,
    sendCommand,
    sound,
  ]);


  // ==========================================
  // ENABLE NOTIFICATION SOUND
  // ==========================================

  const toggleSound = async () => {

    if (sound) {

      setSound(false);

      return;
    }

    try {

      const AudioEngine =
        window.AudioContext ||
        window.webkitAudioContext;

      if (!AudioEngine) return;

      if (!audioRef.current) {

        audioRef.current = new AudioEngine();
      }

      await audioRef.current.resume();

      setSound(true);

    } catch (err) {

      console.error(err);

      setSound(false);
    }
  };


  // ==========================================
  // ACTIVE TIMER COMMANDS
  // ==========================================

  const controlTimer = (action) => {

    if (!active) return;

    sendCommand(

      action,

      {
        session_id: active.id,
      }
    );
  };


  const lastSession = data.history[0];

  const longBreak =
    data.rounds > 0 &&
    data.rounds % 4 === 0;

  const isBreak =
    active && active.kind !== 'focus';

  const progress = active

    ? (remaining / active.limit) * 100

    : 0;


  // ==========================================
  // PROVIDER AND FLOATING TIMER
  // ==========================================

  return (

    <FocusContext.Provider

      value={{

        data,

        busy,

        sendCommand,

        setExpanded,
      }}
    >

      {children}


      {/* FLOATING TIMER */}

      {(active || expanded || error) && (

        <aside
          className="
            fixed
            bottom-24 md:bottom-6
            right-3 md:right-6
            z-40
            max-h-[75vh]
            overflow-y-auto
            rounded-2xl
            bg-white
            shadow-xl
            border border-slate-200
            p-4
            text-slate-800
          "
          style={{

            width:
              expanded || error

                ? 'min(350px, 92vw)'

                : 'auto',
          }}
        >


          {/* ERROR MESSAGE */}

          {error && (

            <div
              role="alert"
              className="text-sm text-red-700 bg-red-50 p-3 rounded-xl mb-3"
            >

              <p>{error}</p>

              <button
                type="button"
                className="mt-2 text-blue-600 font-medium"
                onClick={() =>
                  sendCommand('sync')
                }
              >

                Sync Timer

              </button>

            </div>

          )}


          {/* TIMER HEADER */}

          {active && (

            <button
              type="button"
              onClick={() =>
                setExpanded(!expanded)
              }
              className="flex items-center justify-between gap-4 w-full cursor-pointer"
            >

              <div className="flex items-center gap-2">

                <div
                  className={`
                    w-9 h-9
                    rounded-xl
                    flex items-center justify-center

                    ${
                      isBreak

                        ? 'bg-emerald-50 text-emerald-600'

                        : 'bg-blue-50 text-blue-600'
                    }
                  `}
                >

                  {isBreak ? (

                    <Coffee size={19} />

                  ) : (

                    <Timer size={19} />

                  )}

                </div>

                <div className="text-left">

                  <p className="text-sm font-semibold">

                    {SESSION_NAMES[active.kind]}

                  </p>

                  <p className="text-xs text-slate-500">

                    {active.paused
                      ? 'Paused'
                      : 'In progress'}

                  </p>

                </div>

              </div>


              {!expanded && (

                <span className="font-bold text-lg text-blue-600 tabular-nums">

                  {formatClock(remaining)}

                </span>

              )}


              {expanded ? (

                <ChevronDown
                  size={18}
                  className="text-slate-400"
                />

              ) : (

                <ChevronUp
                  size={18}
                  className="text-slate-400"
                />

              )}

            </button>

          )}


          {/* EXPANDED TIMER */}

          {expanded && active && (

            <div>

              <p className="text-center text-sm font-medium text-slate-600 mt-5 break-words">

                {active.title}

              </p>


              {/* CIRCULAR COUNTDOWN */}

              <div
                className="w-44 h-44 rounded-full mx-auto my-6 p-3"
                style={{

                  background: `conic-gradient(
                    ${
                      isBreak
                        ? '#10B981'
                        : '#2563EB'
                    }
                    ${progress}%,
                    #E2E8F0 0
                  )`,
                }}
              >

                <div className="h-full rounded-full flex flex-col items-center justify-center bg-white">

                  <span className="text-4xl font-bold text-slate-800 tabular-nums">

                    {formatClock(remaining)}

                  </span>

                  <span className="text-xs text-slate-400 mt-2">

                    {active.paused

                      ? 'Paused'

                      : isBreak

                      ? 'Take a break'

                      : 'Stay focused'}

                  </span>

                </div>

              </div>


              {/* SESSION INFORMATION */}

              {!isBreak && (

                <p className="text-center text-xs text-slate-500 mb-5">

                  Focus session {(data.rounds % 4) + 1} of 4

                </p>

              )}


              {/* CONTROLS */}

              <fieldset
                disabled={busy}
                className="space-y-3"
              >

                <div className="grid grid-cols-2 gap-2">

                  <button
                    type="button"
                    className={BLUE_BUTTON}
                    onClick={() =>

                      controlTimer(

                        active.paused
                          ? 'resume'
                          : 'pause'
                      )
                    }
                  >

                    {active.paused ? (

                      <>
                        <Play size={16} />
                        Resume
                      </>

                    ) : (

                      <>
                        <Pause size={16} />
                        Pause
                      </>

                    )}

                  </button>


                  <button
                    type="button"
                    className={BUTTON}
                    onClick={() => {

                      if (

                        window.confirm(
                          'Reset this timer? Unsaved session time will be lost.'
                        )

                      ) {

                        controlTimer('reset');
                      }
                    }}
                  >

                    <RotateCcw size={16} />

                    Reset

                  </button>

                </div>


                <button
                  type="button"
                  onClick={() =>
                    controlTimer('finish')
                  }
                  className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white py-3 rounded-xl text-sm font-medium hover:bg-emerald-700 transition cursor-pointer"
                >

                  <CheckCircle2 size={17} />

                  {isBreak

                    ? 'End Break'

                    : 'End & Save Session'}

                </button>


                <button
                  type="button"
                  onClick={toggleSound}
                  className="w-full flex items-center justify-center gap-2 text-xs text-slate-500 py-2 hover:text-blue-600 transition cursor-pointer"
                >

                  {sound ? (

                    <Volume2 size={16} />

                  ) : (

                    <VolumeX size={16} />

                  )}

                  Sound {sound ? 'On' : 'Off'}

                </button>

              </fieldset>

            </div>

          )}


          {/* SESSION COMPLETION */}

          {expanded && !active && (

            <div>

              <div className="flex justify-end">

                <button
                  type="button"
                  aria-label="Close timer"
                  onClick={() =>
                    setExpanded(false)
                  }
                  className="p-1 text-slate-400 hover:text-slate-700"
                >

                  <X size={19} />

                </button>

              </div>


              {lastSession && (

                <div className="text-center">

                  <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-4">

                    <CheckCircle2 size={34} />

                  </div>

                  <h3 className="text-lg font-bold text-slate-800">

                    {SESSION_NAMES[lastSession.kind]} Saved

                  </h3>

                  <p className="text-sm text-slate-500 mt-2 break-words">

                    {lastSession.title}

                  </p>

                  <p className="text-3xl text-emerald-600 font-bold my-4">

                    {formatClock(lastSession.spent)}

                  </p>


                  {lastSession.kind === 'focus' ? (

                    <>

                      <p className="text-sm text-slate-500 mb-5">

                        Mark your task complete in the
                        Planner when you finish studying.

                      </p>

                      <button
                        type="button"
                        disabled={busy}
                        className={BLUE_BUTTON}
                        onClick={() =>

                          sendCommand(

                            'start',

                            {
                              task_id: lastSession.task_id,

                              kind:
                                lastSession.full && longBreak

                                  ? 'long'

                                  : 'short',
                            }
                          )
                        }
                      >

                        <Coffee size={17} />

                        {lastSession.full && longBreak

                          ? 'Take a 15 min break'

                          : 'Take a 5 min break'}

                      </button>

                    </>

                  ) : (

                    <button
                      type="button"
                      disabled={busy}
                      className={BLUE_BUTTON}
                      onClick={() =>

                        sendCommand(

                          'start',

                          {
                            task_id: lastSession.task_id,

                            kind: 'focus',

                            minutes: 25,
                          }
                        )
                      }
                    >

                      <Play size={17} />

                      Start Next Focus Session

                    </button>

                  )}

                </div>

              )}

            </div>

          )}

        </aside>

      )}

    </FocusContext.Provider>
  );
}


// ============================================
// STUDY TASK ACTION BUTTONS
// ============================================

export function FocusTools({ task }) {

  const {
    data,
    busy,
    sendCommand,
    setExpanded,
  } = useContext(FocusContext);

  const [minutes, setMinutes] = useState('25');

  const [practice, setPractice] = useState(false);


  // Remove task prefixes to obtain topic name

  const topic = task.title

    .replace(
      /^(Study|Practice|Revise|Review)\s*·\s*/i,
      ''
    )

    .trim();


  const validDuration =

    Number.isInteger(Number(minutes)) &&

    Number(minutes) >= 1 &&

    Number(minutes) <= 120;


  return (

    <div className="mt-4">


      {/* FOCUS CONTROLS */}

      <div className="flex flex-wrap items-center gap-2">

        {data.active ? (

          <button
            type="button"
            onClick={() => setExpanded(true)}
            className={BUTTON}
          >

            <Timer size={16} />

            Open Active Timer

          </button>

        ) : !task.done && (

          <>

            <div className="flex items-center gap-2 border border-slate-200 bg-white rounded-xl px-3 py-2">

              <Clock
                size={15}
                className="text-slate-400"
              />

              <input
                type="number"
                min="1"
                max="120"
                aria-label="Focus duration in minutes"
                value={minutes}
                onChange={(event) =>
                  setMinutes(event.target.value)
                }
                className="w-12 text-sm text-slate-700 outline-none"
              />

              <span className="text-xs text-slate-500">

                min

              </span>

            </div>


            <button
              type="button"
              disabled={
                busy || !validDuration
              }
              className={BLUE_BUTTON}
              onClick={() =>

                sendCommand(

                  'start',

                  {
                    task_id: task.id,

                    kind: 'focus',

                    minutes: Number(minutes),
                  }
                )
              }
            >

              <Play size={15} />

              Start Focus

            </button>

          </>

        )}


        {/* TARGETED PRACTICE */}

        {!task.document_id &&
          topic &&
          topic.length <= 200 && (

          <button
            type="button"
            onClick={() => setPractice(true)}
            className="inline-flex items-center gap-2 bg-violet-50 text-violet-700 border border-violet-100 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-violet-600 hover:text-white transition cursor-pointer"
          >

            <Brain size={16} />

            Practice Quiz

          </button>

        )}

      </div>


      {!validDuration && !data.active && !task.done && (

        <p className="text-xs text-red-500 mt-2">

          Enter a duration between 1 and 120 minutes.

        </p>

      )}


      {/* EXISTING TARGETED PRACTICE COMPONENT */}

      {practice && (

        <PracticeQuiz

          topic={topic}

          onClose={() => setPractice(false)}

        />

      )}

    </div>
  );
}


// ============================================
// STUDY SESSION HISTORY
// ============================================

export function FocusHistory() {

  const {
    data,
    sendCommand,
    busy,
  } = useContext(FocusContext);

  const [showHistory, setShowHistory] =
    useState(false);


  return (

    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">


      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">

        <div className="flex items-center gap-3">

          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center shrink-0">

            <History size={24} />

          </div>

          <div>

            <h2 className="text-lg font-semibold text-slate-800">

              Study Sessions

            </h2>

            <p className="text-sm text-slate-500 mt-1">

              Your recorded activity across all plans

            </p>

          </div>

        </div>


        <button
          type="button"
          disabled={busy}
          onClick={() =>
            sendCommand('sync')
          }
          className={BUTTON}
        >

          <RefreshCw
            size={16}
            className={
              busy ? 'animate-spin' : ''
            }
          />

          Refresh

        </button>

      </div>


      {/* FOCUS STATISTICS */}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

        <div className="bg-blue-50 rounded-xl p-5">

          <Clock
            size={23}
            className="text-blue-600 mb-3"
          />

          <p className="text-sm text-slate-500">

            Total Focus Time

          </p>

          <h3 className="text-2xl font-bold text-slate-800 mt-2">

            {formatStudyTime(data.total)}

          </h3>

        </div>


        <div className="bg-emerald-50 rounded-xl p-5">

          <CheckCircle2
            size={23}
            className="text-emerald-600 mb-3"
          />

          <p className="text-sm text-slate-500">

            Full Focus Sessions

          </p>

          <h3 className="text-2xl font-bold text-slate-800 mt-2">

            {data.rounds}

          </h3>

        </div>


        <div className="bg-violet-50 rounded-xl p-5">

          <Target
            size={23}
            className="text-violet-600 mb-3"
          />

          <p className="text-sm text-slate-500">

            Pomodoro Cycle

          </p>

          <h3 className="text-2xl font-bold text-slate-800 mt-2">

            {data.rounds % 4} / 4

          </h3>

          <p className="text-xs text-violet-600 mt-2">

            {data.rounds > 0 && data.rounds % 4 === 0

              ? 'Cycle completed'

              : 'Sessions toward your next long break'}

          </p>

        </div>

      </div>


      {/* HISTORY BUTTON */}

      <button
        type="button"
        onClick={() =>
          setShowHistory((previous) => !previous)
        }
        className="flex items-center justify-center gap-2 text-blue-600 hover:text-blue-800 text-sm font-medium mt-6 mx-auto cursor-pointer"
      >

        {showHistory ? (

          <>

            Hide Session History

            <ChevronUp size={17} />

          </>

        ) : (

          <>

            View Recent Sessions

            <ChevronDown size={17} />

          </>

        )}

      </button>


      {/* HISTORY LIST */}

      {showHistory && (

        <div className="mt-6 border-t border-slate-100">

          {data.history.length === 0 ? (

            <div className="text-center py-10">

              <Timer
                size={38}
                className="text-slate-300 mx-auto mb-3"
              />

              <p className="text-sm text-slate-500">

                Complete a focus session to
                start tracking your study time.

              </p>

            </div>

          ) : (

            <div className="divide-y divide-slate-100">

              {data.history.map((session) => (

                <div
                  key={session.id}
                  className="flex flex-wrap justify-between items-center gap-4 py-4"
                >

                  <div className="flex items-center gap-3 min-w-0">

                    <div
                      className={`
                        w-10 h-10 rounded-xl
                        flex items-center justify-center
                        shrink-0

                        ${
                          session.kind === 'focus'

                            ? 'bg-blue-50 text-blue-600'

                            : 'bg-emerald-50 text-emerald-600'
                        }
                      `}
                    >

                      {session.kind === 'focus' ? (

                        <Timer size={19} />

                      ) : (

                        <Coffee size={19} />

                      )}

                    </div>


                    <div className="min-w-0">

                      <p className="text-sm font-semibold text-slate-700 break-words">

                        {session.title}

                      </p>

                      <p className="text-xs text-slate-500 mt-1">

                        {SESSION_NAMES[session.kind]}

                      </p>

                      <p className="text-xs text-slate-400 mt-1">

                        {new Date(
                          session.ended
                        ).toLocaleString(

                          'en-GB',

                          {
                            day: 'numeric',

                            month: 'short',

                            year: 'numeric',

                            hour: '2-digit',

                            minute: '2-digit',

                            timeZone: 'Asia/Karachi',
                          }
                        )}

                        {' '}PKT

                      </p>

                    </div>

                  </div>


                  <div className="text-right">

                    <p className="text-base font-bold text-slate-800 tabular-nums">

                      {formatClock(session.spent)}

                    </p>

                    <span
                      className={`text-xs ${
                        session.full

                          ? 'text-emerald-600'

                          : 'text-orange-500'
                      }`}
                    >

                      {session.full

                        ? 'Completed'

                        : 'Ended Early'}

                    </span>

                  </div>

                </div>

              ))}

              <p className="text-xs text-slate-400 pt-4">

                Showing up to 20 recent sessions.

              </p>

            </div>

          )}

        </div>

      )}

    </section>
  );
}