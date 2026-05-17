import { mockAttendanceData, mockMarksData, mockProgressData, mockGradeDistribution } from "@/lib/mockData";
import { SectionCard } from "@/components/ui/SectionCard";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";

export default function PerformanceDashboard() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Progress over time */}
        <SectionCard title="Progress Over Time" subtitle="Score & attendance trend">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={mockProgressData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="hsl(var(--border))" />
              <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--border))" domain={[50, 100]} />
              <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="score" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 3 }} name="Avg Score" />
              <Line type="monotone" dataKey="attendance" stroke="hsl(var(--chart-2))" strokeWidth={2.5} dot={{ r: 3 }} name="Attendance %" />
            </LineChart>
          </ResponsiveContainer>
        </SectionCard>

        {/* Subject-wise marks */}
        <SectionCard title="Subject-wise Marks" subtitle="Performance breakdown">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={mockMarksData} barSize={14}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="subject" tick={{ fontSize: 10 }} tickFormatter={(v) => v.split(" ")[0]} stroke="hsl(var(--border))" />
              <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--border))" domain={[0, 100]} />
              <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="mid" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name="Mid Term" />
              <Bar dataKey="final" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} name="Final" />
              <Bar dataKey="assignment" fill="hsl(var(--chart-3))" radius={[4, 4, 0, 0]} name="Assignment" />
            </BarChart>
          </ResponsiveContainer>
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Grade distribution pie */}
        <SectionCard title="Grade Distribution" subtitle="Class grade breakdown">
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={mockGradeDistribution}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={85}
                paddingAngle={3}
                dataKey="value"
              >
                {mockGradeDistribution.map((entry, index) => (
                  <Cell key={index} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} formatter={(val) => val.split(" ")[0]} />
            </PieChart>
          </ResponsiveContainer>
        </SectionCard>

        {/* Subject attendance */}
        <SectionCard title="Attendance by Subject" subtitle="Current semester" className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={mockAttendanceData} layout="vertical" barSize={14}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11 }} stroke="hsl(var(--border))" domain={[0, 100]} />
              <YAxis type="category" dataKey="subject" tick={{ fontSize: 10 }} stroke="hsl(var(--border))" width={130} tickFormatter={(v) => v.split(" ").slice(0, 2).join(" ")} />
              <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} formatter={(v) => [`${v}%`, "Attendance"]} />
              <Bar dataKey="percentage" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} name="Attendance %" />
            </BarChart>
          </ResponsiveContainer>
        </SectionCard>
      </div>
    </div>
  );
}
