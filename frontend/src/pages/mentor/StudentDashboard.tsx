import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { mentorApi } from "@/lib/api";
import { SectionCard } from "@/components/ui/SectionCard";
import { AttendanceBadge } from "@/components/ui/StatusBadge";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { ArrowLeft, Video, MessageCircle } from "lucide-react";

interface AttendanceSubject {
  subjectName: string;
  attended: number;
  total: number;
  percentage: number;
}

interface MarksRow {
  subjectName: string;
  mid1: number;
  mid2: number;
  final: number;
}

interface SgpaPoint {
  semester: number;
  sgpa: number;
}

interface StudentDetailsResponse {
  _id: string;
  name: string;
  rollNo: string;
  branch: string;
  semester: number;
  cgpa: number;
  attendance: {
    overall: number;
    subjects: AttendanceSubject[];
  };
  marks: MarksRow[];
  sgpaTrend: SgpaPoint[];
  email: string;
  phone: string;
}

export default function MentorStudentDashboard() {
  const { studentId } = useParams<{ studentId: string }>();
  const navigate = useNavigate();

  const [student, setStudent] = useState<StudentDetailsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!studentId) return;

    let isMounted = true;

    async function loadData() {
      try {
        setLoading(true);
        setError(null);

        // Load full student details plus split endpoints in parallel
        const [details, attendance, marks, sgpa] = await Promise.all([
          mentorApi.getStudentDetails(studentId),
          mentorApi.getStudentAttendance(studentId),
          mentorApi.getStudentMarks(studentId),
          mentorApi.getStudentSgpaTrend(studentId),
        ]);

        if (!isMounted) return;

        setStudent({
          ...(details as StudentDetailsResponse),
          attendance: attendance || details.attendance,
          marks: marks?.marks || details.marks,
          sgpaTrend: sgpa?.sgpaTrend || details.sgpaTrend,
        });
      } catch (err: any) {
        console.error("Failed to load mentor student dashboard:", err);
        if (!isMounted) return;
        setError(err.message || "Failed to load student data");
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, [studentId]);

  if (!studentId) {
    return (
      <div className="p-8 text-center text-red-500">
        Invalid student id in URL.
      </div>
    );
  }

  if (loading) {
    return <div className="p-8 text-center">Loading student dashboard...</div>;
  }

  if (error || !student) {
    return (
      <div className="p-8 text-center">
        <p className="text-red-500 mb-3">
          {error || "Failed to load student data."}
        </p>
        <button
          onClick={() => navigate("/mentor/students")}
          className="text-sm text-primary hover:underline"
        >
          Back to My Students
        </button>
      </div>
    );
  }

  const attendanceData =
    student.attendance?.subjects?.map((s) => ({
      subject: s.subjectName,
      percentage: s.percentage,
    })) || [];

  const marksData =
    student.marks?.map((m) => ({
      subject: m.subjectName,
      mid1: m.mid1,
      mid2: m.mid2,
      final: m.final,
    })) || [];

  const sgpaData =
    student.sgpaTrend?.map((p) => ({
      semester: `Sem ${p.semester}`,
      sgpa: p.sgpa,
    })) || [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate("/mentor/students")}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft size={16} />
          Back to Students List
        </button>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 bg-primary text-primary-foreground rounded-lg px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-all">
            <Video size={16} /> Video Call
          </button>
          <button className="flex items-center gap-2 bg-muted text-muted-foreground rounded-lg px-4 py-2 text-sm font-medium hover:bg-background transition-all">
            <MessageCircle size={16} /> Chat
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <SectionCard title="Student Profile">
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xl font-bold">
                  {student.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")}
                </div>
                <div>
                  <h3 className="font-semibold text-lg">{student.name}</h3>
                  <p className="text-sm text-muted-foreground">{student.email}</p>
                  <p className="text-sm text-muted-foreground">{student.rollNo}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground">Branch</p>
                  <p className="font-medium">{student.branch}</p>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground">Semester</p>
                  <p className="font-medium">{student.semester}</p>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground">Overall Attendance</p>
                  <p className="font-medium">
                    {student.attendance?.overall ?? 0}%
                  </p>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground">CGPA</p>
                  <p className="font-medium">{student.cgpa || 0}/10</p>
                </div>
              </div>
            </div>
          </SectionCard>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <SectionCard title="Attendance Overview" subtitle="Overall and subject-wise attendance">
            <div className="flex flex-col lg:flex-row gap-6">
              <div className="flex-1 flex flex-col items-center justify-center gap-3">
                <AttendanceBadge
                  percentage={student.attendance?.overall ?? 0}
                  size="lg"
                />
                <p className="text-sm text-muted-foreground">
                  Overall Attendance
                </p>
              </div>
              <div className="flex-[2]">
                {attendanceData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={attendanceData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="subject" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="percentage" fill="#22c55e" name="Attendance %" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No subject-wise attendance data available.
                  </p>
                )}
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Current Semester Marks (Mid1, Mid2, Final)">
            {marksData.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left text-xs font-medium text-muted-foreground pb-2 pr-4">
                        Subject
                      </th>
                      <th className="text-left text-xs font-medium text-muted-foreground pb-2 pr-4">
                        Mid 1
                      </th>
                      <th className="text-left text-xs font-medium text-muted-foreground pb-2 pr-4">
                        Mid 2
                      </th>
                      <th className="text-left text-xs font-medium text-muted-foreground pb-2 pr-4">
                        Final
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {marksData.map((m) => (
                      <tr key={m.subject} className="hover:bg-muted/30">
                        <td className="py-2.5 pr-4 text-xs font-medium">
                          {m.subject}
                        </td>
                        <td className="py-2.5 pr-4 text-xs">{m.mid1}</td>
                        <td className="py-2.5 pr-4 text-xs">{m.mid2}</td>
                        <td className="py-2.5 pr-4 text-xs">{m.final}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No marks data available.
              </p>
            )}
          </SectionCard>
        </div>
      </div>

      <SectionCard title="SGPA Trend" subtitle="Semester-wise SGPA progression">
        {sgpaData.length > 0 ? (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={sgpaData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="semester" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line
                type="monotone"
                dataKey="sgpa"
                stroke="#3b82f6"
                strokeWidth={2}
                name="SGPA"
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-sm text-muted-foreground">
            No SGPA trend data available.
          </p>
        )}
      </SectionCard>
    </div>
  );
}

