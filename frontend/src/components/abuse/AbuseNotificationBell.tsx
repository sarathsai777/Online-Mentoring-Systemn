import { useState, useEffect } from "react";
import { Bell, ShieldAlert, Check } from "lucide-react";
import { useSocket } from "@/hooks/useSocket";
import { fetchApi } from "@/lib/api";

interface AbuseNotification {
  _id: string;
  studentName: string;
  jntuno: string;
  semester: number;
  message: string;
  badWord: string | null;
  read: boolean;
  createdAt: string;
}

interface AbuseAlertPayload {
  messageId?: string;
  studentName: string;
  jntuno: string;
  sem: number;
  message: string;
  badWord: string | null;
  createdAt?: string;
}

export function AbuseNotificationBell({ role }: { role: "admin" | "mentor" | "student" }) {
  const [notifications, setNotifications] = useState<AbuseNotification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const { socket, isConnected } = useSocket();

  const highlightBadWord = (message: string, badWord: string | null) => {
    if (!badWord) return <>{message}</>;
    const escaped = badWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escaped})`, "ig");
    const parts = message.split(regex);
    return (
      <>
        {parts.map((part, idx) => (
          part.toLowerCase() === badWord.toLowerCase() ? (
            <mark key={idx} className="bg-yellow-200 text-foreground px-0.5 rounded">{part}</mark>
          ) : (
            <span key={idx}>{part}</span>
          )
        ))}
      </>
    );
  };

  useEffect(() => {
    if (role === "student") return;

    const fetchNotifications = async () => {
      try {
        const endpoint = role === "admin"
          ? "/api/notifications/admin?page=1&limit=20"
          : "/api/notifications/mentor/me?page=1&limit=20";

        const data = await fetchApi(endpoint);
        if (data?.success) setNotifications(data.notifications || []);
      } catch (err) {
        console.error("Failed to fetch notifications", err);
      }
    };

    fetchNotifications();
  }, [role]);

  useEffect(() => {
    if (!socket || !isConnected || role === "student") return;

    const handleAbuseAlert = (payload: AbuseAlertPayload) => {
      const newNotif = {
        _id: payload.messageId || Date.now().toString(),
        studentName: payload.studentName,
        jntuno: payload.jntuno,
        semester: payload.sem,
        message: payload.message,
        badWord: payload.badWord,
        read: false,
        createdAt: payload.createdAt || new Date().toISOString()
      };
      
      setNotifications(prev => {
        const updated = [newNotif, ...prev];
        return updated.slice(0, 20); // keep last 20
      });
    };

    socket.on("abuse_alert", handleAbuseAlert);
    return () => {
      socket.off("abuse_alert", handleAbuseAlert);
    };
  }, [socket, isConnected, role]);

  const markAsRead = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetchApi(`/api/notifications/${id}/read`, {
        method: "PUT",
      });
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, read: true } : n));
    } catch (err) {
      console.error("Mark read failed", err);
    }
  };

  if (role === "student") {
    return (
      <button className="p-2 rounded-lg hover:bg-muted transition-colors relative">
        <Bell size={18} />
      </button>
    );
  }

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="relative">
      <button
        onClick={() => setShowNotifications(!showNotifications)}
        className="p-2 rounded-lg hover:bg-muted transition-colors relative"
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </button>

      {showNotifications && (
        <div className="absolute right-0 top-12 w-[350px] bg-card border border-border rounded-xl shadow-card-hover z-50 animate-fade-in flex flex-col max-h-[80vh]">
          <div className="p-3 border-b border-border flex justify-between items-center bg-muted/30 rounded-t-xl">
            <h3 className="font-semibold text-sm">Abuse Alerts</h3>
            <span className="text-xs font-medium text-muted-foreground">{unreadCount} unread</span>
          </div>
          <div className="overflow-y-auto flex-1">
            {notifications.length === 0 ? (
              <div className="p-8 text-center flex flex-col items-center gap-2">
                <ShieldAlert size={24} className="text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">No alerts available</p>
              </div>
            ) : (
              notifications.map((n) => (
                <div key={n._id} className={`p-4 border-b border-border last:border-0 transition-colors ${n.read ? 'bg-background hover:bg-muted/30' : 'bg-destructive/5 hover:bg-destructive/10'}`}>
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-destructive">
                      <ShieldAlert size={14} />
                      <span>{n.studentName} ({n.jntuno})</span>
                    </div>
                    {!n.read && (
                      <button onClick={(e) => markAsRead(n._id, e)} className="text-muted-foreground hover:text-primary transition-colors p-1" title="Mark as read">
                        <Check size={14} />
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-foreground mb-2 whitespace-pre-wrap"><span className="italic text-muted-foreground">"</span>{highlightBadWord(n.message, n.badWord)}<span className="italic text-muted-foreground">"</span></p>
                  <div className="flex justify-between items-end">
                    <span className="text-xs font-semibold px-2 py-0.5 bg-destructive/10 text-destructive rounded-full">
                      {n.badWord ? `Contains: ${n.badWord}` : 'AI Flagged'}
                    </span>
                    <span className="text-[10px] text-muted-foreground">{new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' })}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
