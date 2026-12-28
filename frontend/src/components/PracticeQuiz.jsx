import { useEffect, useRef, useState } from 'react';

import {
  X,
  Target,
  Sparkles,
  LoaderCircle,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Trophy,
  RotateCcw,
  AlertCircle,
  BookOpen,
} from 'lucide-react';

import api from '../api/client';


export default function PracticeQuiz({
  topic,
  onClose,
  onComplete,
}) {

  const dialogRef = useRef(null);

  const [documents, setDocuments] = useState([]);

  const [documentId, setDocumentId] = useState('');

  const [difficulty, setDifficulty] = useState('Easy');

  const [questionCount, setQuestionCount] = useState(5);

  const [stage, setStage] = useState('setup');

  const [loadingDocs, setLoadingDocs] = useState(true);

  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState('');

  const [quiz, setQuiz] = useState(null);

  const [answers, setAnswers] = useState([]);

  const [current, setCurrent] = useState(0);

  const [result, setResult] = useState(null);

  const [showReview, setShowReview] = useState(false);

  const requestRef = useRef(null);


  // ==========================================
  // OPEN DIALOG AND FETCH DOCUMENTS
  // ==========================================

  useEffect(() => {

    const dialog = dialogRef.current;

    dialog.showModal();

    const controller = new AbortController();

    const loadDocuments = async () => {

      try {

        const response = await api.get(
          '/practice/documents',
          {
            signal: controller.signal,
          }
        );

        if (controller.signal.aborted) return;

        setDocuments(response.data);

        if (response.data.length === 1) {
          setDocumentId(
            String(response.data[0].id)
          );
        }

      } catch (err) {

        if (!controller.signal.aborted) {
          console.error(err);

          setError(
            'Unable to load your documents.'
          );
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoadingDocs(false);
        }
      }
    };

    loadDocuments();

    return () => {

      controller.abort();

      requestRef.current?.abort();

      dialog.close();
    };

  }, []);


  // ==========================================
  // CLOSE QUIZ
  // ==========================================

  const handleClose = () => {

    if (submitting) return;

    if (
      stage === 'quiz' &&
      !window.confirm(
        'Leave this quiz? Your unsubmitted answers will be lost.'
      )
    ) {
      return;
    }

    onClose();
  };


  // ==========================================
  // GENERATE QUIZ
  // ==========================================

  const generateQuiz = async () => {

    if (!documentId) {

      setError(
        'Please select a source document.'
      );

      return;
    }

    if (requestRef.current) return;

    const controller = new AbortController();

    requestRef.current = controller;

    setError('');

    setStage('loading');

    try {

      const response = await api.post(
        '/practice/generate',

        {
          document_id: Number(documentId),

          topic,

          difficulty,

          num_questions: questionCount,
        },

        {
          signal: controller.signal,

          timeout: 150000,
        }
      );

      if (controller.signal.aborted) return;

      const generatedQuiz = response.data;

      setQuiz(generatedQuiz);

      setAnswers(
        Array(
          generatedQuiz.questions.length
        ).fill(null)
      );

      setCurrent(0);

      setResult(null);

      setShowReview(false);

      setStage('quiz');

    } catch (err) {

      if (controller.signal.aborted) return;

      console.error(err);

      const detail = err.response?.data?.detail;

      setError(
        typeof detail === 'string'
          ? detail
          : 'Unable to generate your quiz. Please try again.'
      );

      setStage('setup');

    } finally {

      requestRef.current = null;
    }
  };


  // ==========================================
  // SELECT ANSWER
  // ==========================================

  const selectAnswer = (index) => {

    if (submitting) return;

    setAnswers((previous) => {

      const updated = [...previous];

      updated[current] = index;

      return updated;
    });

    setError('');
  };


  // ==========================================
  // SUBMIT QUIZ
  // ==========================================

  const submitQuiz = async () => {

    if (submitting || requestRef.current) return;

    const unanswered = answers.findIndex(
      (answer) => answer === null
    );

    if (unanswered !== -1) {

      setCurrent(unanswered);

      setError(
        'Please answer every question.'
      );

      return;
    }

    const controller = new AbortController();

    requestRef.current = controller;

    setSubmitting(true);

    setError('');

    try {

      const response = await api.post(
        `/practice/${quiz.session_id}/submit`,

        {
          answers,
        },

        {
          signal: controller.signal,
        }
      );

      if (controller.signal.aborted) return;

      setResult(response.data);

      setStage('results');

      onComplete?.();

    } catch (err) {

      if (controller.signal.aborted) return;

      console.error(err);

      const detail = err.response?.data?.detail;

      setError(
        typeof detail === 'string'
          ? detail
          : 'Unable to submit your answers.'
      );

    } finally {

      requestRef.current = null;

      if (!controller.signal.aborted) {
        setSubmitting(false);
      }
    }
  };


  const answeredCount = answers.filter(
    (answer) => answer !== null
  ).length;

  const question = quiz?.questions[current];


  // ==========================================
  // MODAL
  // ==========================================

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="practice-title"
      onCancel={(event) => {
        event.preventDefault();
        handleClose();
      }}
      className="
        m-auto
        w-[calc(100%-2rem)]
        max-w-2xl
        max-h-[90vh]
        overflow-y-auto
        rounded-2xl
        bg-white
        shadow-2xl
        p-0
        backdrop:bg-slate-900/50
        backdrop:backdrop-blur-sm
      "
    >

      {/* Header */}

      <div className="sticky top-0 bg-white z-10 flex justify-between items-center border-b border-slate-100 p-5">

        <div className="flex items-center gap-3 min-w-0">

          <div className="w-11 h-11 rounded-xl bg-violet-100 text-violet-600 flex items-center justify-center shrink-0">

            <Target size={23} />

          </div>

          <div className="min-w-0">

            <h2
              id="practice-title"
              className="font-bold text-lg text-slate-800"
            >
              Targeted Practice
            </h2>

            <p className="text-sm text-violet-600 break-words">
              {topic}
            </p>

          </div>

        </div>

        <button
          type="button"
          onClick={handleClose}
          disabled={submitting}
          aria-label="Close practice quiz"
          className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
        >
          <X size={21} />
        </button>

      </div>


      <div className="p-5 sm:p-7">

        {/* Error */}

        {error && (

          <div
            role="alert"
            className="flex gap-2 items-start bg-red-50 text-red-600 text-sm p-4 rounded-xl mb-5"
          >

            <AlertCircle
              size={18}
              className="shrink-0"
            />

            {error}

          </div>

        )}


        {/* ====================================
            QUIZ SETTINGS
        ==================================== */}

        {stage === 'setup' && (

          <div className="space-y-6">

            <div className="bg-violet-50 border border-violet-100 rounded-xl p-4">

              <p className="text-sm text-violet-700 leading-relaxed">

                Select a PDF containing this topic.
                NerdBook AI will generate practice
                questions using its relevant content.

              </p>

            </div>


            {/* Document Selection */}

            <div>

              <label
                htmlFor="practice-document"
                className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-3"
              >

                <BookOpen size={17} />

                Source Document

              </label>

              <select
                id="practice-document"
                value={documentId}
                onChange={(event) =>
                  setDocumentId(event.target.value)
                }
                disabled={loadingDocs}
                className="w-full border border-slate-200 p-3 rounded-xl text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-violet-200"
              >

                <option value="">
                  {loadingDocs
                    ? 'Loading documents...'
                    : 'Select a PDF'}
                </option>

                {documents.map((doc) => (

                  <option
                    key={doc.id}
                    value={doc.id}
                  >
                    {doc.filename}
                  </option>

                ))}

              </select>

              {!loadingDocs &&
                documents.length === 0 && (

                <p className="mt-2 text-sm text-orange-600">
                  Upload a PDF with readable text
                  before starting practice.
                </p>

              )}

            </div>


            {/* Question Count */}

            <div>

              <p className="text-sm font-semibold text-slate-700 mb-3">
                Number of Questions
              </p>

              <div className="grid grid-cols-3 gap-3">

                {[5, 10, 15].map((count) => (

                  <button
                    key={count}
                    type="button"
                    aria-pressed={questionCount === count}
                    onClick={() => setQuestionCount(count)}
                    className={`
                      py-3 rounded-xl border
                      font-medium transition cursor-pointer
                      ${
                        questionCount === count
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'border-slate-200 text-slate-600 hover:bg-violet-50'
                      }
                    `}
                  >
                    {count}
                  </button>

                ))}

              </div>

            </div>


            {/* Difficulty */}

            <div>

              <p className="text-sm font-semibold text-slate-700 mb-3">
                Difficulty
              </p>

              <div className="grid grid-cols-3 gap-3">

                {['Easy', 'Medium', 'Hard'].map(
                  (level) => (

                    <button
                      key={level}
                      type="button"
                      aria-pressed={difficulty === level}
                      onClick={() => setDifficulty(level)}
                      className={`
                        py-3 rounded-xl border
                        text-sm font-medium transition cursor-pointer
                        ${
                          difficulty === level
                            ? 'bg-violet-600 text-white border-violet-600'
                            : 'border-slate-200 text-slate-600 hover:bg-violet-50'
                        }
                      `}
                    >
                      {level}
                    </button>

                  )
                )}

              </div>

            </div>


            {/* Generate */}

            <button
              type="button"
              onClick={generateQuiz}
              disabled={!documentId || loadingDocs}
              className="w-full flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 text-white py-3.5 rounded-xl font-medium transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >

              <Sparkles size={19} />

              Generate Practice Quiz

            </button>

          </div>

        )}


        {/* ====================================
            LOADING
        ==================================== */}

        {stage === 'loading' && (

          <div
            role="status"
            className="text-center py-16"
          >

            <LoaderCircle
              size={48}
              className="mx-auto text-violet-600 animate-spin mb-5"
            />

            <h3 className="text-lg font-semibold text-slate-800">
              Generating your practice quiz
            </h3>

            <p className="text-sm text-slate-500 mt-3">
              Finding relevant material and preparing
              personalized questions...
            </p>

          </div>

        )}


        {/* ====================================
            QUIZ QUESTIONS
        ==================================== */}

        {stage === 'quiz' && question && (

          <div>

            <div className="flex justify-between gap-3 text-sm text-slate-500 mb-3">

              <span>
                Question {current + 1} of {quiz.questions.length}
              </span>

              <span>
                {answeredCount} answered
              </span>

            </div>

            <div className="h-2 bg-slate-100 rounded-full overflow-hidden mb-7">

              <div
                className="h-full bg-violet-600 rounded-full transition-all duration-300"
                style={{
                  width: `${
                    (answeredCount / quiz.questions.length) * 100
                  }%`,
                }}
              />

            </div>

            <h3 className="text-lg font-semibold text-slate-800 leading-relaxed mb-6">

              {question.question}

            </h3>


            {/* Options */}

            <div className="space-y-3">

              {question.options.map((option, index) => {

                const selected = answers[current] === index;

                return (
                  <button
                    key={index}
                    type="button"
                    disabled={submitting}
                    aria-pressed={selected}
                    onClick={() => selectAnswer(index)}
                    className={`
                      w-full flex items-center gap-3
                      p-4 border rounded-xl text-left
                      transition cursor-pointer
                      ${
                        selected
                          ? 'bg-violet-50 border-violet-500 text-violet-800'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-violet-300'
                      }
                    `}
                  >

                    <span
                      className={`
                        w-8 h-8 rounded-lg
                        flex items-center justify-center
                        text-sm font-semibold shrink-0
                        ${
                          selected
                            ? 'bg-violet-600 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }
                      `}
                    >

                      {String.fromCharCode(65 + index)}

                    </span>

                    <span className="text-sm leading-relaxed break-words min-w-0">
                      {option}
                    </span>

                  </button>
                );
              })}

            </div>


            {/* Navigation */}

            <div className="flex justify-between gap-3 mt-7">

              <button
                type="button"
                disabled={current === 0 || submitting}
                onClick={() => setCurrent((prev) => prev - 1)}
                className="flex items-center gap-1 border border-slate-200 px-4 py-3 rounded-xl text-sm text-slate-600 disabled:opacity-40 cursor-pointer"
              >

                <ChevronLeft size={17} />
                Previous

              </button>

              {current < quiz.questions.length - 1 ? (

                <button
                  type="button"
                  onClick={() => setCurrent((prev) => prev + 1)}
                  className="flex items-center gap-1 bg-violet-600 hover:bg-violet-700 text-white px-5 py-3 rounded-xl text-sm cursor-pointer"
                >

                  Next
                  <ChevronRight size={17} />

                </button>

              ) : (

                <button
                  type="button"
                  onClick={submitQuiz}
                  disabled={submitting}
                  className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 rounded-xl text-sm disabled:opacity-50 cursor-pointer"
                >

                  {submitting ? (
                    <LoaderCircle
                      size={18}
                      className="animate-spin"
                    />
                  ) : (
                    <CheckCircle2 size={18} />
                  )}

                  {submitting ? 'Submitting...' : 'Submit Quiz'}

                </button>

              )}

            </div>

          </div>

        )}


        {/* ====================================
            QUIZ RESULTS
        ==================================== */}

        {stage === 'results' && result && (

          <div>

            <div className="text-center py-5">

              <div className="w-20 h-20 bg-amber-50 rounded-2xl flex items-center justify-center mx-auto mb-5">

                <Trophy
                  size={40}
                  className="text-amber-500"
                />

              </div>

              <h3 className="text-2xl font-bold text-slate-800">

                Practice Completed!

              </h3>

              <div
                className={`text-5xl font-bold my-5 ${
                  result.percentage >= 80
                    ? 'text-emerald-600'
                    : result.percentage >= 50
                    ? 'text-blue-600'
                    : 'text-orange-500'
                }`}
              >
                {result.percentage}%
              </div>

              <p className="text-slate-600">

                {result.score} out of {result.total} correct

              </p>

              <p className="text-sm text-emerald-600 mt-3">

                Your practice results have been saved.

              </p>

            </div>


            {/* Review Answers */}

            <button
              type="button"
              onClick={() => setShowReview((prev) => !prev)}
              className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl py-3 text-sm font-medium transition cursor-pointer"
            >

              {showReview
                ? 'Hide Answer Review'
                : 'Review Answers'}

            </button>


            {showReview && (

              <div className="space-y-4 mt-5">

                {result.review.map((item, index) => (

                  <div
                    key={index}
                    className={`border rounded-xl p-4 ${
                      item.is_correct
                        ? 'bg-emerald-50 border-emerald-100'
                        : 'bg-red-50 border-red-100'
                    }`}
                  >

                    <div className="flex items-start gap-2 mb-3">

                      {item.is_correct ? (

                        <CheckCircle2
                          size={19}
                          className="text-emerald-600 shrink-0"
                        />

                      ) : (

                        <XCircle
                          size={19}
                          className="text-red-500 shrink-0"
                        />

                      )}

                      <p className="text-sm font-semibold text-slate-800">

                        {index + 1}. {item.question}

                      </p>

                    </div>

                    <p className="text-sm text-slate-600 mb-2">

                      Your answer: {item.options[item.selected_index]}

                    </p>

                    {!item.is_correct && (

                      <p className="text-sm text-emerald-700 font-medium mb-2">

                        Correct answer: {item.options[item.correct_index]}

                      </p>

                    )}

                    <p className="text-sm text-slate-600 leading-relaxed">

                      {item.explanation}

                    </p>

                  </div>

                ))}

              </div>

            )}


            {/* Result Actions */}

            <div className="flex gap-3 mt-6">

              <button
                type="button"
                onClick={onClose}
                className="flex-1 border border-slate-200 text-slate-700 rounded-xl py-3 text-sm cursor-pointer"
              >
                Done
              </button>

              <button
                type="button"
                onClick={() => {
                  setStage('setup');
                  setError('');
                  setShowReview(false);
                }}
                className="flex-1 flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl py-3 text-sm cursor-pointer"
              >

                <RotateCcw size={16} />

                Practice Again

              </button>

            </div>

          </div>

        )}

      </div>

    </dialog>
  );
}