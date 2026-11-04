import { useState, useEffect } from 'react';
import Sidebar from '../components/Sidebar';
import api from '../api/client';

export default function Planner() {
  const [weakTopics, setWeakTopics] = useState([]);
  const [hours, setHours] = useState(2);
  const [deadline, setDeadline] = useState('');
  const [plan, setPlan] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Fetch weak topics on load to suggest them
    const fetchWeakTopics = async () => {
      try {
        const res = await api.get('/pdf/analytics/weak-topics');
        // Extract just the names of the topics
        setWeakTopics(res.data.weak_topics.map(t => t.topic));
      } catch (err) {
        console.error(err);
      }
    };
    fetchWeakTopics();
  }, []);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await api.post('/pdf/planner/generate', {
        hours_per_day: parseInt(hours),
        deadline_date: deadline,
        weak_topics: weakTopics
      });
      setPlan(response.data.plan);
    } catch (err) {
      alert("Failed to generate plan. Ensure your date is in the future.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <div className="flex-1 p-4 md:p-10 pb-24 md:pb-10">
        <h1 className="text-3xl font-bold text-gray-800 mb-8">Personalized Study Planner</h1>

        <div className="bg-white p-6 rounded-lg shadow mb-8">
          <form onSubmit={handleGenerate} className="flex gap-4 items-end flex-wrap">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Hours Available Per Day</label>
              <input 
                type="number" min="1" max="12" required
                value={hours} onChange={(e) => setHours(e.target.value)}
                className="border border-gray-300 rounded-lg p-2 w-32"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Target Deadline</label>
              <input 
                type="date" required
                value={deadline} onChange={(e) => setDeadline(e.target.value)}
                className="border border-gray-300 rounded-lg p-2"
              />
            </div>
            <button type="submit" disabled={loading} className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 h-[42px]">
              {loading ? 'Generating...' : 'Generate Plan'}
            </button>
          </form>
          
          {weakTopics.length > 0 && (
            <div className="mt-4 text-sm text-gray-600">
              <strong>Based on your weak topics:</strong> {weakTopics.join(", ")}
            </div>
          )}
        </div>

        {plan.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-gray-800">Your Study Schedule</h2>
            {plan.map((day, idx) => (
              <div key={idx} className="bg-white p-6 rounded-lg shadow border-l-4 border-blue-500 flex flex-col md:flex-row gap-6">
                <div className="md:w-1/4 border-b md:border-b-0 md:border-r border-gray-200 pb-4 md:pb-0">
                  <p className="text-lg font-bold text-blue-600">{day.date}</p>
                  <p className="text-sm text-gray-500">{day.hours_allocated} Hours</p>
                </div>
                <div className="md:w-3/4">
                  <div className="flex flex-wrap gap-2 mb-3">
                    {day.topics_to_study.map((t, i) => (
                      <span key={i} className="bg-blue-50 text-blue-700 px-3 py-1 rounded-full text-sm font-medium">{t}</span>
                    ))}
                  </div>
                  <p className="text-gray-700 text-sm italic">💡 {day.advice}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}