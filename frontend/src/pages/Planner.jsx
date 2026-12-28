import { useEffect, useState } from 'react';

import {
  Sparkles,
  Clock,
  BookOpen,
  Brain,
  Target,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  FileText,
  GraduationCap,
  Zap,
  Sun,
  Moon,
  Sunset,
  Settings2,
} from 'lucide-react';

import Sidebar from '../components/Sidebar';
import PlannerDashboard from '../components/PlannerDashboard';
import api from '../api/client';


// ============================================
// CONSTANTS
// ============================================

const WEEKDAYS = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
];

const SESSION_DURATIONS = [
  25,
  45,
  60,
  90,
];

const STUDY_TIMES = [
  {
    name: 'Morning',
    icon: Sun,
  },
  {
    name: 'Afternoon',
    icon: Sunset,
  },
  {
    name: 'Evening',
    icon: Moon,
  },
  {
    name: 'Flexible',
    icon: Clock,
  },
];

const INTENSITIES = [
  {
    name: 'Relaxed',
    description: 'Light learning',
  },
  {
    name: 'Balanced',
    description: 'Study and practice',
  },
  {
    name: 'Intensive',
    description: 'Extra revision',
  },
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

const INPUT_STYLE = `
  w-full
  min-w-0
  bg-white
  border border-slate-200
  rounded-xl
  px-4 py-3
  text-sm text-slate-700
  focus:outline-none
  focus:ring-2
  focus:ring-blue-200
  focus:border-blue-400
  transition
`;

const CARD_STYLE = `
  bg-white
  border border-slate-200
  rounded-2xl
  shadow-sm
  p-5 sm:p-6
  min-w-0
`;


// ============================================
// DATE HELPERS
// ============================================

function addDays(value, days) {

  const date = new Date(
    `${value}T00:00:00Z`
  );

  date.setUTCDate(
    date.getUTCDate() + days
  );

  return date.toISOString().slice(0, 10);
}

function formatDuration(minutes) {

  const hours = Math.floor(minutes / 60);

  const remaining = minutes % 60;

  if (!hours) return `${remaining} min`;

  if (!remaining) return `${hours}h`;

  return `${hours}h ${remaining}m`;
}


// ============================================
// SECTION HEADER
// ============================================

function SectionHeader({
  icon,
  title,
  description,
  color,
}) {

  return (

    <div className="flex items-center gap-3 mb-6">

      <div
        className={`
          w-12 h-12
          rounded-xl
          flex items-center justify-center
          shrink-0
          ${color}
        `}
      >

        {icon}

      </div>

      <div>

        <h2 className="text-lg font-semibold text-slate-800">

          {title}

        </h2>

        <p className="text-sm text-slate-500 mt-1">

          {description}

        </p>

      </div>

    </div>
  );
}


// ============================================
// MAIN PLANNER PAGE
// ============================================

export default function Planner() {

  const [loading, setLoading] = useState(true);

  const [generating, setGenerating] = useState(false);

  const [error, setError] = useState('');

  const [today, setToday] = useState('');

  const [plan, setPlan] = useState(null);

  const [showForm, setShowForm] = useState(true);

  const [documents, setDocuments] = useState([]);

  const [topics, setTopics] = useState([]);

  const [customTopic, setCustomTopic] = useState('');

  const [selectedDocuments, setSelectedDocuments] =
    useState([]);

  const [form, setForm] = useState({

    name: '',

    goal: 'Exam Preparation',

    start: '',

    deadline: '',

    daily: 120,

    session: 45,

    time: 'Flexible',

    intensity: 'Balanced',

    weekdays: [0, 1, 2, 3, 4],
  });


  // ==========================================
  // FETCH PLANNER DATA
  // ==========================================

  useEffect(() => {

    const controller = new AbortController();

    const fetchData = async () => {

      try {

        const [optionsResponse, latestResponse] =
          await Promise.all([

            api.get('/plans/options', {
              signal: controller.signal,
            }),

            api.get('/plans/latest', {
              signal: controller.signal,
            }),
          ]);

        if (controller.signal.aborted) return;

        const data = optionsResponse.data;

        setToday(data.today);

        setDocuments(data.documents);

        setTopics(

          data.weak_topics.map((topic, index) => ({

            ...topic,

            selected:
              index < 8 &&
              (
                topic.mastery === null ||
                topic.mastery < 80
              ),
          }))

        );

        setForm((previous) => ({

          ...previous,

          start: data.today,

          deadline: addDays(data.today, 13),
        }));

        if (latestResponse.data) {

          setPlan(latestResponse.data);

          setShowForm(false);
        }

      } catch (err) {

        if (controller.signal.aborted) return;

        console.error(err);

        setError(
          'Unable to load planner information. Please refresh the page.'
        );

      } finally {

        if (!controller.signal.aborted) {

          setLoading(false);
        }
      }
    };

    fetchData();

    return () => controller.abort();

  }, []);


  // ==========================================
  // FORM HELPERS
  // ==========================================

  const updateForm = (field, value) => {

    setForm((previous) => ({

      ...previous,

      [field]: value,
    }));

    setError('');
  };


  const toggleDay = (day) => {

    const updated = form.weekdays.includes(day)

      ? form.weekdays.filter(
          (item) => item !== day
        )

      : [...form.weekdays, day];

    updateForm('weekdays', updated);
  };


  const toggleDocument = (id) => {

    setSelectedDocuments((previous) =>

      previous.includes(id)

        ? previous.filter(
            (item) => item !== id
          )

        : [...previous, id]

    );
  };


  const updateTopic = (index, changes) => {

    setTopics((previous) =>

      previous.map((topic, i) =>

        i === index

          ? { ...topic, ...changes }

          : topic
      )
    );
  };


  const addCustomTopic = () => {

    const name = customTopic
      .trim()
      .replace(/\s+/g, ' ');

    if (!name) return;

    const existing = topics.findIndex(

      (topic) =>
        topic.name.toLowerCase() ===
        name.toLowerCase()
    );

    if (existing !== -1) {

      updateTopic(existing, {
        selected: true,
      });

      setCustomTopic('');

      return;
    }

    setTopics((previous) => [

      ...previous,

      {
        name,

        count: 0,

        priority: 2,

        mastery: null,

        selected: true,

        custom: true,
      },
    ]);

    setCustomTopic('');
  };


  const removeTopic = (index) => {

    setTopics((previous) =>

      previous.filter(
        (_, i) => i !== index
      )
    );
  };


  // ==========================================
  // LIVE CAPACITY CALCULATIONS
  // ==========================================

  const selectedTopics = topics.filter(
    (topic) => topic.selected
  );

  let availableDays = 0;

  if (form.start && form.deadline) {

    const start = new Date(
      `${form.start}T00:00:00Z`
    );

    const deadline = new Date(
      `${form.deadline}T00:00:00Z`
    );

    const totalDays = Math.floor(
      (deadline - start) / 86400000
    );

    if (totalDays >= 0 && totalDays < 366) {

      for (let i = 0; i <= totalDays; i++) {

        const date = new Date(
          start.getTime() + i * 86400000
        );

        const weekday = (
          date.getUTCDay() + 6
        ) % 7;

        if (form.weekdays.includes(weekday)) {

          availableDays++;
        }
      }
    }
  }

  const sessionsPerDay = Math.floor(
    form.daily / form.session
  );

  const totalSessions =
    availableDays * sessionsPerDay;

  const totalStudyMinutes =
    availableDays * form.daily;

  const totalSelections =
    selectedTopics.length +
    selectedDocuments.length;


  // ==========================================
  // GENERATE PLAN
  // ==========================================

  const generatePlan = async (event) => {

    event.preventDefault();

    if (generating) return;

    setError('');

    if (!form.name.trim()) {

      setError(
        'Please enter a study plan name.'
      );

      return;
    }

    if (
      !form.start ||
      !form.deadline ||
      form.start < today ||
      form.deadline < form.start
    ) {

      setError(
        'Please select a valid date range.'
      );

      return;
    }

    if (!availableDays) {

      setError(
        'Select available study days within a date range of up to 366 days.'
      );

      return;
    }

    if (!totalSelections) {

      setError(
        'Please select a document or study topic.'
      );

      return;
    }

    if (customTopic.trim()) {

      setError(
        'Add or clear your custom topic before continuing.'
      );

      return;
    }

    if (
      selectedTopics.length > 30 ||
      selectedDocuments.length > 12
    ) {

      setError(
        'Select up to 30 topics and 12 documents.'
      );

      return;
    }

    if (form.session > form.daily) {

      setError(
        'Your session duration exceeds your available daily time.'
      );

      return;
    }

    if (totalSelections > totalSessions) {

      setError(
        'Insufficient study time. Increase your available hours or extend your deadline.'
      );

      return;
    }

    try {

      setGenerating(true);

      const response = await api.post(

        '/plans/generate',

        {

          ...form,

          documents: selectedDocuments,

          topics: selectedTopics.map(
            (topic) => ({

              name: topic.name,

              priority: topic.priority,
            })
          ),
        },

        {
          timeout: 75000,
        }
      );

      setPlan(response.data);

      setShowForm(false);

      window.scrollTo({
        top: 0,
        behavior: 'smooth',
      });

    } catch (err) {

      console.error(err);

      const detail =
        err.response?.data?.detail;

      setError(

        typeof detail === 'string'

          ? detail

          : 'Unable to generate your study plan. Please try again.'
      );

    } finally {

      setGenerating(false);
    }
  };


  // ==========================================
  // PAGE LAYOUT
  // ==========================================

  return (

    <div className="flex min-h-screen bg-slate-50">

      <Sidebar />

      <main className="flex-1 min-w-0 p-4 md:p-8 lg:p-10 pb-28 md:pb-10">

        <div className="max-w-7xl mx-auto">


          {/* PAGE HEADER */}

          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">

            <div>

              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-800">

                Personalized Study Planner

              </h1>

              <p className="text-sm text-slate-500 mt-2">

                Organize your study sessions and
                achieve your academic goals.

              </p>

            </div>

            <span className="inline-flex items-center gap-2 bg-violet-100 text-violet-700 px-4 py-2 rounded-full text-xs font-semibold">

              <Sparkles size={16} />

              AI Powered

            </span>

          </div>


          {/* LOADING */}

          {loading ? (

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 motion-safe:animate-pulse">

              {[1, 2].map((item) => (

                <div
                  key={item}
                  className={CARD_STYLE}
                >

                  <div className="w-12 h-12 rounded-xl bg-slate-200 mb-6" />

                  <div className="h-5 w-1/2 bg-slate-200 rounded mb-8" />

                  {[1, 2, 3, 4, 5].map((line) => (

                    <div
                      key={line}
                      className="h-12 bg-slate-100 rounded-xl mb-5"
                    />

                  ))}

                </div>

              ))}

            </div>


                    ) : !showForm && plan ? (

            <PlannerDashboard

              initialPlanId={plan.id}

              onNewPlan={() => {

                setShowForm(true);

                setError('');

                setForm((previous) => ({

                  ...previous,

                  name: '',

                  start: today,

                  deadline: addDays(today, 13),

                }));

                setSelectedDocuments([]);

                setCustomTopic('');

                window.scrollTo({

                  top: 0,

                  behavior: 'smooth',
                });
              }}

              onEmpty={() => {

                setPlan(null);

                setShowForm(true);

                setError('');

                setSelectedDocuments([]);

                setCustomTopic('');

                setForm((previous) => ({

                  ...previous,

                  name: '',

                  start: today,

                  deadline: addDays(today, 13),

                }));
              }}
            />

          ) : (

            <form onSubmit={generatePlan}>

              <fieldset
                disabled={generating}
                className="min-w-0"
              >

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">


                  {/* =================================
                      LEFT SECTION
                  ================================= */}

                  <div className="space-y-6 min-w-0">


                    {/* PLAN CONFIGURATION */}

                    <section className={CARD_STYLE}>

                      <SectionHeader
                        icon={<Settings2 size={24} />}
                        title="Plan Configuration"
                        description="Customize your learning schedule"
                        color="bg-blue-50 text-blue-600"
                      />


                      <div className="space-y-5">


                        {/* Plan Name */}

                        <div>

                          <label className="block text-sm font-medium text-slate-700 mb-2">

                            Study Plan Name

                          </label>

                          <input
                            type="text"
                            required
                            maxLength={100}
                            value={form.name}
                            onChange={(event) =>
                              updateForm(
                                'name',
                                event.target.value
                              )
                            }
                            placeholder="Software Engineering Final Exam"
                            className={INPUT_STYLE}
                          />

                        </div>


                        {/* Study Goal */}

                        <div>

                          <label className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-2">

                            <GraduationCap size={17} />

                            Study Goal

                          </label>

                          <select
                            value={form.goal}
                            onChange={(event) =>
                              updateForm(
                                'goal',
                                event.target.value
                              )
                            }
                            className={INPUT_STYLE}
                          >

                            <option>
                              Exam Preparation
                            </option>

                            <option>
                              Revision
                            </option>

                            <option>
                              Concept Mastery
                            </option>

                          </select>

                        </div>


                        {/* Dates */}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                          <div>

                            <label className="block text-sm font-medium text-slate-700 mb-2">

                              Start Date

                            </label>

                            <input
                              type="date"
                              required
                              min={today}
                              value={form.start}
                              onChange={(event) =>
                                updateForm(
                                  'start',
                                  event.target.value
                                )
                              }
                              className={INPUT_STYLE}
                            />

                          </div>


                          <div>

                            <label className="block text-sm font-medium text-slate-700 mb-2">

                              Target Deadline

                            </label>

                            <input
                              type="date"
                              required
                              min={form.start || today}
                              value={form.deadline}
                              onChange={(event) =>
                                updateForm(
                                  'deadline',
                                  event.target.value
                                )
                              }
                              className={INPUT_STYLE}
                            />

                          </div>

                        </div>


                        {/* Daily Hours */}

                        <div>

                          <div className="flex justify-between items-center mb-3">

                            <label className="text-sm font-medium text-slate-700">

                              Daily Study Time

                            </label>

                            <span className="bg-blue-50 text-blue-700 text-sm font-semibold px-3 py-1.5 rounded-lg">

                              {formatDuration(form.daily)}

                            </span>

                          </div>

                          <input
                            type="range"
                            min={30}
                            max={480}
                            step={30}
                            value={form.daily}
                            onChange={(event) =>
                              updateForm(
                                'daily',
                                Number(event.target.value)
                              )
                            }
                            className="w-full accent-blue-600 cursor-pointer"
                          />

                          <div className="flex justify-between text-xs text-slate-400 mt-2">

                            <span>30 min</span>

                            <span>8 hours</span>

                          </div>

                        </div>


                        {/* Session Duration */}

                        <div>

                          <label className="block text-sm font-medium text-slate-700 mb-3">

                            Session Duration

                          </label>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">

                            {SESSION_DURATIONS.map(
                              (duration) => (

                                <button
                                  key={duration}
                                  type="button"
                                  aria-pressed={
                                    form.session === duration
                                  }
                                  onClick={() =>
                                    updateForm(
                                      'session',
                                      duration
                                    )
                                  }
                                  className={`
                                    py-3 rounded-xl
                                    border text-sm font-medium
                                    transition cursor-pointer
                                    ${
                                      form.session === duration

                                        ? 'bg-blue-600 border-blue-600 text-white'

                                        : 'bg-white border-slate-200 text-slate-600 hover:bg-blue-50'
                                    }
                                  `}
                                >

                                  {duration} min

                                </button>

                              )
                            )}

                          </div>

                        </div>


                        {/* Study Days */}

                        <div>

                          <label className="block text-sm font-medium text-slate-700 mb-3">

                            Study Days

                          </label>

                          <div className="flex flex-wrap gap-2">

                            {WEEKDAYS.map(
                              (day, index) => (

                                <button
                                  key={day}
                                  type="button"
                                  aria-pressed={
                                    form.weekdays.includes(index)
                                  }
                                  onClick={() =>
                                    toggleDay(index)
                                  }
                                  className={`
                                    px-3 py-2.5
                                    rounded-xl text-xs
                                    font-semibold border
                                    transition cursor-pointer
                                    ${
                                      form.weekdays.includes(index)

                                        ? 'bg-blue-600 border-blue-600 text-white'

                                        : 'bg-white border-slate-200 text-slate-500 hover:bg-blue-50'
                                    }
                                  `}
                                >

                                  {day}

                                </button>

                              )
                            )}

                          </div>

                        </div>


                        {/* Preferred Study Time */}

                        <div>

                          <label className="block text-sm font-medium text-slate-700 mb-3">

                            Preferred Study Time

                          </label>

                          <div className="grid grid-cols-2 gap-3">

                            {STUDY_TIMES.map(
                              (item) => {

                                const Icon = item.icon;

                                return (

                                  <button
                                    key={item.name}
                                    type="button"
                                    aria-pressed={
                                      form.time === item.name
                                    }
                                    onClick={() =>
                                      updateForm(
                                        'time',
                                        item.name
                                      )
                                    }
                                    className={`
                                      flex items-center
                                      justify-center gap-2
                                      border rounded-xl
                                      p-3 text-sm
                                      transition cursor-pointer
                                      ${
                                        form.time === item.name

                                          ? 'border-blue-500 bg-blue-50 text-blue-700'

                                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                      }
                                    `}
                                  >

                                    <Icon size={18} />

                                    {item.name}

                                  </button>

                                );
                              }
                            )}

                          </div>

                        </div>


                        {/* Intensity */}

                        <div>

                          <label className="block text-sm font-medium text-slate-700 mb-3">

                            Study Intensity

                          </label>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">

                            {INTENSITIES.map(
                              (item) => (

                                <button
                                  key={item.name}
                                  type="button"
                                  aria-pressed={
                                    form.intensity === item.name
                                  }
                                  onClick={() =>
                                    updateForm(
                                      'intensity',
                                      item.name
                                    )
                                  }
                                  className={`
                                    rounded-xl border
                                    p-3 text-center
                                    transition cursor-pointer
                                    ${
                                      form.intensity === item.name

                                        ? 'bg-violet-50 border-violet-500 text-violet-700'

                                        : 'bg-white border-slate-200 text-slate-600 hover:bg-violet-50'
                                    }
                                  `}
                                >

                                  <Zap
                                    size={19}
                                    className="mx-auto mb-2"
                                  />

                                  <p className="text-sm font-semibold">

                                    {item.name}

                                  </p>

                                  <p className="text-xs mt-1 opacity-75">

                                    {item.description}

                                  </p>

                                </button>

                              )
                            )}

                          </div>

                        </div>

                      </div>

                    </section>

                  </div>


                  {/* =================================
                      RIGHT SECTION
                  ================================= */}

                  <div className="space-y-6 min-w-0">


                    {/* SOURCE DOCUMENTS */}

                    <section className={CARD_STYLE}>

                      <SectionHeader
                        icon={<BookOpen size={23} />}
                        title="Source Documents"
                        description="Choose PDFs to include in your plan"
                        color="bg-emerald-50 text-emerald-600"
                      />

                      {documents.length === 0 ? (

                        <p className="text-sm text-slate-500">

                          No documents available.
                          You can still create a plan
                          using custom topics.

                        </p>

                      ) : (

                        <div className="space-y-3 max-h-56 overflow-y-auto">

                          {documents.map((doc) => (

                            <label
                              key={doc.id}
                              className={`
                                flex items-center gap-3
                                p-3 rounded-xl border
                                transition cursor-pointer
                                ${
                                  selectedDocuments.includes(doc.id)

                                    ? 'border-emerald-300 bg-emerald-50'

                                    : 'border-slate-200 hover:bg-slate-50'
                                }
                              `}
                            >

                              <input
                                type="checkbox"
                                checked={
                                  selectedDocuments.includes(doc.id)
                                }
                                onChange={() =>
                                  toggleDocument(doc.id)
                                }
                                className="w-4 h-4 accent-emerald-600"
                              />

                              <FileText
                                size={19}
                                className="text-emerald-600 shrink-0"
                              />

                              <span className="text-sm text-slate-700 truncate">

                                {doc.filename}

                              </span>

                            </label>

                          ))}

                        </div>

                      )}

                    </section>


                    {/* WEAK TOPICS */}

                    <section className={CARD_STYLE}>

                      <SectionHeader
                        icon={<Brain size={24} />}
                        title="Topics to Study"
                        description="Personalized using your quiz history"
                        color="bg-violet-50 text-violet-600"
                      />


                      <div className="flex flex-wrap gap-4 mb-5">

                        <button
                          type="button"
                          onClick={() =>
                            setTopics(
                              topics.map((topic) => ({
                                ...topic,
                                selected: true,
                              }))
                            )
                          }
                          className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                        >
                          Select All
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setTopics(
                              topics.map((topic) => ({
                                ...topic,
                                selected: false,
                              }))
                            )
                          }
                          className="text-xs font-medium text-slate-500 hover:underline cursor-pointer"
                        >
                          Clear All
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setTopics(
                              topics.map((topic) => ({
                                ...topic,

                                selected:
                                  topic.mastery !== null &&
                                  topic.mastery >= 80

                                    ? false

                                    : topic.selected,
                              }))
                            )
                          }
                          className="text-xs font-medium text-emerald-600 hover:underline cursor-pointer"
                        >
                          Exclude Mastered
                        </button>

                      </div>


                      {topics.length === 0 && (

                        <div className="bg-slate-50 rounded-xl p-4 text-sm text-slate-500 mb-4">

                          No weak topics recorded.
                          Add your own topics below.

                        </div>

                      )}


                      <div className="space-y-3 max-h-80 overflow-y-auto">

                        {topics.map((topic, index) => (

                          <div
                            key={topic.name}
                            className={`
                              flex flex-wrap
                              items-center justify-between
                              gap-3 p-3
                              border rounded-xl
                              ${
                                topic.selected

                                  ? 'bg-violet-50/50 border-violet-200'

                                  : 'border-slate-200'
                              }
                            `}
                          >

                            <label className="flex flex-1 min-w-0 items-center gap-3 cursor-pointer">

                              <input
                                type="checkbox"
                                checked={topic.selected}
                                onChange={() =>
                                  updateTopic(index, {

                                    selected: !topic.selected,
                                  })
                                }
                                className="w-4 h-4 accent-violet-600 shrink-0"
                              />

                              <div className="min-w-0">

                                <p className="text-sm font-medium text-slate-700 break-words">

                                  {topic.name}

                                </p>

                                <p className="text-xs text-slate-400 mt-1">

                                  {topic.custom

                                    ? 'Custom topic'

                                    : `${topic.count}× missed`}

                                  {topic.mastery !== null &&

                                    ` · ${topic.mastery}% mastery`}

                                </p>

                              </div>

                            </label>


                            <div className="flex items-center gap-2">

                              <select
                                aria-label={`Priority for ${topic.name}`}
                                value={topic.priority}
                                onChange={(event) =>
                                  updateTopic(index, {

                                    priority: Number(
                                      event.target.value
                                    ),
                                  })
                                }
                                className={`
                                  px-2 py-2
                                  rounded-lg
                                  text-xs font-medium
                                  cursor-pointer
                                  ${PRIORITIES[topic.priority].style}
                                `}
                              >

                                <option value={3}>
                                  High
                                </option>

                                <option value={2}>
                                  Medium
                                </option>

                                <option value={1}>
                                  Low
                                </option>

                              </select>


                              {topic.custom && (

                                <button
                                  type="button"
                                  aria-label={`Remove ${topic.name}`}
                                  onClick={() =>
                                    removeTopic(index)
                                  }
                                  className="text-red-400 hover:text-red-600 cursor-pointer"
                                >

                                  <Trash2 size={17} />

                                </button>

                              )}

                            </div>

                          </div>

                        ))}

                      </div>


                      {/* Add Custom Topics */}

                      <div className="flex gap-2 mt-5">

                        <input
                          type="text"
                          maxLength={200}
                          placeholder="Add a custom topic"
                          value={customTopic}
                          onChange={(event) =>
                            setCustomTopic(
                              event.target.value
                            )
                          }
                          onKeyDown={(event) => {

                            if (event.key === 'Enter') {

                              event.preventDefault();

                              addCustomTopic();
                            }
                          }}
                          className={INPUT_STYLE}
                        />

                        <button
                          type="button"
                          onClick={addCustomTopic}
                          aria-label="Add custom topic"
                          className="bg-violet-600 text-white px-4 rounded-xl hover:bg-violet-700 transition cursor-pointer"
                        >

                          <Plus size={21} />

                        </button>

                      </div>

                    </section>


                    {/* LIVE PLAN SUMMARY */}

                    <section className="bg-gradient-to-br from-blue-50 to-violet-50 border border-blue-100 rounded-2xl p-5 sm:p-6">

                      <SectionHeader
                        icon={<Target size={23} />}
                        title="Plan Overview"
                        description="Your available study capacity"
                        color="bg-white text-blue-600"
                      />


                      <div className="space-y-4 text-sm">

                        <div className="flex justify-between gap-3">

                          <span className="text-slate-500">
                            Available Study Days
                          </span>

                          <span className="font-semibold text-slate-800">
                            {availableDays}
                          </span>

                        </div>


                        <div className="flex justify-between gap-3">

                          <span className="text-slate-500">
                            Available Study Time
                          </span>

                          <span className="font-semibold text-slate-800">
                            {formatDuration(totalStudyMinutes)}
                          </span>

                        </div>


                        <div className="flex justify-between gap-3">

                          <span className="text-slate-500">
                            Sessions Per Day
                          </span>

                          <span className="font-semibold text-slate-800">
                            {sessionsPerDay}
                          </span>

                        </div>


                        <div className="flex justify-between gap-3">

                          <span className="text-slate-500">
                            Maximum Sessions
                          </span>

                          <span className="font-semibold text-slate-800">
                            {totalSessions}
                          </span>

                        </div>


                        <div className="flex justify-between gap-3">

                          <span className="text-slate-500">
                            Selected Topics
                          </span>

                          <span className="font-semibold text-slate-800">
                            {selectedTopics.length}
                          </span>

                        </div>


                        <div className="flex justify-between gap-3">

                          <span className="text-slate-500">
                            Selected Documents
                          </span>

                          <span className="font-semibold text-slate-800">
                            {selectedDocuments.length}
                          </span>

                        </div>

                      </div>


                      <div className="border-t border-blue-100 mt-5 pt-4">

                        {totalSelections > totalSessions ? (

                          <p className="flex items-start gap-2 text-sm text-red-600">

                            <AlertCircle
                              size={17}
                              className="shrink-0 mt-0.5"
                            />

                            Your selected topics exceed
                            your available study capacity.

                          </p>

                        ) : totalSelections > 0 ? (

                          <p className="flex items-center gap-2 text-sm text-emerald-700">

                            <CheckCircle2 size={17} />

                            Your selections fit your schedule.

                          </p>

                        ) : (

                          <p className="text-sm text-slate-500">

                            Select a topic or document
                            to begin.

                          </p>

                        )}

                      </div>

                    </section>

                  </div>

                </div>


                {/* ERROR MESSAGE */}

                {error && (

                  <div
                    role="alert"
                    className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-4 mt-6 text-sm text-red-700"
                  >

                    <AlertCircle
                      size={19}
                      className="shrink-0"
                    />

                    {error}

                  </div>

                )}


                {/* GENERATE BUTTON */}

                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 mt-6">

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">

                    <div>

                      <h3 className="flex items-center gap-2 font-semibold text-slate-800">

                        <Sparkles
                          size={19}
                          className="text-violet-600"
                        />

                        Ready to create your plan?

                      </h3>

                      <p className="text-sm text-slate-500 mt-2">

                        AI will personalize activities using
                        your selected topics, document names
                        and study preferences.

                      </p>

                    </div>


                    <div className="flex flex-wrap gap-3">

                      {plan && (

                        <button
                          type="button"
                          onClick={() => {

                            setShowForm(false);

                            setError('');
                          }}
                          className="px-5 py-3 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                        >

                          Cancel

                        </button>

                      )}


                      <button
                        type="submit"
                        disabled={
                          generating ||
                          !today
                        }
                        className="
                          inline-flex items-center
                          justify-center gap-2
                          bg-gradient-to-r
                          from-blue-600
                          to-violet-600
                          hover:from-blue-700
                          hover:to-violet-700
                          text-white font-medium
                          px-6 py-3.5
                          rounded-xl shadow-sm
                          transition-all
                          hover:shadow-md
                          disabled:opacity-50
                          disabled:cursor-not-allowed
                          cursor-pointer
                        "
                      >

                        {generating ? (

                          <>

                            <LoaderCircle
                              size={19}
                              className="animate-spin"
                            />

                            Generating Plan...

                          </>

                        ) : (

                          <>

                            <Sparkles size={19} />

                            Generate AI Plan

                          </>

                        )}

                      </button>

                    </div>

                  </div>

                </div>

              </fieldset>

            </form>

          )}

        </div>

      </main>

    </div>
  );
}