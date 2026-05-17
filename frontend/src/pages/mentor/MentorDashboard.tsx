import { Video, AlertTriangle, TrendingDown, Users, Calendar, ArrowRight, Loader2 } from "lucide-react";
import { StatCard } from "@/components/ui/StatCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { AttendanceBadge } from "@/components/ui/StatusBadge";
import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { io } from "socket.io-client";
import { mentorApi } from "@/lib/api";

const SOCKET_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function MentorDashboard() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(null);
  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const [profileRes, dashboardRes] = await Promise.all([
        mentorApi.getMyProfile(),
        mentorApi.getDashboard()
      ]);
      setProfile(profileRes);
      setDashboard(dashboardRes);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      const socket = io(SOCKET_URL, { auth: { token }, transports: ["websocket", "polling"] });
      socket.on("marksUpdated", () => loadDashboard());
      return () => socket.close();
    }
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="flex flex-col items-center gap-2">
        <Loader2 className="animate-spin text-primary" size={32} />
        <p className="text-sm text-muted-foreground">Loading dashboard...</p>
      </div>
    </div>
  );

  if (error || !dashboard || !profile) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="text-center space-y-4">
        <div className="bg-destructive/10 text-destructive p-4 rounded-full w-12 h-12 flex items-center justify-center mx-auto">
          <AlertTriangle size={24} />
        </div>
        <div>
          <h3 className="font-semibold text-lg">Failed to load dashboard</h3>
          <p className="text-sm text-muted-foreground">{error || 'Please check your connection and try again.'}</p>
        </div>
        <button onClick={() => window.location.reload()} 
          className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium">
          Retry Loading
        </button>
      </div>
    </div>
  );

  const assignedStudents = dashboard.students || profile.students || [];
  // Only count students where attendance data actually exists (not null) and is below 75%
  const lowAttendance = assignedStudents.filter((s: any) => {
    const attendance = s.attendancePercentage;
    return attendance !== null && attendance !== undefined && attendance < 75;
  }) || [];
  const performanceWarning = dashboard.needAttention || [];
  const mentorName = dashboard.mentor?.name || profile.userId?.name || 'Mentor';

  // Group by branch+semester
  const grouped: Record<string, typeof assignedStudents> = {};
  assignedStudents.forEach((s: any) => {
    const key = `${s.branch || 'Unknown'} Sem ${s.semester || 'N/A'}`;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(s);
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="stat-card-teal rounded-xl p-5 flex items-center justify-between">
        <div>
          <h2 className="text-white font-semibold text-lg">Good morning, {mentorName.split(' ').pop()}! 👋</h2>
          <p className="text-white/80 text-sm mt-1">You have {lowAttendance.length} students with low attendance this week.</p>
        </div>
        <button onClick={() => navigate("/mentor/video-call")}
          className="flex items-center gap-2 bg-white/20 hover:bg-white/30 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-all">
          <Video size={16} /> Start Video Call
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Assigned Students" value={assignedStudents.length} icon={Users} variant="teal" />
        <StatCard title="Attendance Alerts" value={lowAttendance.length} subtitle="Below 75%" icon={AlertTriangle} variant="amber" />
        <StatCard title="Performance Warnings" value={performanceWarning.length} subtitle="CGPA below 6.0" icon={TrendingDown} variant="red" />
        <StatCard title="Sessions This Month" value="12" subtitle="4 upcoming" icon={Calendar} variant="blue" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <SectionCard title="My Students" subtitle={`${assignedStudents.length} assigned · grouped by branch & semester`} className="lg:col-span-2"
          action={<Link to="/mentor/students" className="text-xs text-primary hover:underline">View all →</Link>}>
          <div className="space-y-4">
            {Object.entries(grouped).map(([groupLabel, students]) => (
              <div key={groupLabel}>
                <p className="text-xs font-semibold text-muted-foreground mb-2">{groupLabel}</p>
                <div className="space-y-1">
                  {students.map((student: any) => (
                    <div key={student._id || student.id}
                      className="flex items-center justify-between p-2.5 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                      onClick={() => navigate("/mentor/students")}>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold">
                          {student.userId?.name ? student.userId.name.split(" ").map((n: string) => n[0]).join("") : "S"}
                        </div>
                        <div>
                          <p className="text-sm font-medium">{student.userId?.name || 'Student'}</p>
                          <p className="text-xs text-muted-foreground">{student.jntuNo || 'N/A'}</p>
                        </div>
                      </div>
                      {student.attendancePercentage !== null && student.attendancePercentage !== undefined
                        ? <AttendanceBadge percentage={student.attendancePercentage} size="sm" />
                        : <span className="text-xs text-muted-foreground">N/A</span>
                      }
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <div className="space-y-4">
          <SectionCard title="Attendance Alerts" subtitle="Students needing attention">
            {lowAttendance.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">All students have good attendance!</p>
            ) : (
              <div className="space-y-3">
                {lowAttendance.map((s: any) => (
                  <div key={s.studentId || s._id} className="flex items-center gap-3 p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                    <AlertTriangle size={14} className="text-amber-600 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-medium text-amber-900">{s.name || s.userId?.name || 'Student'}</p>
                      <p className="text-[11px] text-amber-700">{s.attendancePercentage || s.attendance || 100}% · {s.jntuNo}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Performance Warnings" subtitle="Students needing academic support">
            {performanceWarning.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">All students are performing well!</p>
            ) : (
              <div className="space-y-3">
                {performanceWarning.slice(0, 3).map((s: any) => (
                  <div key={s.studentId || s._id} className="flex items-center gap-3 p-2.5 rounded-lg bg-red-50 border border-red-200">
                    <TrendingDown size={14} className="text-red-600 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-medium text-red-900">{s.name || s.userId?.name || 'Student'}</p>
                      <p className="text-[11px] text-red-700">CGPA {s.gpa || 'N/A'} · {s.jntuNo}</p>
                    </div>
                  </div>
                ))}
                {performanceWarning.length > 3 && (
                  <p className="text-xs text-muted-foreground text-center pt-2">
                    +{performanceWarning.length - 3} more students
                  </p>
                )}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Upcoming Meetings">
            <div className="space-y-2.5">
              {[
                { name: "Student 1", time: "Today, 3:00 PM", type: "Video Call" },
                { name: "Student 2", time: "Tomorrow, 11:00 AM", type: "Chat Review" },
                { name: "Student 3", time: "Feb 22, 2:00 PM", type: "Counseling" },
              ].map((m, i) => (
                <div key={i} className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium">{m.name}</p>
                    <p className="text-[11px] text-muted-foreground">{m.time}</p>
                  </div>
                  <span className="badge-info">{m.type}</span>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
