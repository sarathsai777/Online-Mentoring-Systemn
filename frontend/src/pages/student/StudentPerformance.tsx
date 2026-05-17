import { useState, useEffect } from "react";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatCard } from "@/components/ui/StatCard";
import { studentApi } from "@/lib/api";
import { useNavigate } from "react-router-dom";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Legend
} from "recharts";
import { TrendingUp, Star, AlertTriangle, BookOpen, Loader2 } from "lucide-react";

const RISK_COLORS: Record<string, string> = {
  LOW: "text-emerald-600 bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-400",
  MEDIUM: "text-amber-600 bg-amber-100 dark:bg-amber-950 dark:text-amber-400",
  HIGH: "text-red-600 bg-red-100 dark:bg-red-950 dark:text-red-400",
};

interface SgpaTrendEntry {
  semester: number;
  sgpa: number;
  attendancePercentage: number;
  riskLevel: string;
}

interface PerformanceData {
  overallPercentage: number;
  predictedFinalMarks: number;
  remark: string;
  sgpaTrend: SgpaTrendEntry[];
  currentSemester: number;
  cgpa: number;
  riskLevel: string;
}

export default function StudentPerformance() {
  const [data, setData] = useState<PerformanceData | null>(null);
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
        const res = await studentApi.getPerformanceDashboard();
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
        <span className="ml-3 text-muted-foreground">Loading performance…</span>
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

  if (!data) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        <div className="text-center space-y-2">
          <TrendingUp className="h-10 w-10 mx-auto opacity-40" />
          <p>No performance data available yet.</p>
        </div>
      </div>
    );
  }

  const chartData = data.sgpaTrend.map(t => ({
    sem: `Sem ${t.semester}`,
    sgpa: t.sgpa,
    attendance: t.attendancePercentage,
  }));

  const remarkIcon =
    data.remark === "Excellent" ? <Star className="h-5 w-5" /> :
    data.remark === "Good" ? <TrendingUp className="h-5 w-5" /> :
    <AlertTriangle className="h-5 w-5" />;

  const remarkColor =
    data.remark === "Excellent" ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300" :
    data.remark === "Good" ? "border-blue-300 bg-blue-50 text-blue-800 dark:bg-blue-950/30 dark:text-blue-300" :
    "border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300";

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Alert if predicted marks low */}
      {data.predictedFinalMarks < 60 && (
        <div className="flex items-center gap-3 rounded-xl border border-red-300 bg-red-50 dark:bg-red-950/30 dark:border-red-800 px-4 py-3 text-red-800 dark:text-red-300">
          <AlertTriangle className="h-5 w-5 flex-shrink-0" />
          <p className="text-sm font-medium">
            Your predicted final marks are below 60%. You need improvement in academics. Focus on upcoming exams.
          </p>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Overall Percentage"
          value={`${data.overallPercentage}%`}
          subtitle="Based on performance records"
          icon={TrendingUp}
          variant="blue"
        />
        <StatCard
          title="Predicted Final Marks"
          value={`${data.predictedFinalMarks}/100`}
          subtitle="Estimated from mid-term average"
          icon={BookOpen}
          variant={data.predictedFinalMarks >= 60 ? "teal" : "amber"}
        />
        <StatCard
          title="CGPA"
          value={`${(data.cgpa || 0).toFixed(2)}/10`}
          subtitle="Cumulative GPA"
          icon={Star}
          variant="purple"
        />
        <div className="rounded-xl border border-border shadow-sm bg-card p-4 flex flex-col gap-2">
          <p className="text-xs font-medium text-muted-foreground">Risk Level</p>
          <span className={`inline-block px-3 py-1 rounded-full text-sm font-bold w-fit ${RISK_COLORS[data.riskLevel] || RISK_COLORS.LOW}`}>
            {data.riskLevel}
          </span>
          <p className="text-xs text-muted-foreground">Academic risk assessment</p>
        </div>
      </div>

      {/* Remark card */}
      <div className={`flex items-center gap-3 rounded-xl border px-5 py-4 font-medium ${remarkColor}`}>
        {remarkIcon}
        <span>Academic Remark: <strong>{data.remark}</strong></span>
      </div>

      {/* SGPA trend + attendance trend */}
      {chartData.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SectionCard title="SGPA Growth" subtitle="Semester-wise trend">
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="sem" tick={{ fontSize: 11 }} stroke="hsl(var(--border))" />
                <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--border))" domain={[0, 10]} tickFormatter={v => `${v}`} />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                  formatter={(v: any) => [`${v}`, "SGPA"]}
                />
                <ReferenceLine y={7} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: "Target 7.0", position: "right", fontSize: 10, fill: "#f59e0b" }} />
                <Line type="monotone" dataKey="sgpa" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 5, fill: "hsl(var(--primary))" }} name="SGPA" activeDot={{ r: 7 }} />
              </LineChart>
            </ResponsiveContainer>
          </SectionCard>

          <SectionCard title="Attendance Trend" subtitle="Semester-wise attendance %">
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="sem" tick={{ fontSize: 11 }} stroke="hsl(var(--border))" />
                <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--border))" domain={[0, 100]} tickFormatter={v => `${v}%`} />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                  formatter={(v: any) => [`${v}%`, "Attendance"]}
                />
                <ReferenceLine y={75} stroke="#ef4444" strokeDasharray="4 4" label={{ value: "75% min", position: "right", fontSize: 10, fill: "#ef4444" }} />
                <Line type="monotone" dataKey="attendance" stroke="#22c55e" strokeWidth={2.5} dot={{ r: 5, fill: "#22c55e" }} name="Attendance %" activeDot={{ r: 7 }} />
              </LineChart>
            </ResponsiveContainer>
          </SectionCard>
        </div>
      ) : (
        <SectionCard title="Performance Trend" subtitle="No semester data yet">
          <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
            Performance trend data will appear once semester records are available.
          </div>
        </SectionCard>
      )}

      {/* Semester-wise summary table */}
      {chartData.length > 0 && (
        <SectionCard title="Semester Summary" subtitle="All recorded semesters">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {data.sgpaTrend.map(t => (
              <div key={t.semester} className={`p-4 rounded-xl border text-center ${t.semester === data.currentSemester ? "border-primary bg-primary/5" : "border-border"}`}>
                <p className="text-xs text-muted-foreground mb-1">Semester {t.semester}</p>
                <p className="text-2xl font-bold text-primary">{t.sgpa > 0 ? t.sgpa.toFixed(1) : "—"}</p>
                <p className="text-[10px] text-muted-foreground">{t.attendancePercentage}% attendance</p>
                <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${RISK_COLORS[t.riskLevel] || RISK_COLORS.LOW}`}>
                  {t.riskLevel}
                </span>
              </div>
            ))}
          </div>
        </SectionCard>
      )}
    </div>
  );
}
