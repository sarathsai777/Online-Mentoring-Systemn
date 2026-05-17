import { useState, useEffect } from "react";
import { SectionCard } from "@/components/ui/SectionCard";
import { AttendanceBadge } from "@/components/ui/StatusBadge";
import { AlertTriangle, Mail, Bell, CheckCircle, Eye, Loader2 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { adminApi, mentorApi } from "@/lib/api";
import { semesterSubjects } from "@/lib/mockData";
import { useToast } from "@/hooks/use-toast";

export default function AttendanceMonitoring() {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [emailSent, setEmailSent] = useState<string | null>(null);
  const [sendingEmail, setSendingEmail] = useState<Record<string, boolean>>({});
  const [subjectAttendance, setSubjectAttendance] = useState<Record<string, any[]>>({});
  const { toast } = useToast();

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const res = await mentorApi.getStudents();
        const studentList = res.students || [];
        setStudents(studentList);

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

        // Set initial active subject if students exist
        if (studentList.length > 0) {
          const firstStudent = studentList[0];
          const branchSubjects = semesterSubjects[firstStudent.branch as keyof typeof semesterSubjects]?.[firstStudent.semester] || [];
          if (branchSubjects.length > 0) {
            setSelectedSubject(branchSubjects[0]);
          }
        }
      } catch (err) {
        console.error("Error loading attendance monitoring:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const lowAttendanceStudents = students.filter(s => (s.attendancePercentage || 0) < 75);

  const handleSendEmail = async (student: any) => {
    const studentId = student._id;
    try {
      setSendingEmail(prev => ({ ...prev, [studentId]: true }));
      await mentorApi.sendParentEmail(studentId, student.attendancePercentage || 0);
      setEmailSent(studentId);
      toast({
        title: "Email sent successfully",
        description: `Low attendance alert sent to ${student.parentEmail}`,
      });
      setTimeout(() => setEmailSent(null), 2000);
    } catch (err: any) {
      const message = err?.message || "Failed to send parent email";
      toast({
        title: message.includes("Parent email not available") ? "Parent email not available" : "Failed to send email",
        description: message,
        variant: "destructive",
      });
    } finally {
      setSendingEmail(prev => ({ ...prev, [studentId]: false }));
    }
  };

  // Chart data for subject-wise attendance
  const chartData = students.map(s => {
    const studentAtt = subjectAttendance[s._id] || [];
    const subAtt = studentAtt.find(a => a.subject === selectedSubject);
    const percentage = subAtt ? Math.round((subAtt.attendedClasses / subAtt.totalClasses) * 100) : 0;
    return { 
      name: s.userId?.name?.split(" ")[0] || "S", 
      percentage: isNaN(percentage) ? 0 : percentage 
    };
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  // Get subjects for the first student as a representative list
  const firstStudent = students[0];
  const subjects = firstStudent 
    ? (semesterSubjects[firstStudent.branch as keyof typeof semesterSubjects]?.[firstStudent.semester] || [])
    : [];
  const activeSubject = selectedSubject || subjects[0] || "";

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Low attendance warning with alert/email */}
      {lowAttendanceStudents.length > 0 && (
        <SectionCard title="⚠️ Low Attendance Alerts" subtitle="Students below 75% threshold — take action">
          <div className="space-y-2">
            {lowAttendanceStudents.map(s => (
              <div key={s._id} className="flex items-center justify-between p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <div className="flex items-center gap-3">
                  <AlertTriangle size={16} className="text-amber-600" />
                  <div>
                    <p className="text-sm font-medium text-amber-900">{s.userId?.name}</p>
                    <p className="text-xs text-amber-700">{s.jntuNo} · {s.attendancePercentage || 0}% attendance · Parent: {s.parentEmail || 'N/A'}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button className="flex items-center gap-1 px-3 py-1.5 bg-amber-100 text-amber-800 rounded-lg text-xs font-medium hover:bg-amber-200 transition-colors">
                    <Bell size={12} /> Alert
                  </button>
                  <button
                    onClick={() => handleSendEmail(s)}
                    disabled={!!sendingEmail[s._id]}
                    className="flex items-center gap-1 px-3 py-1.5 bg-primary/10 text-primary rounded-lg text-xs font-medium hover:bg-primary/20 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {emailSent === s._id ? <><CheckCircle size={12} /> Sent!</> : <><Mail size={12} /> Email Parent</>}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* View-only attendance */}
      <SectionCard title="Student Attendance (View Only)" subtitle="Subject-wise attendance overview — contact admin to update"
        action={<span className="flex items-center gap-1 text-xs text-muted-foreground"><Eye size={12} /> Read-only</span>}>
        <div className="mb-4">
          <label className="block text-xs font-medium text-muted-foreground mb-1.5">Subject</label>
          <select value={activeSubject} onChange={e => setSelectedSubject(e.target.value)}
            className="w-full max-w-xs px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30">
            {subjects.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                {["Student", "JNTU No", "Total Classes", "Attended", "Percentage"].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {students.map(student => {
                const studentAtt = subjectAttendance[student._id] || [];
                const subAtt = studentAtt.find(a => a.subject === activeSubject);
                const pct = subAtt ? Math.round((subAtt.attendedClasses / subAtt.totalClasses) * 100) : 0;
                
                return (
                  <tr key={student._id} className="hover:bg-muted/30">
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-primary text-[10px] font-bold">
                          {student.userId?.name?.split(" ").map((n: string) => n[0]).join("")}
                        </div>
                        <span className="text-xs font-medium">{student.userId?.name}</span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-4 text-xs font-mono text-muted-foreground">{student.jntuNo}</td>
                    <td className="py-2.5 pr-4 text-xs">{subAtt?.totalClasses || 0}</td>
                    <td className="py-2.5 pr-4 text-xs">{subAtt?.attendedClasses || 0}</td>
                    <td className="py-2.5 pr-4">
                      <AttendanceBadge percentage={isNaN(pct) ? 0 : pct} size="sm" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Subject-wise attendance chart */}
      <SectionCard title={`Attendance for ${activeSubject || "Subject"}`} subtitle="Student-wise bar graph">
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={chartData} barSize={24}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--border))" />
            <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--border))" domain={[0, 100]} />
            <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
            <Bar dataKey="percentage" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} name="Attendance %" />
          </BarChart>
        </ResponsiveContainer>
      </SectionCard>
    </div>
  );
}
