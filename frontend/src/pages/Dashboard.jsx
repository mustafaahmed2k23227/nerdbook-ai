import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import UploadModal from '../components/UploadModal';
import api from '../api/client';

export default function Dashboard() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDocuments = async () => {
      try {
        const response = await api.get('/pdf/list');
        setDocuments(response.data);
      } catch (err) {
        console.error("Failed to fetch documents", err);
        setError("Could not load documents. Make sure the backend is running.");
      } finally {
        setLoading(false);
      }
    };
    fetchDocuments();
  }, []);

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      
      <div className="flex-1 p-4 md:p-10 pb-24 md:pb-10">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800">My Documents</h1>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition"
          >
            Upload PDF
          </button>
        </div>

        {error && (
          <div className="bg-red-100 text-red-700 p-4 rounded mb-6 border border-red-300">
            {error}
          </div>
        )}
        
        {loading ? (
          <p className="text-gray-500">Loading your documents...</p>
        ) : documents.length === 0 ? (
          <div className="bg-white p-10 rounded-lg shadow text-center border-2 border-dashed border-gray-300">
            <p className="text-gray-500 mb-4">You haven't uploaded any PDFs yet.</p>
            <button onClick={() => setIsModalOpen(true)} className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
              Upload your first PDF
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {documents.map((doc) => (
              <Link 
                to={`/document/${doc.id}`} 
                key={doc.id} 
                className="block bg-white p-6 rounded-lg shadow hover:shadow-md transition-shadow border border-transparent hover:border-blue-300"
              >
                <div className="text-4xl mb-4">📄</div>
                <h3 className="font-bold text-gray-800 truncate" title={doc.filename}>
                  {doc.filename}
                </h3>
                <p className="text-sm text-gray-500 mt-1">
                  Uploaded: {new Date(doc.created_at).toLocaleDateString()}
                </p>
                <div className="mt-4 pt-4 border-t border-gray-100 flex justify-between items-center">
                  <span className={`text-xs px-2 py-1 rounded-full ${doc.has_text ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {doc.has_text ? 'AI Ready' : 'No Text'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <UploadModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onUploadSuccess={(newDoc) => setDocuments([newDoc, ...documents])} 
      />
    </div>
  );
}