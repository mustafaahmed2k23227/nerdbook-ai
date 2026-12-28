import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import DocumentView from './pages/DocumentView';
import Analytics from './pages/Analytics';
import Planner from './pages/Planner';
import DryRun from './pages/DryRun';
import ErrorBoundary from './components/ErrorBoundary';
import Profile from './pages/Profile';
import { FocusProvider } from './components/Focus';

const ProtectedRoute = ({ children }) => {

  const token = localStorage.getItem('token');

  if (!token) {

    return <Navigate to="/" replace />;
  }

  return (

    <FocusProvider>

      {children}

    </FocusProvider>
  );
};

function App() {
  return (
    <ErrorBoundary>
    <Router>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/document/:id" element={<ProtectedRoute><DocumentView /></ProtectedRoute>} />
        <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
        <Route path="/planner" element={<ProtectedRoute><Planner /></ProtectedRoute>} />
        <Route path="/dryrun" element={<ProtectedRoute><DryRun /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
      </Routes>
    </Router>
    </ErrorBoundary>
  );
}

export default App;