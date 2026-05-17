import React from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard, Users, UserCheck, BookOpen, MessageCircle,
  Video, BarChart2, Calendar, Folder, UserPlus, Settings,
  ChevronLeft, ChevronRight, GraduationCap, Shield, X, ClipboardList
} from "lucide-react";
import { cn } from "@/lib/utils";

type Role = "admin" | "mentor" | "student";

interface SidebarProps {
  role: Role;
  isOpen: boolean;
  onClose: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const navConfig: Record<Role, { label: string; icon: React.ElementType; path: string }[]> = {
  admin: [
    { label: "Dashboard", icon: LayoutDashboard, path: "/admin" },
    { label: "Mentor Allocation", icon: UserCheck, path: "/admin/allocation" },
    { label: "User Management", icon: Users, path: "/admin/users" },
    { label: "Performance", icon: BarChart2, path: "/admin/performance" },
    { label: "Attendance", icon: Calendar, path: "/admin/attendance" },
    { label: "Marks Management", icon: ClipboardList, path: "/admin/marks" },
    { label: "Settings", icon: Settings, path: "/admin/settings" },
  ],
  mentor: [
    { label: "Dashboard", icon: LayoutDashboard, path: "/mentor" },
    { label: "My Students", icon: Users, path: "/mentor/students" },
    { label: "Attendance", icon: Calendar, path: "/mentor/attendance" },
    { label: "Communication", icon: MessageCircle, path: "/mentor/communication" },
    { label: "Resources", icon: Folder, path: "/mentor/resources" },
    { label: "Video Call", icon: Video, path: "/mentor/video-call" },
    { label: "Performance", icon: BarChart2, path: "/mentor/performance" },
  ],
  student: [
    { label: "Dashboard", icon: LayoutDashboard, path: "/student" },
    { label: "Attendance", icon: Calendar, path: "/student/attendance" },
    { label: "Marks & Grades", icon: BookOpen, path: "/student/marks" },
    { label: "Performance", icon: BarChart2, path: "/student/performance" },
    { label: "Communication", icon: MessageCircle, path: "/student/communication" },
    { label: "Friends", icon: UserPlus, path: "/student/friends" },
    { label: "Groups", icon: Users, path: "/student/groups" },
    { label: "Resources", icon: Folder, path: "/student/resources" },
    { label: "Video Call", icon: Video, path: "/student/video-call" },
  ],
};

const roleIcons: Record<Role, React.ElementType> = {
  admin: Shield,
  mentor: GraduationCap,
  student: BookOpen,
};

const roleLabels: Record<Role, string> = {
  admin: "Admin Portal",
  mentor: "Mentor Portal",
  student: "Student Portal",
};

const roleBadgeColors: Record<Role, string> = {
  admin: "bg-red-500/20 text-red-400",
  mentor: "bg-primary/20 text-primary",
  student: "bg-blue-500/20 text-blue-400",
};

export function AppSidebar({ role, isOpen, onClose, collapsed, onToggleCollapse }: SidebarProps) {
  const navItems = navConfig[role];
  const RoleIcon = roleIcons[role];

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div className="fixed inset-0 bg-black/50 z-30 lg:hidden" onClick={onClose} />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed top-0 left-0 h-full z-40 flex flex-col transition-all duration-300 ease-in-out",
          "bg-sidebar border-r border-sidebar-border",
          collapsed ? "w-16" : "w-60",
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Logo / Brand */}
        <div className={cn(
          "flex items-center h-16 border-b border-sidebar-border px-4",
          collapsed ? "justify-center" : "justify-between"
        )}>
          {!collapsed && (
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg stat-card-teal flex items-center justify-center flex-shrink-0">
                <GraduationCap size={16} className="text-white" />
              </div>
              <div>
                <p className="text-sidebar-accent-foreground font-bold text-sm leading-none">MentorHub</p>
                <p className={cn("text-[10px] font-medium mt-0.5 px-1.5 py-0.5 rounded-full", roleBadgeColors[role])}>
                  {roleLabels[role]}
                </p>
              </div>
            </div>
          )}
          {collapsed && (
            <div className="w-8 h-8 rounded-lg stat-card-teal flex items-center justify-center">
              <GraduationCap size={16} className="text-white" />
            </div>
          )}
          {/* Mobile close */}
          <button onClick={onClose} className="lg:hidden text-sidebar-foreground">
            <X size={20} />
          </button>
        </div>

        {/* Nav Items */}
        <nav className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path.split("/").length === 2}
              onClick={() => onClose()}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150 group",
                  collapsed ? "justify-center" : "",
                  isActive
                    ? "sidebar-item-active font-medium"
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )
              }
            >
              <item.icon size={18} className="flex-shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Collapse Toggle (desktop only) */}
        <div className="hidden lg:flex border-t border-sidebar-border p-2 justify-end">
          <button
            onClick={onToggleCollapse}
            className="p-2 rounded-lg text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        {/* Role indicator at bottom */}
        {!collapsed && (
          <div className="p-3 border-t border-sidebar-border">
            <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-sidebar-accent/50">
              <RoleIcon size={14} className="text-sidebar-primary" />
              <span className="text-[11px] text-sidebar-muted capitalize">{role} account</span>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
