import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

import Login from './pages/Login';
import Register from './pages/Register';
import StudentDashboard from './pages/student/StudentDashboard';
import ExamInstructions from './pages/student/ExamInstructions';
import ExamScreen from './pages/student/ExamScreen';
import ResultScreen from './pages/student/ResultScreen';
import ShareableExamPage from './pages/student/ShareableExamPage';

import AdminDashboard from './pages/admin/AdminDashboard';
import StudentsList from './pages/admin/StudentsList';
import ExamsList from './pages/admin/ExamsList';
import LiveMonitoring from './pages/admin/LiveMonitoring';
import ViolationLogs from './pages/admin/ViolationLogs';
import ProctoringEvents from './pages/admin/ProctoringEvents';
import ResultsList from './pages/admin/ResultsList';

// Protected Route Guard
const ProtectedRoute = ({ children, allowedRole }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'flex', height: '100vh', justifyContent: 'center', alignItems: 'center', color: 'var(--primary)' }}>
        Loading Application Session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRole && user.role !== allowedRole) {
    return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/student/dashboard'} replace />;
  }

  return children;
};

const App = () => {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Public Shareable Exam Route */}
      <Route path="/exam/share/:token" element={<ShareableExamPage />} />

      {/* Student Protected Routes */}
      <Route
        path="/student/dashboard"
        element={
          <ProtectedRoute allowedRole="student">
            <StudentDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/instructions/:examId"
        element={
          <ProtectedRoute allowedRole="student">
            <ExamInstructions />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/exam/:examId"
        element={
          <ProtectedRoute allowedRole="student">
            <ExamScreen />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/result/:attemptId"
        element={
          <ProtectedRoute>
            <ResultScreen />
          </ProtectedRoute>
        }
      />

      {/* Admin Protected Routes */}
      <Route
        path="/admin/dashboard"
        element={
          <ProtectedRoute allowedRole="admin">
            <AdminDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/students"
        element={
          <ProtectedRoute allowedRole="admin">
            <StudentsList />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/exams"
        element={
          <ProtectedRoute allowedRole="admin">
            <ExamsList />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/live-monitoring"
        element={
          <ProtectedRoute allowedRole="admin">
            <LiveMonitoring />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/violation-logs"
        element={
          <ProtectedRoute allowedRole="admin">
            <ViolationLogs />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/proctoring-events"
        element={
          <ProtectedRoute allowedRole="admin">
            <ProctoringEvents />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/results"
        element={
          <ProtectedRoute allowedRole="admin">
            <ResultsList />
          </ProtectedRoute>
        }
      />

      {/* Fallback Redirect */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
};

export default App;
