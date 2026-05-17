import { useState, useEffect } from "react";
import { Search, Calendar, CheckCircle, AlertTriangle } from "lucide-react";
import { SectionCard } from "@/components/ui/SectionCard";
import { AttendanceBadge } from "@/components/ui/StatusBadge";
import { adminApi, attendanceApi } from "@/lib/api";
import { cseSyllabus, getSubjectsBySemester, getSyllabusBySemester, subjectTypes, subjectCategories } from "@/lib/syllabus";
import { branches } from "@/lib/mockData";

export default function AttendanceManagement() {
  const [students, setStudents] = useState<any[]>([]);
  const [attendanceData, setAttendanceData] = useState<any[]>([]);
  const [selectedSemester, setSelectedSemester] = useState(1);
  const [selectedBranch, setSelectedBranch] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    loadStudents();
  }, []);

  const loadStudents = async () => {
    try {
      setLoading(true);
      const studentsData = await adminApi.getStudents();
      setStudents(studentsData.students || []);
    } catch (err) {
      console.error('Failed to load students:', err);
      setError('Failed to load students');
    } finally {
      setLoading(false);
    }
  };

  const loadAttendance = async () => {
    try {
      setLoading(true);
      const attendanceResponse = await attendanceApi.getAttendanceStats('all');
      setAttendanceData(attendanceResponse.attendance || []);
    } catch (err) {
      console.error('Failed to load attendance:', err);
      setError('Failed to load attendance data');
    } finally {
      setLoading(false);
    }
  };

  const filteredStudents = students.filter(s => {
    const matchesSearch = !search || 
      s.userId.name.toLowerCase().includes(search.toLowerCase()) ||
      s.jntuNo.toLowerCase().includes(search.toLowerCase());
    
    const matchesBranch = !selectedBranch || s.branch === selectedBranch;
    const matchesSemester = !selectedSemester || s.semester === selectedSemester;
    
    return matchesSearch && matchesBranch && matchesSemester;
  });

  const currentSyllabus = getSyllabusBySemester(selectedSemester);
  const availableSubjects = getSubjectsBySemester(selectedSemester);

  const handleMarkAttendance = async (studentId: string, subjectId: string, status: 'present' | 'absent' | 'late') => {
    try {
      setSaving(true);
      await attendanceApi.markAttendance({
        studentId,
        subjectId,
        date,
        status,
        markedBy: JSON.parse(localStorage.getItem('user') || '{}').id
      });
      
      // Refresh attendance data
      loadAttendance();
    } catch (err) {
      console.error('Failed to mark attendance:', err);
      setError('Failed to mark attendance');
    } finally {
      setSaving(false);
    }
  };

  const handleBulkAttendance = async (status: 'present' | 'absent' | 'late') => {
    try {
      setSaving(true);
      const attendanceRecords = filteredStudents.map(student => ({
        studentId: student._id,
        subjectId: selectedSubject,
        date,
        status,
        markedBy: JSON.parse(localStorage.getItem('user') || '{}').id
      }));
      
      await attendanceApi.bulkMarkAttendance(attendanceRecords);
      
      // Refresh attendance Data
      loadAttendance();
    } catch (err) {
      console.error('Failed to mark bulk attendance:', err);
      setError('Failed to mark bulk attendance');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-8 text-center">Loading attendance data...</div>;
  if (error) return <div className="p-8 text-center text-red-500">{error}</div>;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Filters and Controls */}
      <SectionCard title="Attendance Management" subtitle="Mark attendance for students by subject and date">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Semester</label>
            <select 
              value={selectedSemester} 
              onChange={e => setSelectedSemester(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30"
            >
              {[1,2,3,4,5,6,7,8].map(sem => (
                <option key={sem} value={sem}>Semester {sem}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Branch</label>
            <select 
              value={selectedBranch} 
              onChange={e => setSelectedBranch(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="">All Branches</option>
              {branches.map(branch => (
                <option key={branch} value={branch}>{branch}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Subject</label>
            <select 
              value={selectedSubject} 
              onChange={e => setSelectedSubject(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="">All Subjects</option>
              {availableSubjects.map(subject => (
                <option key={subject.id} value={subject.id}>
                  {subject.name} ({subject.code})
                </option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Date</label>
            <input 
              type="date" 
              value={date}
              onChange={e => setDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Search Students</label>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-3 text-muted-foreground" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search by name or JNTU No..."
                className="w-full pl-10 pr-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
        </div>
      </SectionCard>

      {/* Syllabus Overview */}
      <SectionCard title={`Semester ${selectedSemester} Syllabus`} subtitle={currentSyllabus.subjects.length + " subjects"}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {currentSyllabus.subjects.map(subject => (
            <div key={subject.id} className="border border-border rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-medium text-sm">{subject.name}</h4>
                <div className="flex gap-2">
                  <span className={`badge-${subject.category === 'core' ? 'info' : subject.category === 'elective' ? 'success' : 'neutral'}`}>
                    {subject.category}
                  </span>
                  <span className="text-xs text-muted-foreground">{subject.credits} credits</span>
                </div>
              </div>
              <div className="text-xs text-muted-foreground">
                <p><strong>Code:</strong> {subject.code}</p>
                <p><strong>Type:</strong> {subject.type}</p>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Students List with Attendance */}
      <SectionCard 
        title="Students" 
        subtitle={`${filteredStudents.length} students${selectedSubject ? ` · ${availableSubjects.find(s => s.id === selectedSubject)?.name}` : ""}`}
        action={
          <div className="flex gap-2">
            <button
              onClick={() => handleBulkAttendance('present')}
              disabled={saving || !selectedSubject}
              className="flex items-center gap-2 bg-green-500 text-white rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-green-600 transition-all disabled:opacity-50"
            >
              <CheckCircle size={16} />
              Mark All Present
            </button>
            <button
              onClick={() => handleBulkAttendance('absent')}
              disabled={saving || !selectedSubject}
              className="flex items-center gap-2 bg-red-500 text-white rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-red-600 transition-all disabled:opacity-50"
            >
              <AlertTriangle size={16} />
              Mark All Absent
            </button>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">Student</th>
                <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">JNTU No</th>
                <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">Branch</th>
                <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">Current Attendance</th>
                <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredStudents.map(student => (
                <tr key={student._id} className="hover:bg-muted/30">
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold">
                        {student.userId.name.split(" ").map(n => n[0]).join("")}
                      </div>
                      <div>
                        <p className="font-medium">{student.userId.name}</p>
                        <p className="text-xs text-muted-foreground">{student.userId.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs">{student.jntuNo}</td>
                  <td className="py-3 pr-4"><span className="badge-info">{student.branch}</span></td>
                  <td className="py-3 pr-4">
                    <AttendanceBadge percentage={student.attendancePercentage || 0} size="sm" />
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleMarkAttendance(student._id, selectedSubject, 'present')}
                        disabled={saving || !selectedSubject}
                        className="p-1.5 bg-green-500 text-white rounded text-xs hover:bg-green-600 transition-all disabled:opacity-50"
                      >
                        Present
                      </button>
                      <button
                        onClick={() => handleMarkAttendance(student._id, selectedSubject, 'absent')}
                        disabled={saving || !selectedSubject}
                        className="p-1.5 bg-red-500 text-white rounded text-xs hover:bg-red-600 transition-all disabled:opacity-50"
                      >
                        Absent
                      </button>
                      <button
                        onClick={() => handleMarkAttendance(student._id, selectedSubject, 'late')}
                        disabled={saving || !selectedSubject}
                        className="p-1.5 bg-yellow-500 text-white rounded text-xs hover:bg-yellow-600 transition-all disabled:opacity-50"
                      >
                        Late
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
