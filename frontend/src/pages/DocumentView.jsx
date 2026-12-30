import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import api from '../api/client';
import Loader from '../components/Loader';
import FormattedText from '../components/FormattedText';

export default function DocumentView() {
  const { id } = useParams();
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Tab State
  const [activeTab, setActiveTab] = useState('summary'); // 'summary' or 'chat'

  // Summary State
  const [summary, setSummary] = useState('');
  const [loadingSummary, setLoadingSummary] = useState(false);

  // Chat State
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loadingChat, setLoadingChat] = useState(false);

    // Quiz State
  const [quizStatus, setQuizStatus] = useState('setup'); // 'setup', 'active', 'results'
  const [numQuestions, setNumQuestions] = useState(3);
  const [difficulty, setDifficulty] = useState('medium');
  const [questions, setQuestions] = useState([]);
  const [userAnswers, setUserAnswers] = useState([]);
  const [quizResult, setQuizResult] = useState(null);
  const [loadingQuiz, setLoadingQuiz] = useState(false);

  useEffect(() => {
    const fetchDoc = async () => {
      try {
        const response = await api.get(`/pdf/${id}`);
        setDoc(response.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchDoc();
  }, [id]);

  // Handle Summary Generation
  const handleGenerateSummary = async () => {
    setLoadingSummary(true);
    try {
      const response = await api.get(`/pdf/${id}/summary`);
      setSummary(response.data.summary);
    } catch (err) {
      setSummary("Failed to generate summary. Please try again.");
    } finally {
      setLoadingSummary(false);
    }
  };

  // Handle Chat Submission
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage = { role: 'user', text: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoadingChat(true);

    try {
      const response = await api.post(`/pdf/${id}/chat`, { question: userMessage.text });
      setMessages((prev) => [...prev, { role: 'ai', text: response.data.answer }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'ai', text: "Error: Could not get an answer." }]);
    } finally {
      setLoadingChat(false);
    }
  };

  // 1. Generate the Quiz
  const handleGenerateQuiz = async () => {
    setLoadingQuiz(true);
    try {
      const response = await api.post(`/pdf/${id}/quiz/generate?num_questions=${numQuestions}&difficulty=${difficulty}`);
      setQuestions(response.data.questions);
      // Initialize userAnswers with nulls (unanswered)
      setUserAnswers(new Array(response.data.questions.length).fill(null));
      setQuizStatus('active');
    } catch (err) {
      alert("Failed to generate quiz. The AI might be busy. Try again.");
    } finally {
      setLoadingQuiz(false);
    }
  };

  // 2. Submit the Quiz
  const handleSubmitQuiz = async () => {
    if (userAnswers.includes(null)) {
      alert("Please answer all questions before submitting!");
      return;
    }
    
    setLoadingQuiz(true);
    try {
      const response = await api.post(`/pdf/${id}/quiz/submit`, {
        questions: questions,
        user_answers: userAnswers
      });
      setQuizResult(response.data);
      setQuizStatus('results');
    } catch (err) {
      alert("Failed to submit quiz.");
    } finally {
      setLoadingQuiz(false);
    }
  };

  // 3. Reset Quiz for another attempt
  const resetQuiz = () => {
    setQuizStatus('setup');
    setQuestions([]);
    setUserAnswers([]);
    setQuizResult(null);
  };

    // Explanation State
  const [explanation, setExplanation] = useState('');
  const [loadingExplanation, setLoadingExplanation] = useState(false);
  const [language, setLanguage] = useState('en'); // 'en' or 'ur'
    
  // Handle Explanation Generation
  const handleGenerateExplanation = async (selectedLang) => {
    setLanguage(selectedLang);
    setLoadingExplanation(true);
    setExplanation(''); // Clear previous
    
    try {
      const response = await api.get(`/pdf/${id}/explain?lang=${selectedLang}`);
      setExplanation(response.data.explanation);
    } catch (err) {
      setExplanation("Failed to generate explanation. Please try again.");
    } finally {
      setLoadingExplanation(false);
    }
  };

  if (loading) return <div className="flex"><Sidebar /><Loader text="Loading document..." /></div>;
  if (!doc) return <div className="p-10 text-center text-red-500">Document not found or access denied.</div>;

  return (
    <div className="flex min-h-screen bg-gray-50">

  <Sidebar />

  <div className="min-w-0 flex-1 p-4 pb-28 md:p-10 md:pb-10">
        <Link to="/dashboard" className="text-blue-600 hover:underline mb-4 inline-block">&larr; Back to Documents</Link>
        
        <div className="bg-white p-8 rounded-lg shadow-md min-h-[80vh] flex flex-col">
          <h1 className="mb-2 wrap-anywhere text-2xl font-bold text-gray-800 md:text-3xl">

            {doc.filename}

          </h1>
          
          {/* Tabs */}
          <div className="flex border-b border-gray-200 mb-6 mt-4 overflow-x-auto sticky top-0 bg-white z-10 scrollbar-hide">
              <button 
              onClick={() => setActiveTab('summary')}
              className={`px-4 py-3 font-medium flex-shrink-0 ${activeTab === 'summary' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500'}`}
            >
              Summary
            </button>
            <button 
              onClick={() => setActiveTab('chat')}
              className={`px-4 md:px-6 py-3 font-medium flex-shrink-0 ${activeTab === 'chat' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              💬 Chat
            </button>
            <button 
              onClick={() => setActiveTab('quiz')}
              className={`px-4 md:px-6 py-3 font-medium flex-shrink-0 ${activeTab === 'quiz' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              🧠 Quiz
            </button>
            <button 
              onClick={() => setActiveTab('explain')}
              className={`px-4 md:px-6 py-3 font-medium flex-shrink-0 ${activeTab === 'explain' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              🌐 Explain
            </button>
          </div>

          {/* Summary Tab Content */}
          {activeTab === 'summary' && (
            <div className="flex-1 flex flex-col items-center justify-center min-h-[50vh]">
              {!summary && !loadingSummary && (
                <div className="text-center p-6 max-w-md">
                  <div className="text-5xl mb-4">✨</div>
                  <h3 className="text-xl font-bold text-gray-800 mb-2">Generate a Summary</h3>
                  <p className="text-gray-500 mb-6">Let AI read this document and give you the key takeaways instantly.</p>
                  <button 
                    onClick={handleGenerateSummary} 
                    className="bg-blue-600 text-white px-8 py-3 rounded-full hover:bg-blue-700 shadow-lg transition-transform active:scale-95 w-full md:w-auto"
                  >
                    Generate Summary
                  </button>
                </div>
              )}
              
              {loadingSummary && <Loader text="Analyzing document..." />}
              
              {summary && (
                <div className="w-full bg-blue-50 p-6 rounded-lg text-gray-800">
                <FormattedText text={summary} dir="ltr" />
                </div>
              )}
            </div>
          )}

          {/* Chat Tab Content */}
          {activeTab === 'chat' && (
            <div className="flex-1 flex flex-col h-[60vh]">
              <div className="flex-1 overflow-y-auto mb-4 space-y-4 p-4 bg-gray-50 rounded-lg">
                {messages.length === 0 && (
                  <p className="text-center text-gray-500 mt-10">Ask a question about this document.</p>
                )}
                {messages.map((msg, idx) => (
                  <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[70%] p-3 rounded-lg ${msg.role === 'user' ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-800'}`}>
                      {msg.text}
                    </div>
                  </div>
                ))}
                {loadingChat && (
                  <div className="flex items-center space-x-2 text-gray-500">
                  <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                  <span>NerdBook AI is typing...</span>
                  </div>
                )}
              </div>
              
                <form onSubmit={handleSendMessage} className="flex flex-col md:flex-row gap-2">
                <input 
                  type="text" 
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask a question..."
                  className="flex-1 border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:border-blue-500"
                />
                <button type="submit" disabled={loadingChat} className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium">
                  Send
                </button>
              </form>
            </div>
          )}

          {/* Quiz Tab Content */}
          {activeTab === 'quiz' && (
            <div className="flex-1 h-[60vh] overflow-y-auto">
              
              {/* QUIZ SETUP */}
              {quizStatus === 'setup' && (
                <div className="max-w-md mx-auto mt-10 text-center">
                  <h2 className="text-2xl font-bold mb-6">Create a Custom Quiz</h2>
                  <div className="mb-4 text-left">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Number of Questions</label>
                    <input 
                      type="number" 
                      min="1" max="10"
                      value={numQuestions} 
                      onChange={(e) => setNumQuestions(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg p-2"
                    />
                  </div>
                  <div className="mb-6 text-left">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Difficulty</label>
                    <select 
                      value={difficulty} 
                      onChange={(e) => setDifficulty(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg p-2"
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                  <button onClick={handleGenerateQuiz} disabled={loadingQuiz} className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">
                    {loadingQuiz ? 'Generating...' : 'Generate Quiz'}
                  </button>
                </div>
              )}

              {/* QUIZ ACTIVE */}
              {quizStatus === 'active' && (
                <div className="max-w-3xl mx-auto pb-10">
                  <h2 className="text-2xl font-bold mb-6">Quiz Time!</h2>
                  {questions.map((q, qIndex) => (
                    <div key={qIndex} className="bg-gray-50 p-6 rounded-lg mb-4 border border-gray-200">
                      <p className="font-semibold text-lg mb-4">{qIndex + 1}. {q.question}</p>
                      <div className="space-y-2">
                        {q.options.map((opt, oIndex) => (
                          <label key={oIndex} className={`flex items-center p-3 rounded border cursor-pointer ${userAnswers[qIndex] === oIndex ? 'bg-blue-50 border-blue-500' : 'border-gray-200 hover:bg-gray-100'}`}>
                            <input 
                              type="radio" 
                              name={`question-${qIndex}`} 
                              value={oIndex}
                              checked={userAnswers[qIndex] === oIndex}
                              onChange={() => {
                                const newAnswers = [...userAnswers];
                                newAnswers[qIndex] = oIndex;
                                setUserAnswers(newAnswers);
                              }}
                              className="mr-3"
                            />
                            {opt}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                  <button onClick={handleSubmitQuiz} disabled={loadingQuiz} className="w-full bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 font-bold text-lg">
                    {loadingQuiz ? 'Submitting...' : 'Submit Answers'}
                  </button>
                </div>
              )}

              {/* QUIZ RESULTS */}
              {quizStatus === 'results' && quizResult && (
                <div className="max-w-md mx-auto mt-10 text-center">
                  <h2 className="text-3xl font-bold mb-4">Quiz Complete!</h2>
                  <div className="bg-blue-50 p-8 rounded-full w-32 h-32 flex flex-col items-center justify-center mx-auto mb-6 border-4 border-blue-500">
                    <span className="text-4xl font-bold text-blue-700">{quizResult.score}</span>
                    <span className="text-sm text-blue-500">out of {quizResult.total_questions}</span>
                  </div>
                  
                  {quizResult.weak_topics.length > 0 ? (
                    <div className="mb-8">
                      <p className="text-red-600 font-semibold mb-2">Topics to review:</p>
                      <ul className="flex flex-wrap justify-center gap-2">
                        {quizResult.weak_topics.map((topic, i) => (
                          <li key={i} className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-sm">{topic}</li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-green-600 font-semibold mb-8">Perfect score! No weak topics.</p>
                  )}

                  <button onClick={resetQuiz} className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
                    Take Another Quiz
                  </button>
                </div>
              )}
            </div>
          )}
          
          {/* Explanation Tab Content */}
          {activeTab === 'explain' && (
            <div className="flex-1">
              <div className="flex justify-center gap-4 mb-6 mt-4">
                <button 
                  onClick={() => handleGenerateExplanation('en')}
                  className={`px-6 py-2 rounded-lg font-medium transition ${language === 'en' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
                >
                  English
                </button>
                <button 
                  onClick={() => handleGenerateExplanation('ur')}
                  className={`px-6 py-2 rounded-lg font-medium transition ${language === 'ur' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
                >
                  اردو (Urdu)
                </button>
              </div>

              {loadingExplanation && <p className="text-center text-blue-600 animate-pulse mt-10">Generating explanation...</p>}

              {!explanation && !loadingExplanation && (
                <p className="text-center text-gray-500 mt-10">Select a language above to generate an explanation of this document.</p>
              )}

              {explanation && (
                <div className="bg-indigo-50 p-6 rounded-lg w-full mt-4">
                <FormattedText text={explanation} dir={language === 'ur' ? 'rtl' : 'ltr'} />
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}