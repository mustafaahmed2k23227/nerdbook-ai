import { useEffect, useState } from 'react';

import {
  Award,
  Trophy,
  Target,
  Brain,
  CheckCircle2,
  ArrowRight,
  LoaderCircle,
  AlertCircle,
} from 'lucide-react';

import api from '../api/client';


const STATUS_STYLES = {

  Mastered: {
    bar: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700',
    text: 'text-emerald-600',
  },

  Improving: {
    bar: 'bg-blue-500',
    badge: 'bg-blue-50 text-blue-700',
    text: 'text-blue-600',
  },

  Learning: {
    bar: 'bg-amber-400',
    badge: 'bg-amber-50 text-amber-700',
    text: 'text-amber-600',
  },

  'Needs Practice': {
    bar: 'bg-red-500',
    badge: 'bg-red-50 text-red-700',
    text: 'text-red-600',
  },

  Assessing: {
    bar: 'bg-violet-500',
    badge: 'bg-violet-50 text-violet-700',
    text: 'text-violet-600',
  },
};


export default function TopicMastery({
  refreshKey,
  onPractice,
}) {

  const [mastery, setMastery] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState('');

  const [showAll, setShowAll] = useState(false);

  const [retry, setRetry] = useState(0);


  // ==========================================
  // FETCH TOPIC MASTERY
  // ==========================================

  useEffect(() => {

    const controller = new AbortController();

    const fetchMastery = async () => {

      try {

        setLoading(true);

        setError('');

        const response = await api.get(
          '/practice/mastery',
          {
            signal: controller.signal,
          }
        );

        if (!controller.signal.aborted) {
          setMastery(response.data);
        }

      } catch (err) {

        if (!controller.signal.aborted) {

          console.error(err);

          setError(
            'Unable to load topic mastery.'
          );
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchMastery();

    return () => controller.abort();

  }, [refreshKey, retry]);


  const topics = mastery?.topics ?? [];

  const visibleTopics = showAll
    ? topics
    : topics.slice(0, 6);


  return (
    <section className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-6 min-w-0">


      {/* Header */}

      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">

        <div className="flex items-center gap-3">

          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">

            <Award size={25} />

          </div>

          <div>

            <h2 className="text-lg font-semibold text-slate-800">
              Topic Mastery
            </h2>

            <p className="text-sm text-slate-500 mt-1">
              Based on your latest 10 practice answers per topic
            </p>

          </div>

        </div>

        <span className="bg-slate-100 text-slate-600 text-xs font-medium px-3 py-2 rounded-lg">

          All-time practice

        </span>

      </div>


      {/* Loading */}

      {loading ? (

        <div className="flex items-center justify-center gap-3 py-12 text-slate-500">

          <LoaderCircle
            size={24}
            className="animate-spin text-blue-500"
          />

          Loading mastery...

        </div>


      ) : error ? (


        <div className="text-center py-10">

          <AlertCircle
            size={32}
            className="text-red-500 mx-auto mb-3"
          />

          <p className="text-sm text-red-600">
            {error}
          </p>

          <button
            type="button"
            onClick={() => setRetry((prev) => prev + 1)}
            className="text-sm text-blue-600 font-medium mt-4 cursor-pointer"
          >
            Try Again
          </button>

        </div>


      ) : topics.length === 0 ? (


        /* Empty State */

        <div className="text-center py-10">

          <div className="w-20 h-20 bg-violet-50 text-violet-500 rounded-2xl flex items-center justify-center mx-auto mb-5">

            <Brain size={38} />

          </div>

          <h3 className="text-lg font-semibold text-slate-800">
            Start building your mastery
          </h3>

          <p className="text-sm text-slate-500 max-w-md mx-auto mt-3 leading-relaxed">

            Use the Practice button beside a weak topic
            to complete a targeted quiz and track
            your improvement.

          </p>

        </div>


      ) : (

        <div>


          {/* Mastery Summary */}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">

            <div className="bg-blue-50 rounded-xl p-4">

              <Target
                size={21}
                className="text-blue-500 mb-3"
              />

              <p className="text-xs text-slate-500">
                Topics Practiced
              </p>

              <p className="text-2xl font-bold text-slate-800 mt-1">
                {mastery.total_topics}
              </p>

            </div>


            <div className="bg-emerald-50 rounded-xl p-4">

              <Trophy
                size={21}
                className="text-emerald-600 mb-3"
              />

              <p className="text-xs text-slate-500">
                Mastered Topics
              </p>

              <p className="text-2xl font-bold text-slate-800 mt-1">
                {mastery.mastered_topics}
              </p>

            </div>


            <div className="bg-violet-50 rounded-xl p-4">

              <Brain
                size={21}
                className="text-violet-500 mb-3"
              />

              <p className="text-xs text-slate-500">
                Practice Quizzes
              </p>

              <p className="text-2xl font-bold text-slate-800 mt-1">
                {mastery.total_practice_quizzes}
              </p>

            </div>


            <div className="bg-orange-50 rounded-xl p-4">

              <CheckCircle2
                size={21}
                className="text-orange-500 mb-3"
              />

              <p className="text-xs text-slate-500">
                Questions Answered
              </p>

              <p className="text-2xl font-bold text-slate-800 mt-1">
                {mastery.total_practice_questions}
              </p>

            </div>

          </div>


          {/* Topic Cards */}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

            {visibleTopics.map((item) => {

              const style =
                STATUS_STYLES[item.status] ||
                STATUS_STYLES.Assessing;

              return (

                <div
                  key={item.topic}
                  className="border border-slate-200 rounded-xl p-5 hover:shadow-sm transition"
                >

                  <div className="flex flex-wrap justify-between items-center gap-2 mb-4">

                    <h3 className="font-semibold text-sm text-slate-800 break-words min-w-0">
                      {item.topic}
                    </h3>

                    <span
                      className={`px-3 py-1.5 rounded-full text-xs font-medium ${style.badge}`}
                    >
                      {item.status}
                    </span>

                  </div>


                  {/* Accuracy */}

                  <div className="flex items-center justify-between mb-2">

                    <span className="text-xs text-slate-500">
                      Recent Accuracy
                    </span>

                    <span
                      className={`text-lg font-bold ${style.text}`}
                    >
                      {item.accuracy}%
                    </span>

                  </div>


                  {/* Progress Bar */}

                  <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">

                    <div
                      className={`h-full rounded-full transition-all duration-700 ${style.bar}`}
                      style={{
                        width: `${item.accuracy}%`,
                      }}
                    />

                  </div>


                  {/* Statistics */}

                  <div className="flex flex-wrap justify-between gap-2 mt-3 text-xs text-slate-500">

                    <span>
                      {item.recent_correct}/{item.recent_attempted}
                      {' '}recent answers correct
                    </span>

                    <span>
                      {item.total_attempted} total questions
                    </span>

                  </div>


                  {/* Assessment Message */}

                  {item.status === 'Assessing' && (

                    <p className="text-xs text-violet-600 mt-3">

                      Answer {10 - item.recent_attempted} more
                      questions to establish mastery.

                    </p>

                  )}


                  {/* Practice Again */}

                  <div className="border-t border-slate-100 mt-4 pt-4 flex flex-wrap items-center justify-between gap-3">

                    <span className="text-xs text-slate-500">
                      {item.quiz_count} practice quizzes
                    </span>

                    <button
                      type="button"
                      onClick={() => onPractice(item.topic)}
                      className="inline-flex items-center gap-1.5 text-blue-600 text-sm font-medium hover:text-blue-800 transition cursor-pointer"
                    >

                      {item.status === 'Mastered'
                        ? 'Review Topic'
                        : 'Practice Again'}

                      <ArrowRight size={15} />

                    </button>

                  </div>

                </div>

              );
            })}

          </div>


          {/* Expand */}

          {topics.length > 6 && (

            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="block mx-auto mt-6 text-sm font-medium text-blue-600 hover:text-blue-800 cursor-pointer"
            >

              {showAll
                ? 'Show Less'
                : `View All ${topics.length} Topics`}

            </button>

          )}

        </div>

      )}

    </section>
  );
}