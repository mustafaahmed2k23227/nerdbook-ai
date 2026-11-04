import { useState, useEffect } from 'react';
import Sidebar from '../components/Sidebar';
import api from '../api/client';

export default function Analytics() {
  const [data, setData] = useState(null);
  const [weakTopics, setWeakTopics] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [summaryRes, weakRes] = await Promise.all([
          api.get('/pdf/analytics/summary'),
          api.get('/pdf/analytics/weak-topics')
        ]);
        setData(summaryRes.data);
        setWeakTopics(weakRes.data.weak_topics || []);
      } catch (err) {
        console.error("Failed to fetch analytics", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <div className="flex"><Sidebar /><div className="p-10 flex-1">Loading analytics...</div></div>;

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <div className="flex-1 p-4 md:p-10 pb-24 md:pb-10">
        <h1 className="text-3xl font-bold text-gray-800 mb-8">Performance Analytics</h1>

        {!data || data.total_quizzes === 0 ? (
          <div className="bg-white p-10 rounded-lg shadow text-center">
            <p className="text-gray-500">No quiz data available yet. Take a quiz to see your stats!</p>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Top Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-lg shadow border-l-4 border-blue-500">
                <p className="text-gray-500 text-sm font-medium">Total Quizzes Taken</p>
                <p className="text-4xl font-bold text-gray-800 mt-2">{data.total_quizzes}</p>
              </div>
              <div className="bg-white p-6 rounded-lg shadow border-l-4 border-green-500">
                <p className="text-gray-500 text-sm font-medium">Average Score</p>
                <p className="text-4xl font-bold text-gray-800 mt-2">{data.average_score_percentage}%</p>
              </div>
            </div>

            {/* Recent Scores (Simple Bar Chart) */}
            <div className="bg-white p-6 rounded-lg shadow">
              <h2 className="text-xl font-bold text-gray-800 mb-4">Recent Scores</h2>
              <div className="flex items-end space-x-4 h-48 mt-4 border-b border-gray-200 pb-2">
                {data.recent_scores.map((score, idx) => (
                  <div key={idx} className="flex flex-col items-center flex-1">
                    <div 
                      className="w-full bg-blue-500 rounded-t hover:bg-blue-600 transition-all"
                      style={{ height: `${score.percentage}%` }}
                      title={`${score.score} (${score.percentage}%)`}
                    ></div>
                    <span className="text-xs text-gray-500 mt-2 truncate w-full text-center">
                      {score.percentage}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Weak Topics List */}
            <div className="bg-white p-6 rounded-lg shadow">
              <h2 className="text-xl font-bold text-gray-800 mb-4">All-Time Weak Topics</h2>
              {weakTopics.length === 0 ? (
                <p className="text-green-600">You have no weak topics. Keep it up!</p>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {weakTopics.map((t, idx) => (
                    <span key={idx} className="bg-red-50 text-red-700 border border-red-200 px-4 py-2 rounded-full text-sm font-medium">
                      {t.topic} (Missed {t.times_failed}x)
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}