import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Outlet } from "react-router-dom";
import Login from "./pages/Login";
import { DashboardLayout } from "./components/layout/DashboardLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import MentorAllocation from "./pages/admin/MentorAllocation";
import UserManagement from "./pages/admin/UserManagement";
import AdminPerformanceOverview from "./pages/admin/AdminPerformanceOverview";
import AdminPerformanceDetail from "./pages/admin/AdminPerformanceDetail";
import AdminAttendance from "./pages/admin/AdminAttendance";
import AttendanceManagement from "./pages/admin/AttendanceManagement";
import AdminMarksManagement from "./pages/admin/AdminMarksManagement";
import MentorDashboard from "./pages/mentor/MentorDashboard";
import MentorStudents from "./pages/mentor/MentorStudents";
import MentorStudentDashboard from "./pages/mentor/StudentDashboard";
import AttendanceMonitoring from "./pages/mentor/AttendanceMonitoring";
import MentorCommunication from "./pages/mentor/MentorCommunication";
import ResourceSharing from "./pages/mentor/ResourceSharing";
import MentorPerformance from "./pages/mentor/MentorPerformance";
import VideoCallPage from "./pages/VideoCallPage";
import StudentDashboard from "./pages/student/StudentDashboard";
import StudentAttendance from "./pages/student/StudentAttendance";
import StudentMarks from "./pages/student/StudentMarks";
import StudentPerformance from "./pages/student/StudentPerformance";
import StudentFriends from "./pages/student/StudentFriends";
import StudentFriendChat from "./pages/student/StudentFriendChat";
import StudentGroups from "./pages/student/StudentGroups";
import StudentCommunication from "./pages/student/StudentCommunication";
import StudentResources from "./pages/student/StudentResources";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Login />} />

          {/* Admin */}
          <Route path="/admin" element={<DashboardLayout role="admin" />}>
            <Route index element={<AdminDashboard />} />
            <Route path="allocation" element={<MentorAllocation />} />
            <Route path="users" element={<UserManagement />} />
            <Route path="performance" element={<Outlet />}>
              <Route index element={<AdminPerformanceOverview />} />
              <Route path=":mentorId" element={<AdminPerformanceDetail />} />
            </Route>
            <Route path="attendance" element={<AdminAttendance />} />
            <Route path="attendance-management" element={<AttendanceManagement />} />
            <Route path="marks" element={<AdminMarksManagement />} />
            <Route path="settings" element={<div className="p-8 text-center text-muted-foreground">Settings coming soon</div>} />
          </Route>

          {/* Mentor */}
          <Route path="/mentor" element={<DashboardLayout role="mentor" />}>
            <Route index element={<MentorDashboard />} />
            <Route path="students" element={<MentorStudents />} />
            <Route path="students/:studentId" element={<MentorStudentDashboard />} />
            <Route path="attendance" element={<AttendanceMonitoring />} />
            <Route path="communication" element={<MentorCommunication />} />
            <Route path="resources" element={<ResourceSharing />} />
            <Route path="video-call" element={<VideoCallPage />} />
            <Route path="video-call/:roomId" element={<VideoCallPage />} />
            <Route path="performance" element={<MentorPerformance />} />
          </Route>

          {/* Student */}
          <Route path="/student" element={<DashboardLayout role="student" />}>
            <Route index element={<StudentDashboard />} />
            <Route path="attendance" element={<StudentAttendance />} />
            <Route path="marks" element={<StudentMarks />} />
            <Route path="performance" element={<StudentPerformance />} />
            <Route path="communication" element={<StudentCommunication />} />
            <Route path="friends" element={<StudentFriends />} />
            <Route path="chat/:friendId" element={<StudentFriendChat />} />
            <Route path="groups" element={<StudentGroups />} />
            <Route path="resources" element={<StudentResources />} />
            <Route path="video-call" element={<VideoCallPage />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
