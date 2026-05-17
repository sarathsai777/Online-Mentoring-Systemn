import { Bell, Menu, Search, LogOut, User, Settings, ChevronDown } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { AbuseNotificationBell } from "../abuse/AbuseNotificationBell";

interface HeaderProps {
  title: string;
  userName: string;
  userAvatar: string;
  role: "admin" | "mentor" | "student";
  onMenuClick: () => void;
  sidebarCollapsed: boolean;
}

export function AppHeader({ title, userName, userAvatar, role, onMenuClick, sidebarCollapsed }: HeaderProps) {
  const navigate = useNavigate();
  const [showProfile, setShowProfile] = useState(false);

  const roleColors = {
    admin: "bg-red-100 text-red-700",
    mentor: "bg-primary/10 text-primary",
    student: "bg-blue-100 text-blue-700",
  };

  return (
    <header className="h-16 bg-card border-b border-border flex items-center justify-between px-4 lg:px-6 sticky top-0 z-20 shadow-sm">
      {/* Left */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg hover:bg-muted transition-colors"
        >
          <Menu size={20} />
        </button>
        <div>
          <h1 className="font-semibold text-foreground text-base hidden sm:block">{title}</h1>
        </div>
      </div>

      {/* Search (desktop) */}
      <div className="hidden md:flex items-center gap-2 bg-muted rounded-lg px-3 py-2 w-64">
        <Search size={15} className="text-muted-foreground" />
        <input
          type="text"
          placeholder="Search..."
          className="bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none w-full"
        />
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        {/* Notifications */}
        <AbuseNotificationBell role={role} />

        {/* Profile */}
        <div className="relative">
          <button
            onClick={() => { setShowProfile(!showProfile); }}
            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-muted transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-xs font-bold">
              {userAvatar}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-sm font-medium leading-none">{userName.split(" ")[0]}</p>
              <span className={cn("text-[10px] font-medium px-1.5 py-0.5 rounded-full capitalize", roleColors[role])}>
                {role}
              </span>
            </div>
            <ChevronDown size={14} className="text-muted-foreground hidden sm:block" />
          </button>

          {showProfile && (
            <div className="absolute right-0 top-12 w-48 bg-card border border-border rounded-xl shadow-card-hover z-50 animate-fade-in">
              <div className="p-3 border-b border-border">
                <p className="font-medium text-sm">{userName}</p>
                <p className="text-xs text-muted-foreground capitalize">{role}</p>
              </div>
              <div className="p-1">
                <button className="flex items-center gap-2 w-full px-3 py-2 text-sm hover:bg-muted rounded-lg transition-colors">
                  <User size={14} /> Profile
                </button>
                <button className="flex items-center gap-2 w-full px-3 py-2 text-sm hover:bg-muted rounded-lg transition-colors">
                  <Settings size={14} /> Settings
                </button>
                <button
                  onClick={() => navigate("/")}
                  className="flex items-center gap-2 w-full px-3 py-2 text-sm hover:bg-destructive/10 text-destructive rounded-lg transition-colors"
                >
                  <LogOut size={14} /> Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
