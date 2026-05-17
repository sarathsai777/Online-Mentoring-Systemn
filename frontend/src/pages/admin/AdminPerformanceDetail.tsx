import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { SectionCard } from "@/components/ui/SectionCard";
import { AttendanceBadge } from "@/components/ui/StatusBadge";
import { adminApi } from "@/lib/api";

interface StudentRow {
  _id: string;
  name: string;
  jntuNo: string;
  cgpa: number;
  attendance: number;
  status: "excellent" | "good" | "warning";
}

interface MentorDetail {
  mentorName: string;
  department: string;
  semester: number;
  avgCGPA: number;
  students: StudentRow[];
}

const statusColors: Record<string, string> = {
  excellent: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  good: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
  warning: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
};

export default function AdminPerformanceDetail() {
  const { mentorId } = useParams<{ mentorId: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<MentorDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!mentorId) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    adminApi
      .getPerformanceMentorDetail(mentorId)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e.message || "Failed to load mentor performance");
          setData(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [mentorId]);

  if (loading && !data) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-muted-foreground">
          <Loader2 className="h-10 w-10 animate-spin" />
          <p className="text-sm">Loading mentor performance…</p>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => navigate("/admin/performance")}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={16} /> Back to Mentor Groups
        </button>
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-destructive">
          <p className="font-medium">Error loading mentor performance</p>
          <p className="mt-1 text-sm">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { mentorName, department, semester, avgCGPA, students } = data;

  const attendanceChartData = students.map((s) => ({
    name: s.name.split(" ")[0] || s.name,
    attendance: s.attendance,
    cgpa: s.cgpa,
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("/admin/performance")}
          className="p-2 hover:bg-muted rounded-lg transition-colors"
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <h2 className="font-semibold text-lg">{mentorName}</h2>
          <p className="text-sm text-muted-foreground">
            {department} · Semester {semester} · Avg CGPA: {avgCGPA}/10
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard title="Attendance Overview" subtitle="Student-wise average attendance">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={attendanceChartData} barSize={20}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--border))" />
              <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--border))" domain={[0, 100]} />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 8,
                }}
              />
              <Bar
                dataKey="attendance"
                fill="hsl(var(--primary))"
                radius={[6, 6, 0, 0]}
                name="Attendance %"
              />
            </BarChart>
          </ResponsiveContainer>
        </SectionCard>

        <SectionCard title="CGPA Comparison" subtitle="Student CGPA out of 10">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={attendanceChartData} barSize={20}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--border))" />
              <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--border))" domain={[0, 10]} />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 8,
                }}
              />
              <Bar dataKey="cgpa" fill="hsl(var(--chart-2))" radius={[6, 6, 0, 0]} name="CGPA" />
            </BarChart>
          </ResponsiveContainer>
        </SectionCard>
      </div>

      <SectionCard title="Student Details" subtitle={`${students.length} students`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">
                  Student
                </th>
                <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">
                  JNTU No
                </th>
                <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">
                  CGPA
                </th>
                <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">
                  Attendance
                </th>
                <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {students.map((s) => (
                <tr key={s._id} className="hover:bg-muted/30">
                  <td className="py-3 pr-4 font-medium">{s.name}</td>
                  <td className="py-3 pr-4 font-mono text-xs">{s.jntuNo}</td>
                  <td className="py-3 pr-4 font-semibold">{s.cgpa}/10</td>
                  <td className="py-3 pr-4">
                    <AttendanceBadge percentage={s.attendance} size="sm" />
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                        statusColors[s.status] ?? "bg-muted text-muted-foreground"
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
