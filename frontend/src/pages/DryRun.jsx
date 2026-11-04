import { useState } from 'react';
import Sidebar from '../components/Sidebar';
import api from '../api/client';

export default function DryRun() {
  const [code, setCode] = useState('int x = 5;\nint y = 10;\nx = x + y;\ncout << x;');
  const [trace, setTrace] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleRun = async () => {
    setLoading(true);
    try {
      const response = await api.post('/pdf/dryrun/execute', { code });
      setTrace(response.data.trace);
    } catch (err) {
      alert("Failed to execute.");
    } finally {
      setLoading(false);
    }
  };

      return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      {/* flex-col makes everything stack vertically */}
      <div className="flex-1 p-4 md:p-8 pb-24 md:pb-10 flex flex-col gap-8">
        
        {/* Code Editor Section */}
        <div className="w-full flex flex-col">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-800 mb-4">C++ Dry Run Visualizer</h1>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full h-64 p-4 font-mono text-sm border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 bg-gray-900 text-green-400"
            spellCheck="false"
          />
          <button 
            onClick={handleRun} 
            disabled={loading} 
            className="mt-4 w-full bg-blue-600 text-white px-8 py-3 rounded-lg hover:bg-blue-700 font-bold transition-colors"
          >
            {loading ? 'Executing...' : 'Run Code'}
          </button>
        </div>

        {/* Execution Trace Section */}
        <div className="w-full flex flex-col">
          <h2 className="text-2xl md:text-3xl font-bold text-gray-800 mb-4">Execution Trace</h2>
          <div className="space-y-4">
            {trace.length === 0 && (
              <p className="text-gray-500 italic p-4 bg-white rounded-lg border border-gray-200 w-full">
                Run code to see the step-by-step trace.
              </p>
            )}
            
            {/* Each step takes full width */}
            {trace.map((step, idx) => (
              <div key={idx} className="w-full bg-white p-5 rounded-lg shadow border border-gray-200">
                <div className="flex justify-between items-center mb-3 border-b pb-3">
                  <span className="text-sm font-bold text-blue-600">Step {step.step}</span>
                  <span className="text-xs bg-gray-100 px-3 py-1 rounded font-mono text-gray-700">{step.line}</span>
                </div>
                <p className="text-gray-800 font-medium mb-4">{step.explanation}</p>
                
                {step.all_variables && (
                  <div className="flex flex-wrap gap-2 bg-gray-50 p-4 rounded text-sm font-mono">
                    {Object.entries(step.all_variables).map(([k, v]) => (
                      <span key={k} className="bg-white px-3 py-1 border border-gray-300 rounded shadow-sm text-blue-800 font-bold">
                        {k} = {String(v)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}