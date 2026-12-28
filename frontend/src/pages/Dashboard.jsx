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

  // Document removal states
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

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

  // Remove document
  const handleDelete = async () => {
    if (!selectedDocument || isDeleting) return;

    const documentId = selectedDocument.id;

    try {
      setIsDeleting(true);
      setError('');

      await api.delete(`/pdf/${documentId}`);

      setDocuments((prevDocuments) =>
        prevDocuments.filter((doc) => doc.id !== documentId)
      );

      setSelectedDocument(null);

    } catch (err) {
      console.error("Failed to remove document", err);
      setError("Failed to remove document. Please try again.");
      setSelectedDocument(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />

      <div className="flex-1 min-w-0 p-4 md:p-10 pb-24 md:pb-10">

        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800">
            My Documents
          </h1>

          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition"
          >
            Upload PDF
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-100 text-red-700 p-4 rounded mb-6 border border-red-300">
            {error}
          </div>
        )}

        {/* Documents */}
        {loading ? (
          <p className="text-gray-500">Loading your documents...</p>

        ) : documents.length === 0 ? (

          <div className="bg-white p-10 rounded-lg shadow text-center border-2 border-dashed border-gray-300">
            <p className="text-gray-500 mb-4">
              You haven't uploaded any PDFs yet.
            </p>

            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
            >
              Upload your first PDF
            </button>
          </div>

        ) : (

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

            {documents.map((doc) => (
              <div
                key={doc.id}
                className="relative bg-white p-6 rounded-lg shadow hover:shadow-md transition-shadow border border-transparent hover:border-blue-300"
              >

                {/* Document Details */}
                <Link
                  to={`/document/${doc.id}`}
                  className="block after:absolute after:inset-0"
                >
                  <div className="text-4xl mb-4">📄</div>

                  <h3
                    className="font-bold text-gray-800 truncate"
                    title={doc.filename}
                  >
                    {doc.filename}
                  </h3>

                  <p className="text-sm text-gray-500 mt-1">
                    Uploaded: {new Date(doc.created_at).toLocaleDateString()}
                  </p>
                </Link>

                {/* Card Footer */}
                <div className="mt-4 pt-4 border-t border-gray-100 flex justify-between items-center">

                  {/* AI Status */}
                  <span
                    className={`text-xs px-2 py-1 rounded-full ${
                      doc.has_text
                        ? 'bg-green-100 text-green-700'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {doc.has_text ? 'AI Ready' : 'No Text'}
                  </span>

                  {/* Remove Button */}
                  <button
                    type="button"
                    onClick={() => setSelectedDocument(doc)}
                    aria-label={`Remove ${doc.filename}`}
                    className="relative z-10 text-xs font-medium bg-red-50 text-red-600 px-3 py-2 rounded-lg hover:bg-red-600 hover:text-white transition-colors cursor-pointer"
                  >
                    Remove
                  </button>

                </div>
              </div>
            ))}

          </div>
        )}
      </div>

      {/* Upload Modal */}
      <UploadModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onUploadSuccess={(newDoc) =>
          setDocuments((prev) => [newDoc, ...prev])
        }
      />

      {/* Remove Confirmation Modal */}
      {selectedDocument && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-title"
            className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 text-center"
          >

            <div className="text-4xl mb-4">🗑️</div>

            <h2
              id="remove-title"
              className="text-xl font-bold text-gray-800 mb-3"
            >
              Remove Document
            </h2>

            <p className="text-gray-600 mb-2">
              Are you sure you want to remove this file?
            </p>

            <p className="text-sm font-semibold text-gray-800 mb-6 break-all">
              {selectedDocument.filename}
            </p>

            <div className="flex gap-3">

              {/* No Button */}
              <button
                type="button"
                autoFocus
                disabled={isDeleting}
                onClick={() => setSelectedDocument(null)}
                className="flex-1 bg-gray-100 text-gray-700 py-2.5 rounded-lg font-medium hover:bg-gray-200 transition disabled:opacity-50 cursor-pointer"
              >
                No
              </button>

              {/* Yes Button */}
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex-1 bg-red-600 text-white py-2.5 rounded-lg font-medium hover:bg-red-700 transition disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? 'Removing...' : 'Yes'}
              </button>

            </div>
          </div>
        </div>
      )}
    </div>
  );
}