import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import api from '../api/client';

export default function DocumentView() {
  const { id } = useParams(); // Grabs the ID from the URL
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);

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

  if (loading) return <div className="p-10 text-center">Loading document...</div>;
  if (!doc) return <div className="p-10 text-center text-red-500">Document not found or access denied.</div>;

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <div className="flex-1 p-10">
        <Link to="/dashboard" className="text-blue-600 hover:underline mb-4 inline-block">&larr; Back to Documents</Link>
        
        <div className="bg-white p-8 rounded-lg shadow-md">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">{doc.filename}</h1>
          <p className="text-gray-500 text-sm mb-8">
            {doc.character_count} characters extracted | Uploaded on {new Date(doc.created_at).toLocaleDateString()}
          </p>

          <div className="bg-gray-100 p-4 rounded text-sm text-gray-700 font-mono max-h-64 overflow-y-auto whitespace-pre-wrap">
            {doc.preview}...
          </div>

          {/* AI Tools will go here tomorrow */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <h2 className="text-xl font-bold text-gray-800 mb-4">AI Tools</h2>
            <p className="text-gray-500 italic">Coming tomorrow: Summary, Chat, and Quizzes!</p>
          </div>
        </div>
      </div>
    </div>
  );
}