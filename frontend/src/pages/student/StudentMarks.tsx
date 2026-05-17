import { useState, useEffect } from "react";
import { io } from "socket.io-client";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatCard } from "@/components/ui/StatCard";
import { studentApi } from "@/lib/api";
import { useNavigate } from "react-router-dom";
import {
  PieChart, Pie, Cell, Tooltip, Legend,
  ResponsiveContainer
} from "recharts";
import { BookOpen, TrendingUp, AlertTriangle, Loader2 } from "lucide-react";

const GRADE_COLORS: Record<string, string> = {
  O:   "#22c55e",
  "A+":"#3b82f6",
  A:   "#6366f1",
  "B+":"#f59e0b",
  B:   "#f97316",
  C:   "#ef4444",
  F:   "#7f1d1d",
};

const GRADE_BADGE: Record<string, string> = {
  O:   "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
  "A+":"bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
  A:   "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-400",
  "B+":"bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
  B:   "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-400",
  C:   "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
  F:   "bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-400",
};

interface Subject {
  name: string;
  mid1: number;
  mid2: number;
  internal: number;
  external: number;
  total: number;
  grade: string;
}

interface SemesterData {
  semester: number;
  sgpa: number;
  subjects: Subject[];
}

interface MarksData {
  semesters: SemesterData[];
  gradeDistribution: { grade: string; count: number }[];
  cgpa: number;
  currentSemester: number;
}

export default function StudentMarks() {
  const [data, setData] = useState<MarksData | null>(null);
  const [selectedSem, setSelectedSem] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const loadMarks = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem("token");
      if (!token) { navigate("/"); return; }
      const res = await studentApi.getMarksDashboard();
      setData(res);
      if (res.semesters?.length > 0) {
        setSelectedSem(Math.max(...res.semesters.map((s: SemesterData) => s.semester)));
      }
    } catch (err: any) {
      const status = err?.status;
      if (status === 401 || status === 403) { navigate("/"); return; }
      if (status === 404) setError("Student profile not found. Contact admin.");
      else setError("Server error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMarks();
  }, [navigate]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const socketUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";
    if (token) {
      const socket = io(socketUrl, { auth: { token }, transports: ["websocket", "polling"] });
      socket.on("marksUpdated", () => loadMarks());
      return () => socket.close();
    }
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="animate-spin h-8 w-8 text-primary" />
        <span className="ml-3 text-muted-foreground">Loading marks…</span>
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

  if (!data || data.semesters.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        <div className="text-center space-y-2">
          <BookOpen className="h-10 w-10 mx-auto opacity-40" />
          <p>No marks records found yet.</p>
        </div>
      </div>
    );
  }

  const currentSemData = data.semesters.find(s => s.semester === selectedSem);
  const isCurrentSem = selectedSem === data.currentSemester;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Overall CGPA"
          value={`${data.cgpa.toFixed(2)}/10`}
          subtitle="Cumulative"
          icon={TrendingUp}
          variant="blue"
        />
        <StatCard
          title="Semesters Completed"
          value={data.semesters.length}
          subtitle="Academic record"
          icon={BookOpen}
          variant="teal"
        />
        <StatCard
          title="Current Semester"
          value={`Sem ${data.currentSemester}`}
          subtitle="In progress"
          icon={TrendingUp}
          variant="amber"
        />
      </div>

      {/* Semester selector */}
      <SectionCard title="All Semester SGPA" subtitle="Click to view details">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {data.semesters.map(sem => (
            <button
              key={sem.semester}
              onClick={() => setSelectedSem(sem.semester)}
              className={`p-4 rounded-xl border text-center transition-all ${
                selectedSem === sem.semester
                  ? "border-primary bg-primary/10 shadow-sm"
                  : "border-border hover:bg-muted/50"
              }`}
            >
              <p className="text-[10px] text-muted-foreground mb-1">Sem {sem.semester}</p>
              <p className="text-xl font-bold text-primary">{sem.sgpa > 0 ? sem.sgpa.toFixed(1) : "—"}</p>
              <p className="text-[10px] text-muted-foreground">/ 10</p>
            </button>
          ))}
        </div>
      </SectionCard>

      {/* Marks table + pie chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Table */}
        {currentSemData && (
          <div className="lg:col-span-2">
            <SectionCard
              title={`Semester ${selectedSem} — ${isCurrentSem ? "Current (In Progress)" : "Marks Detail"}`}
              subtitle={currentSemData.sgpa > 0 ? `SGPA: ${currentSemData.sgpa.toFixed(2)}/10` : "Results pending"}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {["Subject", "Mid 1", "Mid 2", "Internal", "External", "Grade"].map(h => (
                        <th key={h} className="text-left text-xs font-semibold text-muted-foreground py-2 pb-3 pr-4">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {currentSemData.subjects.map(m => (
                      <tr key={m.name} className="hover:bg-muted/30 transition-colors">
                        <td className="py-2.5 pr-4 text-xs font-medium">{m.name}</td>
                        <td className="py-2.5 pr-4 text-xs text-muted-foreground">{m.mid1 > 0 ? m.mid1 : "—"}</td>
                        <td className="py-2.5 pr-4 text-xs text-muted-foreground">{m.mid2 > 0 ? m.mid2 : "—"}</td>
                        <td className="py-2.5 pr-4 text-xs text-muted-foreground">{m.internal > 0 ? m.internal : "—"}</td>
                        <td className="py-2.5 pr-4 text-xs text-muted-foreground">{m.external > 0 ? m.external : "—"}</td>
                        <td className="py-2.5">
                          {m.grade && m.grade !== "—" ? (
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${GRADE_BADGE[m.grade] || "bg-muted text-muted-foreground"}`}>
                              {m.grade}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">Pending</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {isCurrentSem && (
                <p className="mt-4 text-xs text-muted-foreground bg-muted/50 rounded-lg p-3">
                  This is your current semester. Final exam marks and totals will appear after the semester ends.
                </p>
              )}
            </SectionCard>
          </div>
        )}

        {/* Grade distribution pie */}
        <SectionCard title="Grade Distribution" subtitle="All semesters">
          {data.gradeDistribution.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={data.gradeDistribution}
                    dataKey="count"
                    nameKey="grade"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                    label={({ grade, percent }) => `${grade} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {data.gradeDistribution.map((entry, i) => (
                      <Cell key={i} fill={GRADE_COLORS[entry.grade] || "#6b7280"} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                    formatter={(v: any, name: any) => [`${v} subject${v > 1 ? "s" : ""}`, `Grade ${name}`]}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap gap-2 mt-2">
                {data.gradeDistribution.map(g => (
                  <span key={g.grade} className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${GRADE_BADGE[g.grade] || "bg-muted text-muted-foreground"}`}>
                    {g.grade}: {g.count}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
              No grade data yet.
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
