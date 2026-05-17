import { useState, useEffect } from "react";
import { branches, semesterSubjects } from "@/lib/mockData";
import { SectionCard } from "@/components/ui/SectionCard";
import { AttendanceBadge } from "@/components/ui/StatusBadge";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, LineChart, Line
} from "recharts";
import { ArrowLeft, Video, MessageCircle } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { mentorApi } from "@/lib/api";

export default function MentorStudents() {
  const [students, setStudents] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [studentDetails, setStudentDetails] = useState<any>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const navigate = useNavigate();
  const { studentId } = useParams();

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        setError("");
        
        // First get mentor profile to ensure we have the mentor ID
        const profileRes = await mentorApi.getMyProfile();
        setProfile(profileRes);
        
        // Then get students
        const studentsRes = await mentorApi.getStudents();
        console.log('Students API response:', studentsRes);
        
        // Handle both response formats
        const studentsList = studentsRes.students || studentsRes || [];
        setStudents(studentsList);
        
        if (studentsList.length === 0) {
          setError('No students assigned to you yet.');
        }
      } catch (err: any) {
        console.error('Failed to load mentor students:', err);
        setError(err.message || 'Failed to load students data');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Fetch student details when studentId is present
  useEffect(() => {
    if (studentId) {
      fetchStudentDetails(studentId);
    }
  }, [studentId]);

  const fetchStudentDetails = async (id: string) => {
    try {
      setDetailsLoading(true);
      setDetailsError("");
      const details = await mentorApi.getStudentDetails(id);
      setStudentDetails(details);
    } catch (err: any) {
      console.error("Failed to load student details:", err);
      setDetailsError(err.message || "Failed to load student details");
    } finally {
      setDetailsLoading(false);
    }
  };

  // Group by branch + semester
  const grouped: Record<string, typeof students> = {};
  students.forEach(s => {
    const key = `${s.branch || 'Unknown'} · Semester ${s.semester || 'N/A'}`;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(s);
  });

  // Debug: Log the students data
  console.log('Students in component:', students);
  console.log('Grouped students:', grouped);

  if (loading) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
        <p className="text-muted-foreground">Loading students...</p>
      </div>
    </div>
  );
  
  if (error) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="text-center">
        <div className="bg-red-50 text-red-600 p-4 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-4">
          <span className="text-2xl">⚠️</span>
        </div>
        <p className="text-red-600 font-medium mb-2">{error}</p>
        <button 
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm"
        >
          Retry
        </button>
      </div>
    </div>
  );

  if (studentDetails) {
    const handleChat = async () => {
      try {
        const chat = await mentorApi.createIndividualChat(studentDetails._id);
        navigate(`/mentor/communication?chatId=${chat._id}`);
      } catch (err: any) {
        console.error('Failed to create chat:', err);
      }
    };

    const handleVideoCall = async () => {
      try {
        // Create video room (placeholder implementation)
        navigate(`/mentor/video-call/${studentDetails._id}`);
      } catch (err: any) {
        console.error('Failed to create video call:', err);
      }
    };

    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <button onClick={() => navigate('/mentor/students')} className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft size={16} />
            Back to Students List
          </button>
          <div className="flex gap-2">
            <button 
              onClick={handleVideoCall}
              className="flex items-center gap-2 bg-primary text-primary-foreground rounded-lg px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-all"
            >
              <Video size={16} /> Video Call
            </button>
            <button 
              onClick={handleChat}
              className="flex items-center gap-2 bg-muted text-muted-foreground rounded-lg px-4 py-2 text-sm font-medium hover:bg-background transition-all"
            >
              <MessageCircle size={16} /> Chat
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="p-6">
            <div className="flex gap-6">
              {/* Left Side - Student Photo and Info */}
              <div className="flex-shrink-0 w-48">
                <div className="w-full h-48 bg-gray-200 rounded-lg flex items-center justify-center overflow-hidden">
                  <img 
                    src={`https://ui-avatars.com/api/?name=${encodeURIComponent(studentDetails.name)}&size=200&background=e5e7eb&color=6b7280`}
                    alt={studentDetails.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="mt-4 text-center">
                  <h3 className="text-lg font-semibold text-gray-900">{studentDetails.name}</h3>
                  <p className="text-sm text-gray-600">{studentDetails.rollNo}</p>
                  <p className="text-xs text-gray-500 mt-1">{studentDetails.email}</p>
                </div>
              </div>
              
              {/* Right Side - Details and Performance */}
              <div className="flex-1">
                {/* Quick Info Cards */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="bg-blue-50 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                        <span className="text-white text-xs font-bold">B</span>
                      </div>
                      <div>
                        <p className="text-xs text-blue-600 font-medium">BRANCH</p>
                        <p className="text-lg font-bold text-blue-900">{studentDetails.branch}</p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-green-50 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                        <span className="text-white text-xs font-bold">S</span>
                      </div>
                      <div>
                        <p className="text-xs text-green-600 font-medium">SEMESTER</p>
                        <p className="text-lg font-bold text-green-900">{studentDetails.semester}</p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-purple-50 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-8 h-8 bg-purple-500 rounded-full flex items-center justify-center">
                        <span className="text-white text-xs font-bold">A</span>
                      </div>
                      <div>
                        <p className="text-xs text-purple-600 font-medium">ATTENDANCE</p>
                        <p className="text-lg font-bold text-purple-900">{studentDetails.attendance.overall}%</p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-orange-50 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center">
                        <span className="text-white text-xs font-bold">G</span>
                      </div>
                      <div>
                        <p className="text-xs text-orange-600 font-medium">CGPA</p>
                        <p className="text-lg font-bold text-orange-900">{studentDetails.cgpa}/10</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Performance Chart */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="text-sm font-semibold text-gray-700 mb-3">Subject Performance</h4>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={studentDetails.marks}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                      <XAxis dataKey="subject" angle={-45} textAnchor="end" height={60} />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="mid1" fill="#3b82f6" name="Mid 1" />
                      <Bar dataKey="mid2" fill="#10b981" name="Mid 2" />
                      <Bar dataKey="final" fill="#f59e0b" name="Final" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* SGPA Trend */}
            {studentDetails.sgpaTrend && studentDetails.sgpaTrend.length > 0 && (
              <div className="mt-6">
                <h4 className="text-sm font-semibold text-gray-700 mb-3">SGPA Trend</h4>
                <div className="bg-gray-50 rounded-lg p-4">
                  <ResponsiveContainer width="100%" height={150}>
                    <LineChart data={studentDetails.sgpaTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                      <XAxis dataKey="semester" />
                      <YAxis domain={[0, 10]} />
                      <Tooltip />
                      <Line type="monotone" dataKey="sgpa" stroke="#8b5cf6" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Bottom Section - Recent Activity */}
            <div className="mt-6 pt-6 border-t border-gray-200">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Recent Activity</h3>
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-gray-50 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <p className="text-xs font-medium text-gray-900">Assignment</p>
                  </div>
                  <p className="text-xs text-gray-500">Data Structures - 2h ago</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    <p className="text-xs font-medium text-gray-900">Lecture</p>
                  </div>
                  <p className="text-xs text-gray-500">Computer Networks - 1d ago</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                    <p className="text-xs font-medium text-gray-900">Quiz</p>
                  </div>
                  <p className="text-xs text-gray-500">Mathematics - 2d ago</p>
                </div>
              </div>
            </div>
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
                      onClick={() => navigate(`/mentor/students/${s._id}`)}
                      className="border border-border rounded-lg p-4 hover:bg-muted/50 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary text-sm font-bold">
                            {s.userId?.name ? s.userId.name.split(" ").map(n => n[0]).join("") : "S"}
                          </div>
                          <div>
                            <p className="font-medium">{s.userId?.name || 'Student'}</p>
                            <p className="text-xs text-muted-foreground">{s.jntuNo || 'N/A'}</p>
                          </div>
                        </div>
                        <AttendanceBadge percentage={s.attendancePercentage || 0} size="sm" />
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{s.branch || 'N/A'}</span>
                        <span>Sem {s.semester || 'N/A'}</span>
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
