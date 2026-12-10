import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import LoginPage from './pages/LoginPage';
import AdminLayout from './pages/admin/AdminLayout';
import AdminDashboard from './pages/admin/AdminDashboard';
import { ManageAdminsPage, ManageTeachersPage } from './pages/admin/AdminPages';
import ManageExplorePage from './pages/admin/ManageExplorePage';
import ManageHistoricEventsPage from './pages/admin/ManageHistoricEventsPage';
import ManagePhysicalFeaturesPage from './pages/admin/ManagePhysicalFeaturesPage';
import ManageCulturePage from './pages/admin/ManageCulturePage';
import ManageEventsPage from './pages/admin/ManageEventsPage';
import ManageGastronomyPage from './pages/admin/ManageGastronomyPage';
import TeacherLayout from './pages/teacher/TeacherLayout';
import TeacherDashboard from './pages/teacher/TeacherDashboard';
import TeacherTopicsPage from './pages/teacher/TeacherTopicsPage';
import TeacherLessonsPage from './pages/teacher/TeacherLessonsPage';
import TeacherLessonEditorPage from './pages/teacher/TeacherLessonEditorPage';
import TeacherUnitsPage from './pages/teacher/TeacherUnitsPage';
import TeacherTipsPage from './pages/teacher/TeacherTipsPage';
import TeacherMediaPage from './pages/teacher/TeacherMediaPage';
import AddQuizPage from './pages/teacher/AddQuizPage';
import ManageQuizzesPage from './pages/teacher/ManageQuizzesPage';
import ManageExamsPage from './pages/teacher/ManageExamsPage';
import TeacherMaterialsPage from './pages/teacher/TeacherMaterialsPage';
import AddPastPaperPage from './pages/teacher/AddPastPaperPage';
import AddMemoPage from './pages/teacher/AddMemoPage';
import { getStoredUser, homePathForRole } from './lib/api';
import './App.css';
function RootRedirect() {
  const user = getStoredUser();
  const token = localStorage.getItem('edu_token');

  if (!user || !token) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={homePathForRole(user.role)} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/" element={<RootRedirect />} />

        <Route element={<ProtectedRoute allow={['admin']} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="admins" element={<ManageAdminsPage />} />
            <Route path="teachers" element={<ManageTeachersPage />} />
            <Route path="explore" element={<ManageExplorePage />} />
            <Route path="historic-events" element={<ManageHistoricEventsPage />} />
            <Route path="physical-features" element={<ManagePhysicalFeaturesPage />} />
            <Route path="culture" element={<ManageCulturePage />} />
            <Route path="events" element={<ManageEventsPage />} />
            <Route path="gastronomy" element={<ManageGastronomyPage />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute allow={['teacher']} />}>
          <Route path="/teacher" element={<TeacherLayout />}>
            <Route index element={<TeacherDashboard />} />
            <Route path="lessons" element={<TeacherLessonsPage />} />
            <Route path="lessons/new" element={<TeacherLessonEditorPage />} />
            <Route path="lessons/:lessonId" element={<TeacherLessonEditorPage />} />
            <Route path="topics" element={<TeacherTopicsPage />} />
            <Route path="units" element={<TeacherUnitsPage />} />
            <Route path="tips" element={<TeacherTipsPage />} />
            <Route path="media" element={<TeacherMediaPage />} />
            <Route path="content/new" element={<Navigate to="/teacher/topics" replace />} />
            <Route path="quizzes" element={<ManageQuizzesPage />} />
            <Route path="quizzes/new" element={<AddQuizPage />} />
            <Route path="materials" element={<TeacherMaterialsPage />} />
            <Route path="exams" element={<ManageExamsPage />} />
            <Route path="past-papers/new" element={<AddPastPaperPage />} />
            <Route path="memos/new" element={<AddMemoPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
