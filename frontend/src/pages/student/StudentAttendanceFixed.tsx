import { useState, useEffect } from "react";
import { SectionCard } from "@/components/ui/SectionCard";
import { AttendanceBadge } from "@/components/ui/StatusBadge";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { studentApi } from "@/lib/api";
import { useNavigate } from "react-router-dom";

export default function StudentAttendance() {
  const [attendance, setAttendance] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    async function loadAttendance() {
      try {
        setLoading(true);
        const userStr = localStorage.getItem('user');
        if (!userStr) {
          navigate('/');
          return;
        }
        const user = JSON.parse(userStr);
        
        const attendanceData = await studentApi.getAttendance(user.id);
        setAttendance(attendanceData.attendance || []);
      } catch (err) {
        console.error('Failed to load attendance:', err);
        setError('Failed to load attendance data');
        // Fallback to mock data if API fails
        setAttendance([
          { subject: 'Mathematics', total: 40, attended: 38, percentage: 95 },
          { subject: 'Physics', total: 40, attended: 35, percentage: 87.5 },
          { subject: 'Chemistry', total: 40, attended: 32, percentage: 80 },
          { subject: 'English', total: 40, attended: 36, percentage: 90 },
          { subject: 'Computer Science', total: 40, attended: 34, percentage: 85 },
        ]);
      } finally {
        setLoading(false);
      }
    }
    loadAttendance();
  }, [navigate]);

  if (loading) return <div className="p-8 text-center">Loading attendance...</div>;
  if (error) return <div className="p-8 text-center text-red-500">{error}</div>;

  return (
    <div className="space-y-6 animate-fade-in">
      <SectionCard title="Subject-wise Attendance" subtitle="Current semester — View only">
        <div className="space-y-3">
          {attendance.map(item => (
            <div key={item.subject} className="flex items-center gap-4">
              <div className="w-40 text-sm font-medium truncate">{item.subject}</div>
              <div className="flex-1"><AttendanceBadge percentage={item.percentage} /></div>
              <div className="text-xs text-muted-foreground">{item.attended}/{item.total} classes</div>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Attendance Bar Graph" subtitle="Subject-wise visualization">
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={attendance} barSize={28}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis dataKey="subject" tick={{ fontSize: 10 }} stroke="hsl(var(--border))" tickFormatter={v => v.length > 10 ? v.slice(0, 10) + "…" : v} />
            <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--border))" domain={[0, 100]} />
            <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} formatter={v => [`${v}%`, "Attendance"]} />
            <Bar dataKey="percentage" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} name="Attendance %" />
          </BarChart>
        </ResponsiveContainer>
      </SectionCard>
    </div>
  );
}
