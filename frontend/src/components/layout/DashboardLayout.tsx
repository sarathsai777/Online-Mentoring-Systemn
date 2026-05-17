import { useState, useEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { AppSidebar } from "./AppSidebar";
import { AppHeader } from "./AppHeader";
import { cn } from "@/lib/utils";
import { mockUsers } from "@/lib/mockData";
import { AbuseAlertListener } from "@/components/abuse/AbuseAlertListener";

type Role = "admin" | "mentor" | "student";

const pageTitles: Record<string, string> = {
  "/admin": "Admin Dashboard",
  "/admin/allocation": "Mentor Allocation",
  "/admin/users": "User Management",
  "/admin/performance": "System Performance",
  "/admin/attendance": "Attendance",
  "/admin/marks": "Marks Management",
  "/admin/settings": "Settings",
  "/mentor": "Mentor Dashboard",
  "/mentor/students": "My Students",
  "/mentor/attendance": "Attendance Monitoring",
  "/mentor/communication": "Communication",
  "/mentor/resources": "Resource Sharing",
  "/mentor/video-call": "Video Call",
  "/mentor/performance": "Performance Analytics",
  "/student": "Student Dashboard",
  "/student/attendance": "Attendance",
  "/student/marks": "Marks & Grades",
  "/student/performance": "Performance",
  "/student/communication": "Communication",
  "/student/friends": "Friends",
  "/student/groups": "Group Collaboration",
  "/student/resources": "Resources",
  "/student/video-call": "Video Call",
};

interface DashboardLayoutProps {
  role: Role;
}

export function DashboardLayout({ role }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  // Auth guard: require token and role match, else redirect to login
  useEffect(() => {
    const token = localStorage.getItem("token");
    const userStr = localStorage.getItem("user");
    if (!token || !userStr) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      navigate("/", { replace: true });
      return;
    }
    let user: { role?: string };
    try {
      user = JSON.parse(userStr);
    } catch {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      navigate("/", { replace: true });
      return;
    }
    const userRole = (user.role || "").toLowerCase();
    const allowedRole = role.toLowerCase();
    if (userRole !== allowedRole) {
      // Wrong role for this area – send to correct dashboard or login
      if (userRole === "admin") navigate("/admin", { replace: true });
      else if (userRole === "mentor") navigate("/mentor", { replace: true });
      else if (userRole === "student") navigate("/student", { replace: true });
      else {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/", { replace: true });
      }
      return;
    }
    setAuthChecked(true);
  }, [role, navigate]);

  const userStr = localStorage.getItem("user");
  const storedUser = userStr ? (() => { try { return JSON.parse(userStr); } catch { return null; } })() : null;
  const user = storedUser
    ? { name: storedUser.name || "User", avatar: (storedUser.name || "U").slice(0, 2).toUpperCase() }
    : mockUsers[role];
  const title = pageTitles[location.pathname]
    || (location.pathname.match(/^\/admin\/performance\/[^/]+$/) ? "Mentor Performance Detail" : null)
    || "MentorHub";

  // Close sidebar on route change (mobile)
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-muted-foreground">Checking authentication...</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* Real-time abuse alert listener — admin and mentor only */}
      {(role === "admin" || role === "mentor") && <AbuseAlertListener />}
      <AppSidebar
        role={role}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* Main content area */}
      <div
        className={cn(
          "flex-1 flex flex-col min-w-0 transition-all duration-300",
          sidebarCollapsed ? "lg:ml-16" : "lg:ml-60"
        )}
      >
        <AppHeader
          title={title}
          userName={user.name}
          userAvatar={user.avatar}
          role={role}
          onMenuClick={() => setSidebarOpen(true)}
          sidebarCollapsed={sidebarCollapsed}
        />

        <main className="flex-1 p-4 lg:p-6 animate-fade-in overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
