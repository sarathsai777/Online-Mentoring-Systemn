import { Users, GraduationCap, UserCheck, AlertTriangle } from "lucide-react";
import { StatCard } from "@/components/ui/StatCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { AttendanceBadge } from "@/components/ui/StatusBadge";
import { Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { adminApi } from "@/lib/api";

export default function AdminDashboard() {
  const [data, setData] = useState<any>(null);
  const [mentors, setMentors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [dashRes, mentorRes] = await Promise.all([
          adminApi.getDashboard(),
          adminApi.getMentors().catch(() => ({ mentors: [] })) // Handle if endpoint differs
        ]);
        setData(dashRes);
        setMentors(mentorRes?.mentors || []);
      } catch (err) {
        console.error("Failed to load admin dashboard", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  if (loading) return <div className="p-8 text-center">Loading admin dashboard...</div>;
  if (!data) return <div className="p-8 text-center text-red-500">Failed to load admin dashboard data.</div>;

  const { overview, performanceMetrics, departmentStats, needAttention, topStudents } = data;

  // Format department stats for chart
  const deptChartData = (departmentStats || []).map((d: any) => ({
    department: d._id || 'Unknown',
    students: d.count
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Students" value={overview?.totalStudents || 0} subtitle="Registered" icon={Users} variant="teal" />
        <StatCard title="Active Mentors" value={overview?.totalMentors || 0} subtitle={`${overview?.totalMentors || 0} total mentors`} icon={GraduationCap} variant="blue" />
        <StatCard title="Total Users" value={overview?.totalUsers || 0} subtitle="System-wide" icon={UserCheck} variant="amber" />
        <StatCard title="High Risk Students" value={performanceMetrics?.highRiskCount || 0} subtitle="Alerts generated" icon={AlertTriangle} variant="red" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <SectionCard title="Department Distribution" subtitle="Students per department" className="lg:col-span-2"
          action={<Link to="/admin/allocation" className="text-xs text-primary hover:underline">Manage →</Link>}>
          <ResponsiveContainer width="100%" height={220}>
            {deptChartData.length > 0 ? (
              <BarChart data={deptChartData} barSize={28}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="department" tick={{ fontSize: 11 }} stroke="hsl(var(--border))" />
                <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--border))" />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                <Bar dataKey="students" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
              </BarChart>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No data available</div>
            )}
          </ResponsiveContainer>
        </SectionCard>

        <SectionCard title="Recent Activity" subtitle="System-wide events">
          <div className="space-y-3">
            {[
              { id: 1, action: "New Users", text: `+${data.recentActivity?.newUsers || 0} in last 7 days` },
              { id: 2, action: "Messages", text: `${data.recentActivity?.messagesSent || 0} sent recently` },
              { id: 3, action: "Resources", text: `${data.recentActivity?.resourcesUploaded || 0} uploaded` }
            ].map(log => (
              <div key={log.id} className="flex items-start gap-3">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2 flex-shrink-0" />
                <div>
                  <p className="text-xs text-foreground font-medium">{log.action}</p>
                  <p className="text-[10px] text-muted-foreground">{log.text}</p>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard title="Students Needing Attention" subtitle="Based on risk factors"
          action={<Link to="/admin/users" className="text-xs text-primary hover:underline">View all →</Link>}>
          <div className="space-y-3">
            {needAttention?.slice(0, 5).map((record: any) => {
              const student = record.studentId || {};
              const userCtx = student.userId || {};
              return (
                <div key={student._id || Math.random()} className="flex items-center justify-between p-2 rounded-lg bg-red-50/50">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600 text-xs font-bold">
                      {userCtx.name ? userCtx.name.split(" ").map((n: string) => n[0]).join("").substring(0, 2) : "S"}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{userCtx.name || 'Student'}</p>
                      <p className="text-xs text-muted-foreground">{student.jntuNo || 'N/A'} · CGPA: {record.gpa}</p>
                    </div>
                  </div>
                  <AttendanceBadge percentage={record.attendancePercentage || 0} size="sm" />
                </div>
              )
            })}
            {(!needAttention || needAttention.length === 0) && (
              <p className="text-sm text-muted-foreground text-center py-4">No students currently flagged for high risk.</p>
            )}
          </div>
        </SectionCard>

        <SectionCard title="Mentor Overview" subtitle="Active mentors"
          action={<Link to="/admin/allocation" className="text-xs text-primary hover:underline">Manage →</Link>}>
          <div className="space-y-3">
            {mentors.slice(0, 5).map(mentor => (
              <div key={mentor._id} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-600 text-xs font-bold">
                    {mentor.userId?.name ? mentor.userId.name.substring(0, 2).toUpperCase() : "M"}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{mentor.userId?.name || 'Mentor'}</p>
                    <p className="text-xs text-muted-foreground">{mentor.department} · {mentor.designation}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{mentor.currentStudents || 0} students</span>
                  <span className={`badge-success`}>active</span>
                </div>
              </div>
            ))}
            {mentors.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">No mentors found.</p>
            )}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
