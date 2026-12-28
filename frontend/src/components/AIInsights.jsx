import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  Sparkles,
  Brain,
  Lightbulb,
  Target,
  Trophy,
  Flame,
  BookOpen,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  LoaderCircle,
  ChevronDown,
  ChevronUp,
  Zap,
  CircleCheck,
  GraduationCap,
} from 'lucide-react';

import api from '../api/client';


// ============================================
// RECOMMENDATION STYLES
// ============================================

const recommendationStyles = {

  topic: {
    icon: Target,
    bg: 'bg-red-50',
    color: 'text-red-500',
  },

  document: {
    icon: BookOpen,
    bg: 'bg-blue-50',
    color: 'text-blue-600',
  },

  difficulty: {
    icon: GraduationCap,
    bg: 'bg-purple-50',
    color: 'text-purple-600',
  },

  milestone: {
    icon: Trophy,
    bg: 'bg-amber-50',
    color: 'text-amber-500',
  },

  consistency: {
    icon: Flame,
    bg: 'bg-orange-50',
    color: 'text-orange-500',
  },

  decline: {
    icon: TrendingDown,
    bg: 'bg-red-50',
    color: 'text-red-500',
  },

  progress: {
    icon: TrendingUp,
    bg: 'bg-emerald-50',
    color: 'text-emerald-600',
  },
};


// ============================================
// PRIORITY STYLES
// ============================================

const priorityStyles = {

  High: 'bg-red-50 text-red-700',

  Medium: 'bg-orange-50 text-orange-700',

  Low: 'bg-amber-50 text-amber-700',

  Suggested: 'bg-blue-50 text-blue-700',

  Goal: 'bg-purple-50 text-purple-700',

  Positive: 'bg-emerald-50 text-emerald-700',

  Achieved: 'bg-emerald-50 text-emerald-700',
};


// ============================================
// AI LOADING STATE
// ============================================

function InsightsSkeleton() {
  return (
    <div
      role="status"
      className="py-5"
    >

      <div className="flex items-center gap-3 mb-7">

        <div className="w-12 h-12 bg-violet-100 rounded-xl flex items-center justify-center shrink-0">

          <LoaderCircle
            size={25}
            className="text-violet-600 animate-spin"
          />

        </div>

        <div>

          <h3 className="font-semibold text-violet-800">
            Analyzing your performance
          </h3>

          <p className="text-sm text-violet-500 mt-1">
            Generating personalized feedback...
          </p>

        </div>

      </div>

      <div className="space-y-4 motion-safe:animate-pulse">

        <div className="h-3.5 w-full bg-violet-100 rounded-full" />

        <div className="h-3.5 w-11/12 bg-violet-100 rounded-full" />

        <div className="h-3.5 w-4/5 bg-violet-100 rounded-full" />

        <div className="h-24 bg-violet-100/60 rounded-xl mt-6" />

        <div className="h-24 bg-violet-100/60 rounded-xl" />

        <div className="h-3.5 w-3/4 bg-violet-100 rounded-full" />

      </div>

    </div>
  );
}


// ============================================
// AI INSIGHTS CARD
// ============================================

function PerformanceInsights({ period }) {
  const [insights, setInsights] = useState(null);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState('');

  const [generatedAt, setGeneratedAt] = useState(null);

  const requestRef = useRef(null);


  // Cancel pending requests when leaving the page
  useEffect(() => {
    return () => {
      requestRef.current?.abort();
    };
  }, []);


  // ==========================================
  // GENERATE INSIGHTS
  // ==========================================

  const generateInsights = async () => {

    if (loading || requestRef.current) return;

    const controller = new AbortController();

    requestRef.current = controller;

    setLoading(true);

    setError('');

    try {

      const response = await api.post(
        '/pdf/analytics/insights',
        null,
        {
          params: {
            days: period,
          },

          signal: controller.signal,

          timeout: 75000,
        }
      );

      if (controller.signal.aborted) return;

      setInsights(response.data.insights);

      setGeneratedAt(response.data.generated_at);

    } catch (err) {

      if (controller.signal.aborted) return;

      console.error(
        'Failed to generate insights:',
        err
      );

      if (err.response?.status === 401) {

        setError(
          'Your session has expired. Please log in again.'
        );

      } else if (err.response?.status === 400) {

        setError(
          err.response.data?.detail ||
          'Complete a quiz before generating insights.'
        );

      } else if (err.code === 'ECONNABORTED') {

        setError(
          'The AI request took too long. Please try again.'
        );

      } else {

        setError(
          'AI insights are temporarily unavailable. Please try again.'
        );
      }

    } finally {

      if (!controller.signal.aborted) {

        setLoading(false);

        requestRef.current = null;
      }
    }
  };


  // ==========================================
  // RENDER AI CARD
  // ==========================================

  return (
    <section
      className="
        min-w-0
        rounded-2xl
        border border-violet-200
        bg-gradient-to-br
        from-violet-50
        via-white
        to-purple-50
        shadow-sm
        p-5 sm:p-6
      "
    >

      {/* Header */}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">

        <div className="flex items-center gap-3">

          <div className="w-12 h-12 bg-gradient-to-br from-violet-500 to-purple-600 rounded-xl flex items-center justify-center shadow-sm shrink-0">

            <Sparkles
              size={24}
              className="text-white"
            />

          </div>

          <div>

            <h2 className="text-lg font-semibold text-slate-800">
              AI Performance Insights
            </h2>

            <p className="text-xs text-violet-600 mt-1">
              Powered by NerdBook AI
            </p>

          </div>

        </div>

        <span className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 bg-violet-100 text-violet-700 rounded-full">

          <Zap size={13} />
          AI Analysis

        </span>

      </div>


      {/* Error Message */}

      {error && (

        <div
          role="alert"
          className="flex items-start gap-2 bg-red-50 border border-red-100 text-red-600 p-4 rounded-xl text-sm mb-5"
        >

          <AlertCircle
            size={18}
            className="shrink-0 mt-0.5"
          />

          <span>{error}</span>

        </div>

      )}


      {/* Loading State */}

      {loading ? (

        <InsightsSkeleton />


      ) : !insights ? (


        /* Initial State */

        <div className="flex flex-col items-center justify-center text-center py-10 sm:py-14">

          <div className="relative mb-6">

            <div className="w-24 h-24 bg-violet-100 rounded-3xl flex items-center justify-center">

              <Brain
                size={46}
                className="text-violet-600"
                strokeWidth={1.6}
              />

            </div>

            <div className="absolute -top-2 -right-2 bg-white shadow-sm p-2 rounded-xl">

              <Sparkles
                size={20}
                className="text-purple-500"
              />

            </div>

          </div>

          <h3 className="text-xl font-bold text-slate-800">
            Understand your performance
          </h3>

          <p className="text-sm text-slate-500 max-w-sm leading-relaxed mt-3">

            Get personalized AI feedback on your
            strengths, learning patterns and areas
            that need improvement.

          </p>

          <button
            type="button"
            onClick={generateInsights}
            className="
              inline-flex items-center justify-center gap-2
              mt-7
              bg-gradient-to-r
              from-violet-600
              to-purple-600
              text-white
              px-6 py-3
              rounded-xl
              font-medium text-sm
              shadow-sm
              hover:shadow-md
              hover:from-violet-700
              hover:to-purple-700
              transition-all
              cursor-pointer
            "
          >

            <Sparkles size={18} />

            {error ? 'Try Again' : 'Generate Insights'}

          </button>

          <p className="text-xs text-slate-400 mt-4">

            Based on your selected quiz history

          </p>

        </div>


      ) : (


        /* Generated AI Insights */

        <div className="space-y-5">

          {/* Summary */}

          <div className="bg-white/90 rounded-xl border border-violet-100 p-4">

            <h3 className="text-sm font-semibold text-violet-700 flex items-center gap-2 mb-2">

              <Brain size={17} />

              Performance Summary

            </h3>

            <p className="text-sm text-slate-600 leading-relaxed">

              {insights.summary}

            </p>

          </div>


          {/* Strengths */}

          {insights.strengths?.length > 0 && (

            <div>

              <h3 className="flex items-center gap-2 text-sm font-semibold text-emerald-700 mb-3">

                <CheckCircle2 size={18} />

                Your Strengths

              </h3>

              <ul className="space-y-2.5">

                {insights.strengths.map(
                  (strength, index) => (

                    <li
                      key={index}
                      className="flex items-start gap-2.5"
                    >

                      <span className="w-2 h-2 rounded-full bg-emerald-500 mt-2 shrink-0" />

                      <p className="text-sm text-slate-600 leading-relaxed">
                        {strength}
                      </p>

                    </li>

                  )
                )}

              </ul>

            </div>

          )}


          {/* Areas for Improvement */}

          {insights.improvements?.length > 0 && (

            <div>

              <h3 className="flex items-center gap-2 text-sm font-semibold text-orange-600 mb-3">

                <Target size={18} />

                Areas to Improve

              </h3>

              <ul className="space-y-2.5">

                {insights.improvements.map(
                  (improvement, index) => (

                    <li
                      key={index}
                      className="flex items-start gap-2.5"
                    >

                      <span className="w-2 h-2 rounded-full bg-orange-400 mt-2 shrink-0" />

                      <p className="text-sm text-slate-600 leading-relaxed">
                        {improvement}
                      </p>

                    </li>

                  )
                )}

              </ul>

            </div>

          )}


          {/* Performance Trend */}

          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">

            <h3 className="flex items-center gap-2 text-sm font-semibold text-blue-700 mb-2">

              <TrendingUp size={17} />

              Performance Trend

            </h3>

            <p className="text-sm text-blue-700 leading-relaxed">

              {insights.trend}

            </p>

          </div>


          {/* Encouragement */}

          <div className="flex items-start gap-3">

            <Sparkles
              size={19}
              className="text-violet-500 shrink-0 mt-0.5"
            />

            <p className="text-sm font-medium text-violet-700 leading-relaxed">

              {insights.encouragement}

            </p>

          </div>


          {/* Regenerate Button */}

          <div className="border-t border-violet-100 pt-4 flex flex-wrap items-center justify-between gap-3">

            <span className="text-xs text-slate-400">

              {generatedAt &&
                `Generated ${new Date(
                  generatedAt
                ).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`}

            </span>

            <button
              type="button"
              onClick={generateInsights}
              disabled={loading}
              className="
                inline-flex items-center gap-2
                bg-white
                text-violet-600
                border border-violet-200
                px-4 py-2
                rounded-lg
                text-sm font-medium
                hover:bg-violet-100
                transition
                cursor-pointer
              "
            >

              <RefreshCw size={15} />

              Regenerate

            </button>

          </div>

        </div>

      )}

    </section>
  );
}


// ============================================
// INDIVIDUAL RECOMMENDATION
// ============================================

function RecommendationItem({ item }) {

  const style =
    recommendationStyles[item.type] ||
    recommendationStyles.topic;

  const Icon = style.icon;

  const priorityStyle =
    priorityStyles[item.priority] ||
    priorityStyles.Suggested;

  const destination = item.document_id
    ? `/document/${item.document_id}`
    : '/dashboard';

  return (
    <div
      className="
        bg-white
        border border-slate-100
        rounded-xl
        p-4
        hover:border-slate-200
        hover:shadow-sm
        transition-all
        duration-200
      "
    >

      <div className="flex items-start gap-3">

        {/* Icon */}

        <div
          className={`
            w-10 h-10
            rounded-xl
            flex items-center justify-center
            shrink-0
            ${style.bg}
            ${style.color}
          `}
        >

          <Icon size={21} />

        </div>


        {/* Content */}

        <div className="flex-1 min-w-0">

          <div className="flex flex-wrap items-center justify-between gap-2">

            <h3 className="font-semibold text-sm text-slate-800 break-words min-w-0">

              {item.title}

            </h3>

            <span
              className={`
                text-xs
                font-medium
                px-2.5 py-1
                rounded-full
                ${priorityStyle}
              `}
            >

              {item.priority}

            </span>

          </div>

          <p className="text-sm text-slate-500 mt-2 leading-relaxed break-words">

            {item.description}

          </p>


          {/* Action Button */}

          {item.action && (

            <Link
              to={destination}
              className="
                inline-flex items-center gap-1.5
                mt-3
                text-sm font-medium
                text-blue-600
                hover:text-blue-800
                transition
              "
            >

              {item.action}

              <ArrowRight size={15} />

            </Link>

          )}

        </div>

      </div>

    </div>
  );
}


// ============================================
// PERSONALIZED RECOMMENDATIONS CARD
// ============================================

function PersonalizedRecommendations({
  recommendations,
}) {

  const [showAll, setShowAll] = useState(false);

  const visibleRecommendations = showAll
    ? recommendations
    : recommendations.slice(0, 4);

  return (
    <section
      className="
        min-w-0
        bg-white
        border border-slate-200
        rounded-2xl
        shadow-sm
        p-5 sm:p-6
      "
    >

      {/* Header */}

      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">

        <div className="flex items-center gap-3">

          <div className="w-12 h-12 bg-amber-50 text-amber-500 rounded-xl flex items-center justify-center shrink-0">

            <Lightbulb size={25} />

          </div>

          <div>

            <h2 className="text-lg font-semibold text-slate-800">

              Recommended for You

            </h2>

            <p className="text-xs text-slate-500 mt-1">

              Personalized learning suggestions

            </p>

          </div>

        </div>

        <span className="bg-slate-100 text-slate-600 px-3 py-1.5 rounded-lg text-xs font-medium">

          {recommendations.length} Suggestions

        </span>

      </div>


      {/* Recommendations */}

      {recommendations.length === 0 ? (

        <div className="text-center py-12">

          <CircleCheck
            size={40}
            className="text-emerald-500 mx-auto mb-4"
          />

          <h3 className="font-semibold text-slate-800">

            No recommendations yet

          </h3>

          <p className="text-sm text-slate-500 mt-2">

            Complete more quizzes to receive
            personalized suggestions.

          </p>

        </div>

      ) : (

        <div className="space-y-3">

          {visibleRecommendations.map(
            (item, index) => (

              <RecommendationItem
                key={`${item.type}-${index}`}
                item={item}
              />

            )
          )}

        </div>

      )}


      {/* Show More */}

      {recommendations.length > 4 && (

        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="
            flex items-center justify-center gap-2
            w-full
            mt-5
            py-3
            rounded-xl
            text-blue-600
            text-sm font-medium
            hover:bg-blue-50
            transition
            cursor-pointer
          "
        >

          {showAll ? (
            <>
              Show Less
              <ChevronUp size={17} />
            </>
          ) : (
            <>
              View All {recommendations.length} Suggestions
              <ChevronDown size={17} />
            </>
          )}

        </button>

      )}

    </section>
  );
}


// ============================================
// MAIN EXPORTED COMPONENT
// ============================================

export default function AIInsights({
  analytics,
  period,
}) {

  if (!analytics || analytics.total_quizzes === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">

      <PerformanceInsights
        period={period}
      />

      <PersonalizedRecommendations
        recommendations={
          analytics.recommendations ?? []
        }
      />

    </div>
  );
}