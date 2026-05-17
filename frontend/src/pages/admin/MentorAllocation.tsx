import { useState, useEffect } from "react";
import { Search, Save, CheckCircle, AlertCircle, Trash2, Users, UserCheck } from "lucide-react";
import { branches } from "@/lib/mockData";
import { SectionCard } from "@/components/ui/SectionCard";
import { AttendanceBadge } from "@/components/ui/StatusBadge";
import { adminApi, mentorApi } from "@/lib/api";

export default function MentorAllocation() {
  const [selectedMentor, setSelectedMentor] = useState("");
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [searchMentor, setSearchMentor] = useState("");
  const [searchStudent, setSearchStudent] = useState("");
  const [filterBranch, setFilterBranch] = useState("");
  const [filterSemester, setFilterSemester] = useState("");
  const [mentorFilterBranch, setMentorFilterBranch] = useState("");
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [mentors, setMentors] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        console.log('Loading allocation data...');
        const [mentorRes, studentRes] = await Promise.all([
          adminApi.getMentors(),
          adminApi.getStudents()
        ]);
        
        console.log('Mentors response:', mentorRes);
        console.log('Students response:', studentRes);
        
        setMentors(mentorRes.mentors || []);
        setStudents(studentRes.students || []);
      } catch (err) {
        console.error('Failed to load allocation data:', err);
        setError('Failed to load data');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Mentors: filter by name/department only, NO semester filter
  const filteredMentors = mentors.filter(m =>
    (m.userId?.name?.toLowerCase().includes(searchMentor.toLowerCase()) ||
    m.department?.toLowerCase().includes(searchMentor.toLowerCase())) &&
    (!mentorFilterBranch || m.department === mentorFilterBranch)
  );

  // Students: filter by branch + semester + search (name or JNTU No)
  const filteredStudents = students.filter(s =>
    (s.userId?.name?.toLowerCase().includes(searchStudent.toLowerCase()) ||
    s.jntuNo?.toLowerCase().includes(searchStudent.toLowerCase())) &&
    (!filterBranch || s.branch === filterBranch) &&
    (!filterSemester || s.semester === Number(filterSemester))
  );

  const toggleStudent = (id: string) => {
    // Only allow selection if mentor is selected first
    if (!selectedMentor) {
      setError('Please select a mentor first before selecting students');
      setTimeout(() => setError(""), 3000);
      return;
    }
    
    setSelectedStudents(prev =>
      prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    if (!selectedMentor) {
      setError('Please select a mentor before saving allocations');
      return;
    }

    if (selectedStudents.length === 0) {
      setError('Please select at least one student to allocate');
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");
      
      console.log('Saving allocations...');
      console.log('Selected mentor:', selectedMentor);
      console.log('Selected students:', selectedStudents);

      // Update mentor assignments for selected students
      for (const studentId of selectedStudents) {
        console.log(`Assigning mentor ${selectedMentor} to student ${studentId}`);
        
        // Use the dedicated assignMentor endpoint
        const response = await adminApi.assignMentor(studentId, selectedMentor);
        
        console.log('Assignment response:', response);
      }
      
      setSaved(true);
      setSuccess(`Successfully allocated ${selectedStudents.length} students to mentor`);
      setTimeout(() => setSaved(false), 2000);
      setTimeout(() => setSuccess(""), 3000);
      setSelectedStudents([]);
      
      // Refresh data to show updated assignments
      console.log('Refreshing data...');
      const [mentorRes, studentRes] = await Promise.all([
        adminApi.getMentors(),
        adminApi.getStudents()
      ]);
      setMentors(mentorRes.mentors || []);
      setStudents(studentRes.students || []);
      
    } catch (err) {
      console.error('Failed to save allocations:', err);
      setError('Failed to save allocations: ' + (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    if (!confirm('Are you sure you want to delete this student? This action cannot be undone.')) {
      return;
    }

    try {
      setDeleting(true);
      setError("");
      setSuccess("");
      
      console.log('Deleting student:', studentId);
      
      // Delete the student using the student-specific endpoint
      await adminApi.deleteStudent(studentId);
      
      setSuccess('Student deleted successfully');
      setTimeout(() => setSuccess(""), 3000);
      
      // Refresh data
      const [mentorRes, studentRes] = await Promise.all([
        adminApi.getMentors(),
        adminApi.getStudents()
      ]);
      setMentors(mentorRes.mentors || []);
      setStudents(studentRes.students || []);
      
    } catch (err) {
      console.error('Failed to delete student:', err);
      setError('Failed to delete student: ' + (err as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <div className="p-8 text-center">Loading allocation data...</div>;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Error and Success Messages */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-3">
          <AlertCircle className="text-red-500" size={20} />
          <span className="text-red-700">{error}</span>
        </div>
      )}
      
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-3">
          <CheckCircle className="text-green-500" size={20} />
          <span className="text-green-700">{success}</span>
        </div>
      )}

      {/* Step 1: Select Mentor */}
      <SectionCard title="Step 1: Select Mentor" subtitle="Choose a mentor to allocate students to">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Mentor Branch</label>
            <select value={mentorFilterBranch} onChange={e => setMentorFilterBranch(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30">
              <option value="">All Branches</option>
              {branches.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Search Mentors</label>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-3 text-muted-foreground" />
              <input
                value={searchMentor}
                onChange={e => setSearchMentor(e.target.value)}
                placeholder="Search mentors by name or branch..."
                className="w-full pl-10 pr-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredMentors.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">No mentors found</div>
          ) : (
            filteredMentors.map(m => (
              <div
                key={m._id}
                onClick={() => setSelectedMentor(m._id)}
                className={`p-4 rounded-lg border cursor-pointer transition-all ${
                  selectedMentor === m._id
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-muted/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-600 text-sm font-bold">
                      {m.userId?.name?.split(" ").map(n => n[0]).join("") || 'M'}
                    </div>
                    <div>
                      <p className="font-medium">{m.userId?.name || 'Unknown'}</p>
                      <p className="text-xs text-muted-foreground">{m.department} · {m.designation}</p>
                      <p className="text-xs text-muted-foreground">{m.currentStudents || 0} students assigned</p>
                    </div>
                  </div>
                  {selectedMentor === m._id && <CheckCircle size={24} className="text-primary" />}
                </div>
              </div>
            ))
          )}
        </div>
      </SectionCard>

      {/* Step 2: Filter and Select Students */}
      <SectionCard 
        title="Step 2: Select Students" 
        subtitle={`${selectedMentor ? 'Select students to allocate to the chosen mentor' : 'Please select a mentor first'}`}
        action={
          selectedStudents.length > 0 && (
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 bg-primary text-primary-foreground rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-primary/90 transition-all disabled:opacity-50"
            >
              <Save size={16} />
              {saving ? "Saving..." : saved ? "Saved!" : `Allocate ${selectedStudents.length} Students`}
            </button>
          )
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Student Branch</label>
            <select value={filterBranch} onChange={e => setFilterBranch(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30">
              <option value="">All Branches</option>
              {branches.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Student Semester</label>
            <select value={filterSemester} onChange={e => setFilterSemester(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30">
              <option value="">All Semesters</option>
              {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Search Students</label>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-3 text-muted-foreground" />
              <input
                value={searchStudent}
                onChange={e => setSearchStudent(e.target.value)}
                placeholder="Search by name or JNTU No..."
                className="w-full pl-10 pr-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
        </div>

        <div className="space-y-2 max-h-96 overflow-y-auto">
          {filteredStudents.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">No students found</div>
          ) : (
            filteredStudents.map(s => (
              <div
                key={s._id}
                className={`p-4 rounded-lg border transition-all ${
                  !selectedMentor
                    ? "border-border bg-muted/30 cursor-not-allowed"
                    : selectedStudents.includes(s._id)
                    ? "border-primary bg-primary/5 cursor-pointer"
                    : "border-border hover:bg-muted/50 cursor-pointer"
                }`}
                onClick={() => toggleStudent(s._id)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary text-sm font-bold">
                      {s.userId?.name?.split(" ").map(n => n[0]).join("") || 'S'}
                    </div>
                    <div>
                      <p className="font-medium">{s.userId?.name || 'Unknown'}</p>
                      <p className="text-xs text-muted-foreground">{s.jntuNo || 'N/A'}</p>
                      <p className="text-xs text-muted-foreground">{s.branch || 'N/A'} · Sem {s.semester || 'N/A'}</p>
                      <p className="text-xs text-muted-foreground">
                        Current Mentor: {(() => {
                          if (!s.mentorId) return "Not assigned";
                          
                          // Try direct populated data first (from mentorId.userId.name)
                          if (s.mentorId.userId?.name) {
                            return s.mentorId.userId.name;
                          }
                          
                          // Fallback: find mentor in the mentors array
                          const mentorMatch = mentors.find(m => {
                            const mentorId = s.mentorId._id || s.mentorId;
                            return m._id === mentorId;
                          });
                          
                          return mentorMatch?.userId?.name || 'Unknown';
                        })()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <AttendanceBadge percentage={s.attendancePercentage || 0} size="sm" />
                    <span className="text-xs text-muted-foreground">CGPA: {s.cgpa || "-"}</span>
                    {selectedStudents.includes(s._id) && <CheckCircle size={16} className="text-primary" />}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteStudent(s._id);
                      }}
                      disabled={deleting}
                      className="p-1.5 text-red-500 hover:bg-red-50 rounded transition-all disabled:opacity-50"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </SectionCard>

      {/* Selected Mentor Info */}
      {selectedMentor && (
        <SectionCard title="Selected Mentor Details">
          {(() => {
            const mentor = mentors.find(m => m._id === selectedMentor);
            if (!mentor) return null;
            
            return (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-600 text-xl font-bold">
                    {mentor.userId?.name?.split(" ").map(n => n[0]).join("") || 'M'}
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">{mentor.userId?.name || 'Unknown'}</h3>
                    <p className="text-sm text-muted-foreground">{mentor.userId?.email || 'N/A'}</p>
                    <p className="text-sm text-muted-foreground">{mentor.department} · {mentor.designation}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-muted/50 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground">Department</p>
                    <p className="font-medium">{mentor.department || 'N/A'}</p>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground">Designation</p>
                    <p className="font-medium">{mentor.designation || 'N/A'}</p>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground">Current Students</p>
                    <p className="font-medium">{mentor.currentStudents || 0}</p>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground">Max Students</p>
                    <p className="font-medium">{mentor.maxStudents || 30}</p>
                  </div>
                </div>

                <div className="mt-6">
                  <h4 className="text-sm font-semibold mb-3">Assigned Students</h4>
                  <div className="space-y-2">
                    {students.filter(s => (s.mentorId?._id || s.mentorId) === selectedMentor).length === 0 ? (
                      <p className="text-xs text-muted-foreground italic">No students assigned to this mentor yet.</p>
                    ) : (
                      students.filter(s => (s.mentorId?._id || s.mentorId) === selectedMentor).map(s => (
                        <div key={s._id} className="flex items-center justify-between p-2.5 bg-background border border-border rounded-lg">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-[10px] font-bold">
                              {s.userId?.name?.split(" ").map((n: any) => n[0]).join("") || 'S'}
                            </div>
                            <div>
                              <p className="text-xs font-medium">{s.userId?.name || 'Unknown'}</p>
                              <p className="text-[10px] text-muted-foreground">{s.jntuNo} · {s.branch} · Sem {s.semester}</p>
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              if(confirm(`Remove ${s.userId?.name} from this mentor?`)) {
                                adminApi.assignMentor(s._id, "").then(() => {
                                  // Refresh data
                                  adminApi.getMentors().then(mRes => setMentors(mRes.mentors || []));
                                  adminApi.getStudents().then(sRes => setStudents(sRes.students || []));
                                });
                              }
                            }}
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-md transition-colors"
                            title="Remove from mentor"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </SectionCard>
      )}

      {/* Statistics */}
      <SectionCard title="Allocation Statistics">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-center gap-3">
              <Users className="text-blue-500" size={24} />
              <div>
                <p className="text-sm text-muted-foreground">Total Mentors</p>
                <p className="text-2xl font-bold text-blue-700">{mentors.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex items-center gap-3">
              <UserCheck className="text-green-500" size={24} />
              <div>
                <p className="text-sm text-muted-foreground">Total Students</p>
                <p className="text-2xl font-bold text-green-700">{students.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
            <div className="flex items-center gap-3">
              <CheckCircle className="text-purple-500" size={24} />
              <div>
                <p className="text-sm text-muted-foreground">Allocated Students</p>
                <p className="text-2xl font-bold text-purple-700">
                  {students.filter(s => s.mentorId).length}
                </p>
              </div>
            </div>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
