import { useState, useEffect } from "react";
import { Search, Save, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { branches, semesterSubjects } from "@/lib/mockData";
import { SectionCard } from "@/components/ui/SectionCard";
import { AttendanceBadge } from "@/components/ui/StatusBadge";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { adminApi, attendanceApi } from "@/lib/api";

export default function AdminAttendance() {
  const [filterBranch, setFilterBranch] = useState("");
  const [filterSemester, setFilterSemester] = useState("");
  const [searchStudent, setSearchStudent] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [students, setStudents] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadStudents = async () => {
      try {
        setLoading(true);
        const response = await adminApi.getStudents();
        setStudents(response.students || []);
      } catch (err) {
        console.error("Failed to load students:", err);
        setError("Failed to load students");
      } finally {
        setLoading(false);
      }
    };
    loadStudents();
  }, []);

  const [editedAttendance, setEditedAttendance] = useState<Record<string, { total: number; attended: number }>>({});

  const filteredStudents = students.filter(s =>
    (s.userId?.name?.toLowerCase().includes(searchStudent.toLowerCase()) ||
    s.jntuNo?.toLowerCase().includes(searchStudent.toLowerCase())) &&
    (!filterBranch || s.branch === filterBranch) &&
    (!filterSemester || s.semester === Number(filterSemester))
  );

  const selectedStudent = students.find(s => s._id === selectedStudentId);
  const subjects = selectedStudent ? (semesterSubjects[selectedStudent.branch as keyof typeof semesterSubjects]?.[selectedStudent.semester] || []) : [];
  
  const handleSelectStudent = async (student: any) => {
    setSelectedStudentId(student._id);
    setError("");
    setSaved(false);
    
    // Get subjects for this specific student's branch and semester
    const studentSubjects = semesterSubjects[student.branch as keyof typeof semesterSubjects]?.[student.semester] || [];
    
    try {
      setLoading(true);
      const response = await adminApi.getSubjectAttendance(student._id, student.semester);
      console.log('Fetched subject attendance:', response); // Debug log
      
      const initial: Record<string, { total: number; attended: number }> = {};
      studentSubjects.forEach(sub => {
        const existing = response.find((r: any) => r.subject === sub);
        initial[sub] = existing 
          ? { total: Number(existing.totalClasses) || 0, attended: Number(existing.attendedClasses) || 0 }
          : { total: 0, attended: 0 };
      });
      
      setEditedAttendance(initial);
    } catch (err) {
      console.error("Error selecting student:", err);
      setError("Failed to load subject attendance");
    } finally {
      setLoading(false);
    }
  };

  const updateAttendance = (subject: string, field: "total" | "attended", value: number) => {
    setEditedAttendance(prev => {
      const current = prev[subject] || { total: 0, attended: 0 };
      const updated = { ...current, [field]: Math.max(0, value) };
      
      // Ensure attended doesn't exceed total
      if (field === "total" && updated.attended > updated.total) {
        updated.attended = updated.total;
      }
      if (field === "attended" && updated.attended > updated.total) {
        updated.attended = updated.total;
      }

      return {
        ...prev,
        [subject]: updated
      };
    });
  };

  const handleSave = async () => {
    if (!selectedStudent) return;
    
    try {
      setSaving(true);
      setError("");
      
      // Save each subject's attendance
      const promises = Object.entries(editedAttendance).map(([subject, data]) => 
        adminApi.updateSubjectAttendance(selectedStudent._id, {
          subject,
          semester: selectedStudent.semester,
          totalClasses: Number(data.total) || 0,
          attendedClasses: Number(data.attended) || 0
        })
      );

      await Promise.all(promises);
      
      // Refresh student list to update overall percentage
      const response = await adminApi.getStudents();
      setStudents(response.students || []);
      
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error("Failed to save attendance:", err);
      setError("Failed to save attendance: " + (err instanceof Error ? err.message : "Unknown error"));
    } finally {
      setSaving(false);
    }
  };

  const chartData = subjects.map(sub => {
    const ed = editedAttendance[sub] || { total: 0, attended: 0 };
    const pct = ed.total > 0 ? Math.round((ed.attended / ed.total) * 100) : 0;
    return { name: sub.length > 12 ? sub.slice(0, 12) + "…" : sub, percentage: pct };
  });

  const totalAggregateAttendance = (() => {
    let totalAll = 0;
    let attendedAll = 0;
    Object.values(editedAttendance).forEach(data => {
      totalAll += Number(data.total) || 0;
      attendedAll += Number(data.attended) || 0;
    });
    return totalAll > 0 ? Math.round((attendedAll / totalAll) * 100) : 0;
  })();

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Step 1 & 2: Branch + Semester selection */}
      <SectionCard title="Attendance Management" subtitle="Select branch, semester, then choose a student to update attendance">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Branch</label>
            <select value={filterBranch} onChange={e => { setFilterBranch(e.target.value); setSelectedStudentId(""); }}
              className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30">
              <option value="">Select Branch</option>
              {branches.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Semester</label>
            <select value={filterSemester} onChange={e => { setFilterSemester(e.target.value); setSelectedStudentId(""); }}
              className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30">
              <option value="">Select Semester</option>
              {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>Semester {s}</option>)}
            </select>
          </div>
          <div className="flex items-end">
            <div className="w-full p-3 bg-muted rounded-lg text-sm text-center">
              <span className="font-bold text-primary text-lg">{filteredStudents.length}</span>
              <p className="text-xs text-muted-foreground">Students found</p>
            </div>
          </div>
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Step 3: Student list */}
        <SectionCard title="Students" subtitle="Search by JNTU No and select a student">
          <div className="flex items-center gap-2 bg-muted rounded-lg px-3 py-2 mb-4">
            <Search size={14} className="text-muted-foreground" />
            <input value={searchStudent} onChange={e => setSearchStudent(e.target.value)}
              placeholder="Search by name or JNTU No..."
              className="bg-transparent text-sm outline-none flex-1 text-foreground placeholder:text-muted-foreground" />
          </div>
          <div className="space-y-2 max-h-[400px] overflow-y-auto">
            {loading && !students.length ? (
              <div className="flex justify-center py-8">
                <Loader2 className="animate-spin text-primary" size={24} />
              </div>
            ) : filteredStudents.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                {filterBranch && filterSemester ? "No students found" : "Select branch & semester to see students"}
              </p>
            ) : null}
            {filteredStudents.map(student => (
              <div key={student._id} onClick={() => handleSelectStudent(student)}
                className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-all ${
                  selectedStudentId === student._id ? "border-primary bg-primary/5" : "border-transparent hover:bg-muted"
                }`}>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold">
                    {student.userId?.name?.split(" ").map((n: string) => n[0]).join("") || "S"}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{student.userId?.name || "Unknown"}</p>
                    <p className="text-xs text-muted-foreground font-mono">{student.jntuNo}</p>
                    <p className="text-xs text-muted-foreground">{student.branch} · Sem {student.semester}</p>
                  </div>
                </div>
                <AttendanceBadge percentage={student.attendancePercentage || 0} size="sm" />
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Subject-wise attendance editor */}
        <SectionCard
          title={selectedStudent ? `${selectedStudent.userId?.name} — Attendance` : "Select a Student"}
          subtitle={selectedStudent ? `${selectedStudent.jntuNo} · ${selectedStudent.branch} · Sem ${selectedStudent.semester}` : "Choose a student from the list to edit attendance"}
          action={selectedStudent && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 rounded-lg">
              <span className="text-xs font-medium text-primary">Total:</span>
              <AttendanceBadge percentage={totalAggregateAttendance} size="sm" />
            </div>
          )}
        >
          {!selectedStudent ? (
            <p className="text-sm text-muted-foreground text-center py-12">← Select a student to manage their subject-wise attendance</p>
          ) : (
            <>
              {error && (
                <div className="bg-destructive/10 text-destructive text-xs p-2 rounded mb-4 flex items-center gap-2">
                  <AlertCircle size={14} />
                  {error}
                </div>
              )}
              <div className="overflow-x-auto mb-4">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-3">Subject</th>
                      <th className="text-center text-xs font-medium text-muted-foreground py-2 pb-3 px-2 w-20">Total</th>
                      <th className="text-center text-xs font-medium text-muted-foreground py-2 pb-3 px-2 w-24">Attended</th>
                      <th className="text-center text-xs font-medium text-muted-foreground py-2 pb-3 px-2 w-16">%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {subjects.map(sub => {
                      const ed = editedAttendance[sub] || { total: 0, attended: 0 };
                      const pct = ed.total > 0 ? Math.round((ed.attended / ed.total) * 100) : 0;
                      return (
                        <tr key={sub} className="hover:bg-muted/30">
                          <td className="py-2.5 pr-3 text-xs font-medium">{sub}</td>
                          <td className="py-2.5 px-2">
                            <input type="number" value={ed.total || ""} min={0}
                              onChange={e => updateAttendance(sub, "total", Number(e.target.value))}
                              placeholder="0"
                              className="w-full px-2 py-1.5 rounded border border-input bg-background text-xs text-center outline-none focus:ring-2 focus:ring-primary/30" />
                          </td>
                          <td className="py-2.5 px-2">
                            <input type="number" value={ed.attended || ""} min={0} max={ed.total}
                              onChange={e => updateAttendance(sub, "attended", Math.min(Number(e.target.value), ed.total))}
                              placeholder="0"
                              className="w-full px-2 py-1.5 rounded border border-input bg-background text-xs text-center outline-none focus:ring-2 focus:ring-primary/30" />
                          </td>
                          <td className="py-2.5 px-2 text-center">
                            <AttendanceBadge percentage={pct} size="sm" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <button onClick={handleSave} disabled={saving}
                className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-all disabled:opacity-50">
                {saving ? <><Loader2 className="animate-spin" size={16} /> Saving...</> : saved ? <><CheckCircle size={16} /> Saved!</> : <><Save size={16} /> Save Attendance</>}
              </button>
            </>
          )}
        </SectionCard>
      </div>

      {/* Attendance chart */}
      {selectedStudent && (
        <SectionCard title={`${selectedStudent.userId?.name} — Attendance Chart`} subtitle="Subject-wise bar graph">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={chartData} barSize={24}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="hsl(var(--border))" />
              <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--border))" domain={[0, 100]} />
              <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
              <Bar dataKey="percentage" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} name="Attendance %" />
            </BarChart>
          </ResponsiveContainer>
        </SectionCard>
      )}
    </div>
  );
}
