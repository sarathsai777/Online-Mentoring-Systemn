import { useState, useEffect } from "react";
import { SectionCard } from "@/components/ui/SectionCard";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { mentorApi, adminApi } from "@/lib/api";
import { semesterSubjects } from "@/lib/mockData";
import { Loader2 } from "lucide-react";

export default function MentorPerformance() {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBranch, setSelectedBranch] = useState("");
  const [selectedSemester, setSelectedSemester] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<"attendance" | "academic" | "prediction">("attendance");
  const [mlPredictions, setMlPredictions] = useState<any[]>([]);
  const [subjectAttendance, setSubjectAttendance] = useState<Record<string, any[]>>({});

  useEffect(() => {
    async function loadInitialData() {
      try {
        setLoading(true);
        const res = await mentorApi.getStudents();
        const studentList = res.students || [];
        setStudents(studentList);

        if (studentList.length > 0) {
          setSelectedBranch(studentList[0].branch);
          setSelectedSemester(studentList[0].semester);
        }

        // Fetch subject-wise attendance for all students
        const attendancePromises = studentList.map((s: any) => 
          adminApi.getSubjectAttendance(s._id, s.semester)
        );
        const attendanceResults = await Promise.all(attendancePromises);
        
        const attendanceMap: Record<string, any[]> = {};
        studentList.forEach((s: any, index: number) => {
          attendanceMap[s._id] = attendanceResults[index] || [];
        });
        setSubjectAttendance(attendanceMap);
      } catch (err) {
        console.error("Error loading performance data:", err);
      } finally {
        setLoading(false);
      }
    }
    loadInitialData();
  }, []);

  useEffect(() => {
    async function loadPredictions() {
      if (activeTab !== "prediction" || students.length === 0 || !selectedSemester) return;
      try {
        const res = await mentorApi.getPerformancePredictions({
          semester: selectedSemester,
          branch: selectedBranch || undefined,
        });
        console.log("[MentorPerformance] prediction array:", res?.predictions || []);
        setMlPredictions(res?.predictions || []);
      } catch (err) {
        console.error("Error fetching ML predictions", err);
        setMlPredictions([]);
      }
    }
    loadPredictions();
  }, [selectedSemester, activeTab, students, selectedBranch]);

  const availableBranches = [...new Set(students.map(s => s.branch))];
  const availableSemesters = [...new Set(students.filter(s => s.branch === selectedBranch).map(s => s.semester))].sort();

  const filtered = students.filter(s => s.branch === selectedBranch && s.semester === selectedSemester);
  const subjects = semesterSubjects[selectedBranch as keyof typeof semesterSubjects]?.[selectedSemester] || [];

  // Attendance chart data
  const attendanceChartData = subjects.map(subj => {
    const entry: Record<string, string | number> = { subject: subj.length > 12 ? subj.slice(0, 12) + "…" : subj };
    filtered.forEach(s => {
      const studentAtt = subjectAttendance[s._id] || [];
      const found = studentAtt.find(a => a.subject === subj);
      const pct = found ? Math.round((found.attendedClasses / found.totalClasses) * 100) : 0;
      entry[s.userId?.name?.split(" ")[0] || "S"] = isNaN(pct) ? 0 : pct;
    });
    return entry;
  });

  // Academic comparison data (Using actual student data)
  const academicData = filtered.map(s => {
    return { 
      name: s.userId?.name?.split(" ")[0] || "S", 
      prevCGPA: s.cgpa || 0, // Fallback if prev SGPA not available
      mid1Avg: 0, // These would need Marks API integration
      mid2Avg: 0 
    };
  });

  const studentColors = ["hsl(var(--primary))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(210 90% 55%)", "hsl(280 65% 58%)"];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Filters */}
      <div className="flex flex-wrap gap-4 items-end">
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">Branch</label>
          <select value={selectedBranch} onChange={e => { setSelectedBranch(e.target.value); }}
            className="px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30">
            {availableBranches.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">Semester</label>
          <select value={selectedSemester} onChange={e => setSelectedSemester(Number(e.target.value))}
            className="px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30">
            {availableSemesters.map(s => <option key={s} value={s}>Semester {s}</option>)}
          </select>
        </div>
        <div className="flex gap-1 bg-muted rounded-lg p-1">
          {(["attendance", "academic", "prediction"] as const).map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-all ${activeTab === tab ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}>{tab}</button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">No students found for {selectedBranch} Semester {selectedSemester}</div>
      ) : (
        <>
          {activeTab === "attendance" && (
            <SectionCard title="Subject-wise Attendance" subtitle={`${filtered.length} students · ${selectedBranch} Sem ${selectedSemester}`}>
              <ResponsiveContainer width="100%" height={350}>
                <BarChart data={attendanceChartData} barSize={12}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="subject" tick={{ fontSize: 10 }} stroke="hsl(var(--border))" />
                  <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--border))" domain={[0, 100]} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {filtered.map((s, i) => (
                    <Bar key={s._id} dataKey={s.userId?.name?.split(" ")[0] || "S"} fill={studentColors[i % studentColors.length]} radius={[4, 4, 0, 0]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </SectionCard>
          )}

          {activeTab === "academic" && (
            <SectionCard title="Academic Comparison" subtitle="Current CGPA Overview">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={academicData} barSize={18}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--border))" />
                  <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--border))" />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="prevCGPA" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name="Current CGPA" />
                </BarChart>
              </ResponsiveContainer>
            </SectionCard>
          )}

          {activeTab === "prediction" && (
            <SectionCard title="Predicted Final SGPA (ML)" subtitle="Based on current mid marks + previous semester data">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {["Student", "JNTU No", "Current Total (/30)", "Predicted SGPA", "Risk Level", "Confidence"].map(h => (
                        <th key={h} className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {mlPredictions.length > 0 ? (
                      mlPredictions.map((p, i) => (
                        <tr key={p._id || i} className="hover:bg-muted/30">
                          <td className="py-2.5 pr-4 text-xs font-medium">{p.studentName || 'Student'}</td>
                          <td className="py-2.5 pr-4 text-xs">{p.jntuNo}</td>
                          <td className="py-2.5 pr-4 text-xs text-muted-foreground">
                            {p.currentMidMarks != null ? `${p.currentMidMarks}/100` : '—'}
                          </td>
                          <td className="py-2.5 pr-4 text-xs font-semibold text-primary">
                            {p.insufficientData
                              ? <span className="text-muted-foreground font-normal italic">Insufficient data</span>
                              : p.predictedGPA != null
                                ? `${p.predictedGPA}/10`
                                : 'N/A'}
                          </td>
                          <td className="py-2.5 pr-4 text-xs">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                              p.riskLevel === 'HIGH'   ? 'bg-red-100 text-red-700' :
                              p.riskLevel === 'MEDIUM' ? 'bg-amber-100 text-amber-700' :
                              p.riskLevel === 'LOW'    ? 'bg-green-100 text-green-700' :
                              'bg-muted text-muted-foreground'
                            }`}>{p.riskLevel}</span>
                          </td>
                          <td className="py-2.5 pr-4 text-xs text-muted-foreground">
                            {p.confidence != null ? (p.confidence * 100).toFixed(1) + '%' : '—'}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="text-center py-4 text-muted-foreground">No predictions found. Ensure students have mid marks entered in the Admin portal.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          )}
        </>
      )}
    </div>
  );
}
