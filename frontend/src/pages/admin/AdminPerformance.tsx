import { useState, useEffect } from "react";
import { StatCard } from "@/components/ui/StatCard";
import { SectionCard } from "@/components/ui/SectionCard";
import {
  Users,
  GraduationCap,
  UserCheck,
  TrendingUp,
  Calendar,
  Loader2,
  Filter,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
} from "recharts";
import { adminApi } from "@/lib/api";

const DEPARTMENTS = ["CSE", "ECE", "EEE", "MECH", "CIVIL", "IT"];

interface Summary {
  totalMentors: number;
  totalStudents: number;
  totalMentorGroups: number;
  avgAttendance: number;
  avgPerformance: number;
}

interface GroupRow {
  groupName: string;
  mentorName: string;
  mentorId: string;
  studentCount: number;
  avgAttendance: number;
  avgPerformance: number;
  status: string;
  department?: string;
}

interface PerformanceData {
  summary: Summary;
  groups: GroupRow[];
  mentorPerformanceBar: { name: string; performance: number }[];
  attendanceDistribution: { name: string; value: number; fill: string }[];
  monthlyTrend: { month: string; performance: number; attendance: number }[];
}

const statusColors: Record<string, string> = {
  Excellent: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  Good: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
  "Needs Attention": "bg-amber-500/15 text-amber-700 dark:text-amber-400",
};

export default function AdminPerformance() {
  const [data, setData] = useState<PerformanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterMentor, setFilterMentor] = useState("");
  const [filterDept, setFilterDept] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await adminApi.getPerformance({
        mentorId: filterMentor || undefined,
        department: filterDept || undefined,
      });
      setData(res);
    } catch (e: any) {
      setError(e.message || "Failed to load performance data");
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterMentor, filterDept]);

  if (loading && !data) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-muted-foreground">
          <Loader2 className="h-10 w-10 animate-spin" />
          <p className="text-sm">Loading performance data…</p>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-destructive">
        <p className="font-medium">Error loading performance data</p>
        <p className="mt-1 text-sm">{error}</p>
      </div>
    );
  }

  const summary = data?.summary;
  const groups = data?.groups ?? [];
  const mentorOptions = [...new Set(groups.map((g) => g.mentorId))];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <h2 className="text-lg font-semibold">Performance Analytics — Mentor Groups</h2>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-muted-foreground" />
            <select
              value={filterDept}
              onChange={(e) => setFilterDept(e.target.value)}
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="">All Departments</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <select
            value={filterMentor}
            onChange={(e) => setFilterMentor(e.target.value)}
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="">All Mentors</option>
            {groups.map((g) => (
              <option key={g.mentorId} value={g.mentorId}>
                {g.mentorName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* 1. Overall System Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Mentors"
          value={summary?.totalMentors ?? 0}
          subtitle="Active mentors"
          icon={GraduationCap}
          variant="teal"
        />
        <StatCard
          title="Total Students"
          value={summary?.totalStudents ?? 0}
          subtitle="Enrolled students"
          icon={Users}
          variant="blue"
        />
        <StatCard
          title="Mentor Groups"
          value={summary?.totalMentorGroups ?? 0}
          subtitle="Groups with students"
          icon={UserCheck}
          variant="purple"
        />
        <StatCard
          title="Avg Attendance %"
          value={`${summary?.avgAttendance ?? 0}%`}
          subtitle="System average"
          icon={Calendar}
          variant="amber"
        />
        <StatCard
          title="Avg Performance"
          value={summary?.avgPerformance ?? 0}
          subtitle="Score (0–100)"
          icon={TrendingUp}
          variant="neutral"
        />
      </div>

      {/* 2. Mentor Group Performance Table */}
      <SectionCard
        title="Mentor Group Performance"
        subtitle={`${groups.length} groups`}
      >
        {groups.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground text-sm">
            No mentor groups with students found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left text-xs font-medium text-muted-foreground py-3 pr-4">Group</th>
                  <th className="text-left text-xs font-medium text-muted-foreground py-3 pr-4">Mentor</th>
                  <th className="text-left text-xs font-medium text-muted-foreground py-3 pr-4">Students</th>
                  <th className="text-left text-xs font-medium text-muted-foreground py-3 pr-4">Avg Attendance</th>
                  <th className="text-left text-xs font-medium text-muted-foreground py-3 pr-4">Avg Performance</th>
                  <th className="text-left text-xs font-medium text-muted-foreground py-3 pr-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {groups.map((g) => (
                  <tr key={g.mentorId} className="hover:bg-muted/30 transition-colors">
                    <td className="py-3 pr-4 font-medium">{g.groupName}</td>
                    <td className="py-3 pr-4">{g.mentorName}</td>
                    <td className="py-3 pr-4">{g.studentCount}</td>
                    <td className="py-3 pr-4">{g.avgAttendance}%</td>
                    <td className="py-3 pr-4 font-semibold">{g.avgPerformance}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          statusColors[g.status] ?? "bg-muted text-muted-foreground"
                        }`}
                      >
                        {g.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* 3. Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard title="Mentor vs Avg Performance" subtitle="Bar chart">
          <ResponsiveContainer width="100%" height={280}>
            {data?.mentorPerformanceBar?.length ? (
              <BarChart data={data.mentorPerformanceBar} barSize={24} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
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
                <Bar dataKey="performance" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} name="Performance" />
              </BarChart>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No data available
              </div>
            )}
          </ResponsiveContainer>
        </SectionCard>

        <SectionCard title="Attendance Distribution" subtitle="Pie chart">
          <ResponsiveContainer width="100%" height={280}>
            {data?.attendanceDistribution?.some((d) => d.value > 0) ? (
              <PieChart>
                <Pie
                  data={data.attendanceDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {data.attendanceDistribution.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 8,
                  }}
                />
                <Legend />
              </PieChart>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No attendance data
              </div>
            )}
          </ResponsiveContainer>
        </SectionCard>
      </div>

      <SectionCard title="Monthly Performance Trend" subtitle="Line chart">
        <ResponsiveContainer width="100%" height={280}>
          {data?.monthlyTrend?.length ? (
            <LineChart data={data.monthlyTrend} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="hsl(var(--border))" />
              <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--border))" domain={[0, 100]} />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 8,
                }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="performance"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                dot={{ r: 4 }}
                name="Performance"
              />
              <Line
                type="monotone"
                dataKey="attendance"
                stroke="hsl(var(--chart-2))"
                strokeWidth={2}
                dot={{ r: 4 }}
                name="Attendance %"
              />
            </LineChart>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No trend data available
            </div>
          )}
        </ResponsiveContainer>
      </SectionCard>
    </div>
  );
}
