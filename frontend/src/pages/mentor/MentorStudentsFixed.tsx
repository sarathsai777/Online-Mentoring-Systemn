import { useState, useEffect } from "react";
import { branches } from "@/lib/mockData";
import { SectionCard } from "@/components/ui/SectionCard";
import { AttendanceBadge } from "@/components/ui/StatusBadge";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from "recharts";
import { ArrowLeft, Video, MessageCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { mentorApi } from "@/lib/api";

export default function MentorStudents() {
  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const userStr = localStorage.getItem('user');
        if (!userStr) {
          navigate('/');
          return;
        }
        const user = JSON.parse(userStr);
        
        const [profileRes, studentsRes] = await Promise.all([
          mentorApi.getMyProfile(),
          mentorApi.getStudents(user.id)
        ]);
        
        setProfile(profileRes);
        setStudents(studentsRes.students || []);
      } catch (err) {
        console.error('Failed to load mentor students:', err);
        setError('Failed to load students data');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [navigate]);

  // Group by branch + semester
  const grouped: Record<string, typeof students> = {};
  students.forEach(s => {
    const key = `${s.branch || 'Unknown'} · Semester ${s.semester || 'N/A'}`;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(s);
  });

  const student = selectedStudent ? students.find(s => s._id === selectedStudent) : null;

  if (loading) return <div className="p-8 text-center">Loading students...</div>;
  if (error) return <div className="p-8 text-center text-red-500">{error}</div>;

  if (student) {
    // Generate attendance data for chart
    const attendanceData = [
      { month: 'Jan', attendance: 85 },
      { month: 'Feb', attendance: 88 },
      { month: 'Mar', attendance: 92 },
      { month: 'Apr', attendance: 87 },
      { month: 'May', attendance: 90 },
      { month: 'Jun', attendance: 93 },
    ];

    // Generate marks data for chart
    const marksData = [
      { subject: 'Maths', mid1: 35, mid2: 38, final: 85 },
      { subject: 'Physics', mid1: 32, mid2: 35, final: 78 },
      { subject: 'Chemistry', mid1: 38, mid2: 40, final: 88 },
      { subject: 'English', mid1: 40, mid2: 42, final: 90 },
      { subject: 'Computer', mid1: 36, mid2: 39, final: 82 },
    ];

    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <button onClick={() => setSelectedStudent(null)} className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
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
                    {student.userId.name.split(" ").map(n => n[0]).join("")}
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">{student.userId.name}</h3>
                    <p className="text-sm text-muted-foreground">{student.userId.email}</p>
                    <p className="text-sm text-muted-foreground">{student.jntuNo}</p>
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
                    <p className="text-xs text-muted-foreground">Attendance</p>
                    <p className="font-medium">{student.attendancePercentage || 0}%</p>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground">CGPA</p>
                    <p className="font-medium">{student.cgpa || '-'}/10</p>
                  </div>
                </div>
              </div>
            </SectionCard>
          </div>

          <div className="lg:col-span-2 space-y-6">
            <SectionCard title="Attendance Trend">
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={attendanceData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="attendance" stroke="#3b82f6" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </SectionCard>

            <SectionCard title="Subject Performance">
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={marksData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="subject" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="mid1" fill="#3b82f6" name="Mid 1" />
                  <Bar dataKey="mid2" fill="#10b981" name="Mid 2" />
                  <Bar dataKey="final" fill="#f59e0b" name="Final" />
                </BarChart>
              </ResponsiveContainer>
            </SectionCard>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">My Students</h1>
          <p className="text-muted-foreground">Manage and monitor your assigned students</p>
        </div>
        <div className="text-sm text-muted-foreground">
          {students.length} students assigned
        </div>
      </div>

      <SectionCard title="Students Overview">
        {students.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No students assigned yet
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(grouped).map(([groupLabel, groupStudents]) => (
              <div key={groupLabel}>
                <h3 className="font-medium text-sm text-muted-foreground mb-3">{groupLabel}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {groupStudents.map((s) => (
                    <div
                      key={s._id}
                      onClick={() => setSelectedStudent(s._id)}
                      className="border border-border rounded-lg p-4 hover:bg-muted/50 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary text-sm font-bold">
                            {s.userId.name.split(" ").map(n => n[0]).join("")}
                          </div>
                          <div>
                            <p className="font-medium">{s.userId.name}</p>
                            <p className="text-xs text-muted-foreground">{s.jntuNo}</p>
                          </div>
                        </div>
                        <AttendanceBadge percentage={s.attendancePercentage || 0} size="sm" />
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{s.branch}</span>
                        <span>Sem {s.semester}</span>
                        <span>CGPA: {s.cgpa || '-'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
