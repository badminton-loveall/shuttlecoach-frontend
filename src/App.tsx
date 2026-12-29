import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { ThemeProvider } from './contexts/ThemeContext';
import LoginPage from './pages/LoginPage';
import ProtectedRoute from './components/ProtectedRoute';
import HeadCoachDashboard from './pages/HeadCoachDashboard';
import AssistantCoachDashboard from './pages/AssistantCoachDashboard';
import { StudentsPage, CoachesPage as CoachesPageFromUsers } from './pages/UsersPage';
import FeesPage from './pages/FeesPage';
import CoachDetailPage from './pages/CoachDetailPage';
import IndividualCurriculumPage from './pages/IndividualCurriculumPage';
import TrainingLogPage from './pages/TrainingLogPage';
import StudentDashboard from './pages/StudentDashboard';
import StudentProfilePage from './pages/StudentProfilePage';
import MyProgressPage from './pages/MyProgressPage';
import MyFeesPage from './pages/MyFeesPage';
import BatchListPage from './pages/BatchListPage';
import BatchTimingsPage from './pages/BatchTimingsPage';
import DrillsPage from './pages/DrillsPage';
import CourseManagementPage from './pages/CourseManagementPage';
import MasterDataPage from './pages/MasterDataPage';
import AccessDeniedPage from './pages/AccessDeniedPage';
import HelpPage from './pages/HelpPage';
import ChangePasswordPage from './pages/ChangePasswordPage';
import ProfilePage from './pages/ProfilePage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import JoinBatchPage from './pages/JoinBatchPage';
import DesignSystemTestPage from './pages/DesignSystemTestPage';
import ModernDesignSystemPage from './pages/ModernDesignSystemPage';
import AttendancePage from './pages/AttendancePage';
import LeaveRequestsPage from './pages/LeaveRequestsPage';
import LedgerPage from './pages/LedgerPage';
import TrainingAnalyticsPage from './pages/TrainingAnalyticsPage';
import SessionCalendarPage from './pages/SessionCalendarPage';
import BatchSchedulePage from './pages/BatchSchedulePage';
import HolidayCalendarPage from './pages/HolidayCalendarPage';
import AdminLayout from './layouts/AdminLayout';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import CentersListPage from './pages/admin/CentersListPage';
import CreateCenterPage from './pages/admin/CreateCenterPage';
import CenterDetailPage from './pages/admin/CenterDetailPage';
import SlugChangeRequestsPage from './pages/admin/SlugChangeRequestsPage';
import AdminDrillCatalogPage from './pages/admin/AdminDrillCatalogPage';
import AdminSetReviewPage from './pages/admin/AdminSetReviewPage';
import AdminMarketplacePage from './pages/admin/AdminMarketplacePage';
import AdminSubscriptionCatalogPage from './pages/admin/AdminSubscriptionCatalogPage';
import AdminAccountingPage from './pages/admin/AdminAccountingPage';
import AdminPayoutsPage from './pages/admin/AdminPayoutsPage';
import AdminLeadsPage from './pages/admin/AdminLeadsPage';
import MultiCenterCoachesPage from './pages/admin/MultiCenterCoachesPage';
import MyCentersPage from './pages/MyCentersPage';
import { Layout as MarketingLayout } from './marketing/components/layout/Layout';
import { HomePage } from './marketing/pages/Home';
import { FeaturesPage } from './marketing/pages/Features';
import { RolesPage } from './marketing/pages/Roles';
import { SportsPage } from './marketing/pages/Sports';
import { PricingPage } from './marketing/pages/Pricing';
import { AboutPage } from './marketing/pages/About';
import { ContactPage } from './marketing/pages/Contact';
import { StyleGuidePage } from './marketing/pages/StyleGuide';
import { NotFoundPage } from './marketing/pages/NotFound';
import './App.css';

/**
 * RoleDashboard Component
 * Renders the appropriate dashboard based on user role
 */
const RoleDashboard: React.FC = () => {
  const { role } = useAuth();
  
  if (role === 'HEAD_COACH') {
    return <HeadCoachDashboard />;
  }
  
  if (role === 'ASSISTANT_COACH') {
    return <AssistantCoachDashboard />;
  }
  
  // Fallback (shouldn't happen due to ProtectedRoute)
  return <Navigate to="/access-denied" replace />;
};

/**
 * App Component
 * Root component that sets up routing and authentication context
 * Implements complete routing structure with role-based navigation
 */
function App() {
  return (
    <ThemeProvider>
    <Router>
      <AuthProvider>
        <ToastProvider>
          <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/login/:centerSlug" element={<LoginPage />} />
          
          {/* Design System Test Page (Dev/Testing - No Auth Required) */}
          <Route path="/design-system" element={<DesignSystemTestPage />} />
          <Route path="/modern-design" element={<ModernDesignSystemPage />} />

          {/* Coach Routes (Head Coach & Assistant Coach) */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH']}>
                <RoleDashboard />
              </ProtectedRoute>
            }
          />

          {/* Students page */}
          <Route
            path="/students"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH']}>
                <StudentsPage />
              </ProtectedRoute>
            }
          />

          {/* Coaches page (Head Coach only) */}
          <Route
            path="/coaches"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH']}>
                <CoachesPageFromUsers />
              </ProtectedRoute>
            }
          />

          {/* Redirect /users → /students */}
          <Route path="/users" element={<Navigate to="/students" replace />} />

          <Route
            path="/fees"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH', 'ADMIN']} requireFeeAccess>
                <FeesPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ledger"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH', 'ADMIN']} requireFeeAccess>
                <LedgerPage />
              </ProtectedRoute>
            }
          />

          {/* Curriculum route redirects to dashboard (hidden from nav, code preserved) */}
          <Route path="/curriculum" element={<Navigate to="/dashboard" replace />} />

          <Route
            path="/batch-schedule"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH']}>
                <BatchSchedulePage />
              </ProtectedRoute>
            }
          />

          {/* Batch creation wizard retired — template/curriculum/coach/start-date now
              assigned per student from the student edit page. Batches route stays
              (hidden from nav, code preserved) since batch data/attendance/fees still
              reference it until the follow-up contraction migration. */}
          <Route
            path="/batches"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH']}>
                <BatchListPage />
              </ProtectedRoute>
            }
          />

          {/* Batch timings (Coach - promoted from Settings > Templates to a top-level page) */}
          <Route
            path="/batch-timings"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH']}>
                <BatchTimingsPage />
              </ProtectedRoute>
            }
          />

          {/* Drills (Coach - under Training menu) */}
          <Route
            path="/drills"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH']}>
                <DrillsPage />
              </ProtectedRoute>
            }
          />

          {/* Courses (Coach - under Training menu) */}
          <Route
            path="/courses"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH']}>
                <CourseManagementPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/curriculum/student/:studentId"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH']}>
                <IndividualCurriculumPage />
              </ProtectedRoute>
            }
          />

          {/* Student Profile (accessible by coaches) */}
          <Route
            path="/student/:id"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH']}>
                <StudentProfilePage />
              </ProtectedRoute>
            }
          />

          {/* Training Log (accessible by coaches) */}
          <Route
            path="/training-log/:studentId"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH']}>
                <TrainingLogPage />
              </ProtectedRoute>
            }
          />

          {/* Head coach: summary across all their centers */}
          <Route
            path="/my-centers"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH']}>
                <MyCentersPage />
              </ProtectedRoute>
            }
          />

          {/* Settings (Head Coach only - center admin) */}
          <Route
            path="/master-data"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH']}>
                <MasterDataPage />
              </ProtectedRoute>
            }
          />

          {/* Attendance (Head Coach & Assistant Coach) */}
          <Route
            path="/attendance"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH']}>
                <AttendancePage />
              </ProtectedRoute>
            }
          />

          {/* Leave Requests (Head Coach only - center admin privilege) */}
          <Route
            path="/leave-requests"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH']}>
                <LeaveRequestsPage />
              </ProtectedRoute>
            }
          />

          {/* Training Analytics (Head Coach & Assistant Coach) */}
          <Route
            path="/training-analytics"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH']}>
                <TrainingAnalyticsPage />
              </ProtectedRoute>
            }
          />

          {/* Holiday calendar (days without class) */}
          <Route
            path="/holidays"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH']}>
                <HolidayCalendarPage />
              </ProtectedRoute>
            }
          />

          {/* Session Calendar (All roles) */}
          <Route
            path="/calendar"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH', 'STUDENT']}>
                <SessionCalendarPage />
              </ProtectedRoute>
            }
          />

          {/* Coach Detail Page */}
          <Route
            path="/coach/:coachId"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH', 'STUDENT']}>
                <CoachDetailPage />
              </ProtectedRoute>
            }
          />

          {/* Student Routes */}
          <Route
            path="/student-dashboard"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/my-progress"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <MyProgressPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/my-fees"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <MyFeesPage />
              </ProtectedRoute>
            }
          />

          {/* Admin Routes (ADMIN role only) */}
          <Route path="/admin" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminLayout />
            </ProtectedRoute>
          }>
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="centers" element={<CentersListPage />} />
            <Route path="centers/new" element={<CreateCenterPage />} />
            <Route path="centers/:id" element={<CenterDetailPage />} />
            <Route path="slug-requests" element={<SlugChangeRequestsPage />} />
            <Route path="drill-catalog" element={<AdminDrillCatalogPage />} />
            <Route path="set-reviews" element={<AdminSetReviewPage />} />
            <Route path="marketplace" element={<AdminMarketplacePage />} />
            <Route path="subscription-catalog" element={<AdminSubscriptionCatalogPage />} />
            <Route path="accounting" element={<AdminAccountingPage />} />
            <Route path="payouts" element={<AdminPayoutsPage />} />
            <Route path="leads" element={<AdminLeadsPage />} />
            <Route path="coaches" element={<MultiCenterCoachesPage />} />
          </Route>

          {/* Password Management - Public Routes */}
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          {/* Public batch invite link — student requests to join, head coach approves */}
          <Route path="/join/:token" element={<JoinBatchPage />} />

          {/* Password Management - Protected Route (all roles) */}
          <Route
            path="/profile"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH', 'STUDENT', 'ADMIN']}>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/change-password"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH', 'STUDENT', 'ADMIN']}>
                <ChangePasswordPage />
              </ProtectedRoute>
            }
          />

          {/* Access Denied Page */}
          <Route path="/access-denied" element={<AccessDeniedPage />} />

          {/* Help Page (accessible to all authenticated users) */}
          <Route
            path="/help"
            element={
              <ProtectedRoute allowedRoles={['HEAD_COACH', 'ASSISTANT_COACH', 'STUDENT']}>
                <HelpPage />
              </ProtectedRoute>
            }
          />

          {/* Marketing & Public Website Routes */}
          <Route element={<MarketingLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/roles" element={<RolesPage />} />
            <Route path="/sports" element={<SportsPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/style-guide" element={<StyleGuidePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </Router>
    </ThemeProvider>
  );
}

export default App;
