import { useState, useEffect } from "react";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatCard } from "@/components/ui/StatCard";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine
} from "recharts";
import { Calendar, AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { studentApi } from "@/lib/api";
import { useNavigate } from "react-router-dom";

interface SubjectAttendance {
  subject: string;
  totalClasses: number;
  attendedClasses: number;
  percentage: number;
  status: "Good" | "Low Attendance";
}

interface AttendanceData {
  overall: number;
  subjects: SubjectAttendance[];
  semester: number;
}

export default function StudentAttendance() {
  const [data, setData] = useState<AttendanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const token = localStorage.getItem("token");
        if (!token) { navigate("/"); return; }
        const res = await studentApi.getAttendanceDashboard();
        setData(res);
      } catch (err: any) {
        const status = err?.status;
        if (status === 401 || status === 403) { navigate("/"); return; }
        if (status === 404) setError("Student profile not found. Contact admin.");
        else setError("Server error. Please try again.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [navigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="animate-spin h-8 w-8 text-primary" />
        <span className="ml-3 text-muted-foreground">Loading attendance…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-2">
          <AlertTriangle className="h-10 w-10 text-destructive mx-auto" />
          <p className="text-destructive font-medium">{error}</p>
        </div>
      </div>
    );
  }

  if (!data || data.subjects.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        <div className="text-center space-y-2">
          <Calendar className="h-10 w-10 mx-auto opacity-40" />
          <p>No attendance records found for this semester.</p>
        </div>
      </div>
    );
  }

  const lowCount = data.subjects.filter(s => s.percentage < 75).length;
  const chartData = data.subjects.map(s => ({
    subject: s.subject.length > 12 ? s.subject.slice(0, 12) + "…" : s.subject,
    fullSubject: s.subject,
    percentage: s.percentage,
    low: s.percentage < 75
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Overall Attendance"
          value={`${data.overall}%`}
          subtitle={`Semester ${data.semester}`}
          icon={Calendar}
          variant={data.overall >= 75 ? "teal" : "amber"}
        />
        <StatCard
          title="Subjects — Good Standing"
          value={`${data.subjects.length - lowCount}/${data.subjects.length}`}
          subtitle="≥ 75%"
          icon={CheckCircle2}
          variant="blue"
        />
        <StatCard
          title="Low Attendance Subjects"
          value={lowCount}
          subtitle="Below 75%"
          icon={AlertTriangle}
          variant={lowCount > 0 ? "amber" : "teal"}
        />
      </div>

      {/* Alert banner */}
      {data.overall < 75 && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 px-4 py-3 text-amber-800 dark:text-amber-300">
          <AlertTriangle className="h-5 w-5 flex-shrink-0" />
          <p className="text-sm font-medium">
            Your overall attendance is <strong>{data.overall}%</strong> — below the required 75%. Attend classes regularly to avoid detainment.
          </p>
        </div>
      )}

      {/* Subject-wise table */}
      <SectionCard
        title="Subject-wise Attendance"
        subtitle={`Semester ${data.semester} — current records`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                {["Subject", "Total Classes", "Attended", "Percentage", "Status"].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-muted-foreground py-2 pb-3 pr-4">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.subjects.map(item => (
                <tr key={item.subject} className="hover:bg-muted/30 transition-colors">
                  <td className="py-3 pr-4 text-xs font-medium">{item.subject}</td>
                  <td className="py-3 pr-4 text-xs text-muted-foreground">{item.totalClasses}</td>
                  <td className="py-3 pr-4 text-xs text-muted-foreground">{item.attendedClasses}</td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 max-w-[80px] bg-muted rounded-full h-1.5">
                        <div
                          className={`h-1.5 rounded-full transition-all ${item.percentage >= 75 ? "bg-emerald-500" : "bg-amber-500"}`}
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold">{item.percentage}%</span>
                    </div>
                  </td>
                  <td className="py-3">
                    {item.percentage >= 75 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" /> Good
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400">
                        <AlertTriangle className="h-3 w-3" /> Low
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Bar chart */}
      <SectionCard title="Attendance Bar Graph" subtitle="Red bars = below 75% threshold">
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData} barSize={32} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis dataKey="subject" tick={{ fontSize: 11 }} stroke="hsl(var(--border))" />
            <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--border))" domain={[0, 100]} tickFormatter={v => `${v}%`} />
            <Tooltip
              contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
              formatter={(v: any, _: any, props: any) => [`${v}%`, props.payload.fullSubject]}
            />
            <ReferenceLine y={75} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: "75% min", position: "right", fontSize: 10, fill: "#f59e0b" }} />
            <Bar dataKey="percentage" radius={[6, 6, 0, 0]} name="Attendance %">
              {chartData.map((entry, i) => (
                <Cell key={i} fill={entry.low ? "#ef4444" : "hsl(var(--primary))"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </SectionCard>
    </div>
  );
}
