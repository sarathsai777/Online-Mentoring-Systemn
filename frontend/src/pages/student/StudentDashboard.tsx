import { Calendar, BookOpen, Bell, Video, TrendingUp, UserPlus, Check, X } from "lucide-react";
import { StatCard } from "@/components/ui/StatCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { AttendanceBadge } from "@/components/ui/StatusBadge";
import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { io } from "socket.io-client";
import { studentApi } from "@/lib/api";

const SOCKET_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function StudentDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [friendRequests, setFriendRequests] = useState<any[]>([]);
  const [updatingRequest, setUpdatingRequest] = useState<string | null>(null);

  const loadDashboard = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/');
        return;
      }
      const res = await studentApi.getDashboard();
      setData(res);
    } catch (err: any) {
      const status = err?.status ?? err?.response?.status;
      if (status === 404) {
        setError("Student profile not found. Please contact admin.");
      } else if (status === 401 || status === 403) {
        navigate('/');
      } else {
        setError("Failed to load dashboard data.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [navigate]);

  useEffect(() => {
    async function loadFriendRequests() {
      try {
        const res = await studentApi.getFriendRequests();
        setFriendRequests(res.requests || []);
      } catch (err) {
        console.error("Failed to load friend requests", err);
      }
    }
    loadFriendRequests();
    const interval = setInterval(loadFriendRequests, 15000);

    const token = localStorage.getItem("token");
    if (token) {
      const socket = io(SOCKET_URL, { auth: { token }, transports: ["websocket", "polling"] });
      socket.on("friendRequest", () => loadFriendRequests());
      socket.on("marksUpdated", () => loadDashboard());
      return () => {
        clearInterval(interval);
        socket.close();
      };
    }
    return () => clearInterval(interval);
  }, []);

  const handleFriendAction = async (requestId: string, action: "accept" | "reject") => {
    try {
      setUpdatingRequest(requestId);
      if (action === "accept") {
        await studentApi.acceptFriendRequest(requestId);
      } else {
        await studentApi.rejectFriendRequest(requestId);
      }
      setFriendRequests(prev => prev.filter(r => r.id !== requestId));
    } catch (err) {
      console.error(`Failed to ${action} friend request`, err);
    } finally {
      setUpdatingRequest(null);
    }
  };

  if (loading) return <div className="p-8 text-center">Loading dashboard...</div>;
  if (error) return <div className="p-8 text-center text-red-500">{error}</div>;
  if (!data) return <div className="p-8 text-center text-red-500">Failed to load dashboard data.</div>;

  const { student, performance, attendanceStats, marksStats, recentActivity, attendanceTrend } = data;

  // Provide fallbacks since backend structure differs slightly from mock
  const avgAttendance = performance?.attendancePercentage || 0;
  const cxpa = performance?.gpa || 0;
  const mockNotifications = [
    { id: "messages", message: `You have ${recentActivity?.messagesReceived || 0} recent messages`, time: "Recent" }
  ];
  const currentSem = null; // backend doesn't explicitly return mid marks detailed like mock

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="stat-card-blue rounded-xl p-5 flex items-center justify-between">
        <div>
          <h2 className="text-white font-semibold text-lg">Welcome back, {student.name}! 👋</h2>
          <p className="text-white/80 text-sm mt-1">JNTU No: {student.jntuNo || 'N/A'} · {student.branch || 'Unknown'} · Sem {student.semester || 'N/A'} · CGPA: {cxpa}/10</p>
        </div>
        <button onClick={() => navigate("/student/video-call")}
          className="flex items-center gap-2 bg-white/20 hover:bg-white/30 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-all">
          <Video size={16} /> Join Call
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Avg Attendance" value={`${avgAttendance}%`} subtitle="This semester" icon={Calendar} variant="teal" />
        <StatCard title="CGPA" value={`${cxpa}/10`} subtitle="All semesters" icon={BookOpen} variant="blue" />
        <StatCard title="Total Subjects Authored" value={marksStats?.totalSubjects || 0} subtitle="Across exams" icon={TrendingUp} variant="amber" />
        <StatCard title="Notifications" value={friendRequests.length + mockNotifications.length} subtitle="Alerts" icon={Bell} variant="purple" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <SectionCard title="Recent Attendance" subtitle="Last 30 days" className="lg:col-span-2"
          action={<Link to="/student/attendance" className="text-xs text-primary hover:underline">View details →</Link>}>
          <div className="space-y-3">
            {attendanceTrend?.slice(0, 5).map((item: any, i: number) => (
              <div key={i} className="flex items-center gap-3">
                <div className="w-36 text-xs font-medium truncate">{new Date(item.date).toLocaleDateString()}</div>
                <div className="flex-1"><AttendanceBadge percentage={item.status === 'Present' ? 100 : item.status === 'Late' ? 75 : 0} /></div>
                <div className="text-xs text-muted-foreground">{item.status}</div>
              </div>
            ))}
            {(!attendanceTrend || attendanceTrend.length === 0) && (
              <div className="text-sm text-muted-foreground">No recent attendance records.</div>
            )}
          </div>
        </SectionCard>

        <div className="space-y-4">
          <SectionCard title="Notifications" subtitle="Recent alerts">
            <div className="space-y-3">
              {friendRequests.map((req) => (
                <div key={req.id} className="flex items-start justify-between gap-2.5 p-2 rounded-lg bg-muted/60">
                  <div className="flex items-start gap-2.5">
                    <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                      {(req.sender?.name
                        ?.split(" ")
                        .map((n: string) => n[0])
                        .join("")
                        .toUpperCase()) || "FR"}
                    </div>
                    <div>
                      <p className="text-xs font-medium">
                        {req.sender?.name || 'A student'} sent you a connection request
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        {req.sender?.jntuNo || 'JNTU N/A'} · {req.sender?.branch || 'Branch N/A'}{req.sender?.semester ? ` · Sem ${req.sender.semester}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500 text-[10px] text-white hover:bg-emerald-600 disabled:opacity-60"
                      disabled={!!updatingRequest}
                      onClick={() => handleFriendAction(req.id, 'accept')}
                    >
                      <Check className="h-3 w-3" /> Accept
                    </button>
                    <button
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-muted text-[10px] text-muted-foreground hover:bg-muted/80 disabled:opacity-60"
                      disabled={!!updatingRequest}
                      onClick={() => handleFriendAction(req.id, 'reject')}
                    >
                      <X className="h-3 w-3" /> Reject
                    </button>
                  </div>
                </div>
              ))}
              {mockNotifications.map((n, i) => (
                <div key={n.id} className={`flex items-start gap-2.5 p-2 rounded-lg ${i < 2 ? "bg-muted/50" : ""}`}>
                  <div className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${i < 2 ? "bg-primary animate-pulse-dot" : "bg-muted-foreground/40"}`} />
                  <div>
                    <p className="text-xs">{n.message}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{n.time}</p>
                  </div>
                </div>
              ))}
              {friendRequests.length === 0 && mockNotifications.length === 0 && (
                <p className="text-xs text-muted-foreground">No new notifications.</p>
              )}
            </div>
          </SectionCard>

          <SectionCard title="Quick Links">
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "Marks", path: "/student/marks", icon: BookOpen },
                { label: "Attendance", path: "/student/attendance", icon: Calendar },
                { label: "Performance", path: "/student/performance", icon: TrendingUp },
                { label: "Friends", path: "/student/friends", icon: Bell },
              ].map(item => (
                <Link key={item.path} to={item.path}
                  className="flex flex-col items-center gap-1.5 p-3 rounded-lg bg-muted hover:bg-muted/70 transition-colors text-center">
                  <item.icon size={16} className="text-primary" />
                  <span className="text-xs font-medium">{item.label}</span>
                </Link>
              ))}
            </div>
          </SectionCard>
        </div>
      </div>

      {/* Semester SGPA + Current marks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard title="Predictions & Alerts" subtitle="AI Insights">
          <div className="space-y-2">
            {data.predictions && data.predictions.length > 0 ? data.predictions.map((pred: any, i: number) => (
              <div key={i} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/30">
                <span className="text-sm font-medium">Sem {pred.semester} Predicted GPA</span>
                <span className="font-bold text-primary">{pred.predictedGPA}/10</span>
              </div>
            )) : (
              <div className="text-sm text-muted-foreground">No predictions available yet.</div>
            )}
          </div>
        </SectionCard>

        {currentSem && (
          <SectionCard title={`Current Semester ${currentSem.semester} — Mid Marks`}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    {["Subject", "Mid 1", "Mid 2"].map(h => (
                      <th key={h} className="text-left text-xs font-medium text-muted-foreground pb-2 pr-4">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {currentSem.subjects.map(m => (
                    <tr key={m.name} className="hover:bg-muted/30">
                      <td className="py-2.5 pr-4 text-xs font-medium">{m.name}</td>
                      <td className="py-2.5 pr-4 text-xs">{m.mid1}/40</td>
                      <td className="py-2.5 pr-4 text-xs">{m.mid2}/40</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        )}
      </div>
    </div>
  );
}
