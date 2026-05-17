import { useState, useEffect } from "react";
import { Search, Plus, Edit2, Trash2, X, ChevronDown, ChevronRight } from "lucide-react";
import { branches } from "@/lib/mockData";
import { SectionCard } from "@/components/ui/SectionCard";
import { AttendanceBadge } from "@/components/ui/StatusBadge";
import { adminApi } from "@/lib/api";

type Tab = "students" | "mentors";

export default function UserManagement() {
  const [activeTab, setActiveTab] = useState<Tab>("students");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [formRole, setFormRole] = useState<"student" | "mentor">("student");
  const [expandedMentor, setExpandedMentor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  
  // Real data from backend
  const [students, setStudents] = useState<any[]>([]);
  const [mentors, setMentors] = useState<any[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  // Fetch data from backend
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      console.log('Fetching data...');
      setDataLoading(true);
      const [studentsData, mentorsData] = await Promise.all([
        adminApi.getStudents(),
        adminApi.getMentors()
      ]);
      console.log('Students data:', studentsData);
      console.log('Mentors data:', mentorsData);
      setStudents(studentsData.students || []);
      setMentors(mentorsData.mentors || []);
      console.log('Data loaded successfully');
    } catch (err) {
      console.error('Failed to fetch data:', err);
      setError('Failed to load user data');
    } finally {
      setDataLoading(false);
    }
  };

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    jntuNo: "",
    year: "",
    semester: "",
    branch: "",
    department: "",
    parentEmail: "",
    mentorId: ""
  });

  // Handle form input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      if (formRole === "student" && formData.parentEmail.trim()) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(formData.parentEmail.trim())) {
          setError("Please enter a valid parent email address.");
          setLoading(false);
          return;
        }
      }

      if (isEditing && editId) {
        if (formRole === "student") {
          await adminApi.updateUser(editId, {
            name: formData.name,
            email: formData.email,
            branch: formData.branch,
            semester: parseInt(formData.semester),
            jntuNo: formData.jntuNo,
            parentEmail: formData.parentEmail,
            mentorId: formData.mentorId || null
          });
        } else {
          await adminApi.updateUser(editId, {
            name: formData.name,
            email: formData.email,
            department: formData.department,
            branch: formData.branch
          });
        }
        setSuccess(`${formRole === "student" ? "Student" : "Mentor"} updated successfully!`);
      } else {
        if (formRole === "student") {
          await adminApi.createStudent({
            name: formData.name,
            email: formData.email,
            password: formData.password,
            jntuNo: formData.jntuNo,
            branch: formData.branch,
            semester: parseInt(formData.semester),
            section: "A",
            parentEmail: formData.parentEmail,
            mentorId: formData.mentorId || undefined
          });
        } else {
          await adminApi.createMentor({
            name: formData.name,
            email: formData.email,
            password: formData.password,
            department: formData.department,
            branch: formData.branch,
            designation: "Professor",
            experience: 5
          });
        }
        setSuccess(`${formRole === "student" ? "Student" : "Mentor"} created successfully!`);
      }

      // Reset form
      setFormData({
        name: "",
        email: "",
        password: "",
        jntuNo: "",
        year: "",
        semester: "",
        branch: "",
        department: "",
        parentEmail: "",
        mentorId: ""
      });
      setIsEditing(false);
      setEditId(null);
      
      // Close form after 2 seconds
      setTimeout(() => {
        setShowForm(false);
        setSuccess("");
        fetchData(); // Refresh data instead of full reload
      }, 1500);

    } catch (err: any) {
      setError(err.message || `Failed to ${isEditing ? 'update' : 'create'} ${formRole}`);
    } finally {
      setLoading(false);
    }
  };

  const handleEditStudent = (student: any) => {
    setFormRole("student");
    setFormData({
      name: student.userId.name,
      email: student.userId.email,
      password: "", // Don't show password
      jntuNo: student.jntuNo,
      year: student.year?.toString() || "",
      semester: student.semester?.toString() || "",
      branch: student.branch,
      department: "",
      parentEmail: student.parentEmail || "",
      mentorId: student.mentorId?._id || student.mentorId || ""
    });
    setIsEditing(true);
    setEditId(student.userId._id);
    setShowForm(true);
  };

  const handleEditMentor = (mentor: any) => {
    setFormRole("mentor");
    setFormData({
      name: mentor.userId.name,
      email: mentor.userId.email,
      password: "",
      jntuNo: "",
      year: "",
      semester: "",
      branch: mentor.branch || "",
      department: mentor.department,
      parentEmail: "",
      mentorId: ""
    });
    setIsEditing(true);
    setEditId(mentor.userId._id);
    setShowForm(true);
  };

  const handleDeleteUser = async (userId: string, role: string) => {
    if (!confirm(`Are you sure you want to delete this ${role}?`)) return;
    
    try {
      setDataLoading(true);
      await adminApi.deleteUser(userId);
      setSuccess(`${role.charAt(0).toUpperCase() + role.slice(1)} deleted successfully!`);
      setTimeout(() => setSuccess(""), 3000);
      fetchData();
    } catch (err: any) {
      setError(err.message || `Failed to delete ${role}`);
      setTimeout(() => setError(""), 3000);
    } finally {
      setDataLoading(false);
    }
  };

  const filteredStudents = students.filter(s => {
    if (!s || !s.userId || !s.userId.name) return false;
    return s.userId.name?.toLowerCase()?.includes(search.toLowerCase()) ||
      s.userId.email?.toLowerCase()?.includes(search.toLowerCase()) ||
      s.jntuNo?.toLowerCase()?.includes(search.toLowerCase()) ||
      s.branch?.toLowerCase()?.includes(search.toLowerCase());
  });

  const filteredMentors = mentors.filter(m => {
    if (!m || !m.userId || !m.userId.name) return false;
    return m.userId.name?.toLowerCase()?.includes(search.toLowerCase()) ||
      m.userId.email?.toLowerCase()?.includes(search.toLowerCase()) ||
      m.branch?.toLowerCase()?.includes(search.toLowerCase());
  });

  // Group mentor's students by year and semester
  const getMentorStudentsGrouped = (mentorId: string) => {
    // Ensure we're comparing the correct ID format
    const studentsList = students.filter(s => {
      const studentMentorId = s.mentorId?._id || s.mentorId;
      return studentMentorId === mentorId;
    });
    
    const groups: Record<string, typeof studentsList> = {};
    studentsList.forEach(s => {
      const key = `Year ${s.year || 'N/A'} · Sem ${s.semester || 'N/A'}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(s);
    });
    return groups;
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Add user form modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border shadow-card-hover w-full max-w-lg animate-fade-in max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="font-semibold">{isEditing ? 'Edit' : 'Add New'} {formRole === "student" ? "Student" : "Mentor"}</h2>
              <button onClick={() => { setShowForm(false); setIsEditing(false); setEditId(null); }} className="p-1.5 hover:bg-muted rounded-lg"><X size={16} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">
                  {error}
                </div>
              )}
              {success && (
                <div className="bg-green-50 border border-green-200 text-green-700 px-3 py-2 rounded-lg text-sm">
                  {success}
                </div>
              )}
              
              {!isEditing && (
                <div className="flex gap-2 mb-4">
                  {(["student", "mentor"] as const).map(r => (
                    <button key={r} onClick={() => { setFormRole(r); setError(""); setSuccess(""); }}
                      className={`flex-1 py-2 rounded-lg text-sm font-medium capitalize transition-all ${formRole === r ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                      {r}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Full Name</label>
                <input 
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="Enter full name" 
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30" 
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Email Address</label>
                <input 
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="Enter email" 
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30" 
                />
              </div>

              {formRole === "student" ? (
                <>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1.5">JNTU No</label>
                    <input 
                      name="jntuNo"
                      value={formData.jntuNo}
                      onChange={handleInputChange}
                      placeholder="e.g. 20B01A0501" 
                      className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30" 
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1.5">Year</label>
                      <select 
                        name="year"
                        value={formData.year}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30"
                      >
                        <option value="">Select Year</option>
                        {[1,2,3,4].map(y => <option key={y} value={y}>{y}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted-foreground mb-1.5">Semester</label>
                      <select 
                        name="semester"
                        value={formData.semester}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30"
                      >
                        <option value="">Select Semester</option>
                        {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1.5">Branch</label>
                    <select 
                      name="branch"
                      value={formData.branch}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      <option value="">Select Branch</option>
                      {branches.map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1.5">Parent Email</label>
                    <input 
                      name="parentEmail"
                      value={formData.parentEmail}
                      onChange={handleInputChange}
                      placeholder="parent@example.com" 
                      className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30" 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1.5">Mentor <span className="text-muted-foreground">(optional)</span></label>
                    <select 
                      name="mentorId"
                      value={formData.mentorId}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      <option value="">No mentor assigned</option>
                      {mentors.filter(m => m.isActive).map(m => (
                        <option key={m._id} value={m._id}>{m.userId.name} ({m.branch})</option>
                      ))}
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1.5">Department</label>
                    <input 
                      name="department"
                      value={formData.department}
                      onChange={handleInputChange}
                      placeholder="e.g. Computer Science" 
                      className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30" 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1.5">Branch</label>
                    <select 
                      name="branch"
                      value={formData.branch}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      <option value="">Select Branch</option>
                      {branches.map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </div>
                </>
              )}

              {!isEditing && (
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1.5">Password</label>
                  <input 
                    name="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    type="password"
                    placeholder="Set initial password" 
                    className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30" 
                  />
                </div>
              )}
              <button 
                onClick={handleSubmit}
                disabled={loading}
                className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (isEditing ? "Updating..." : "Creating...") : (isEditing ? "Update Account" : "Create Account")}
              </button>
            </form>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          {(["students", "mentors"] as Tab[]).map(tab => (
            <button key={tab} onClick={() => { setActiveTab(tab); setSearch(""); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all ${
                activeTab === tab ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
              }`}>
              {tab}
            </button>
          ))}
        </div>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-2 bg-primary text-primary-foreground rounded-lg px-4 py-2 text-sm font-medium hover:bg-primary/90 transition-all">
          <Plus size={16} />
          Add User
        </button>
      </div>

      <SectionCard
        title={activeTab === "students" ? "All Students" : "All Mentors"}
        subtitle={activeTab === "students" ? `${filteredStudents.length} students` : `${filteredMentors.length} mentors`}
        action={
          <div className="flex items-center gap-2 bg-muted rounded-lg px-3 py-1.5">
            <Search size={13} className="text-muted-foreground" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, JNTU No, branch..."
              className="bg-transparent text-xs outline-none w-48 text-foreground placeholder:text-muted-foreground" />
          </div>
        }
      >
        {dataLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="text-sm text-muted-foreground">Loading user data...</div>
          </div>
        ) : (
        <div className="overflow-x-auto">
          {activeTab === "students" ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  {["Student", "JNTU No", "Branch", "Year", "Sem", "Parent Email", "Mentor", "CGPA", "Attendance", "Actions"].map(h => (
                    <th key={h} className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredStudents.map(s => (
                  <tr key={s._id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-primary text-[11px] font-bold">
                          {s.userId.name.split(" ").map(n => n[0]).join("")}
                        </div>
                        <div>
                          <span className="font-medium whitespace-nowrap">{s.userId.name}</span>
                          <p className="text-[11px] text-muted-foreground">{s.userId.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs">{s.jntuNo}</td>
                    <td className="py-3 pr-4"><span className="badge-info">{s.branch}</span></td>
                    <td className="py-3 pr-4">{s.semester ? Math.ceil(s.semester / 2) : "—"}</td>
                    <td className="py-3 pr-4">{s.semester || "-"}</td>
                    <td className="py-3 pr-4 text-xs text-muted-foreground">{s.parentEmail || "—"}</td>
                    <td className="py-3 pr-4 text-muted-foreground whitespace-nowrap text-xs">
                      {(() => {
                        const mentorObj = s.mentorId;
                        if (!mentorObj) return "—";
                        
                        // Check if mentor name is in the populated object
                        if (mentorObj.userId?.name) return mentorObj.userId.name;
                        
                        // Fallback: search in mentors list
                        const mentorId = mentorObj._id || mentorObj;
                        const mentorMatch = mentors.find(m => m._id === mentorId);
                        return mentorMatch?.userId?.name || "—";
                      })()}
                    </td>
                    <td className="py-3 pr-4 font-semibold">{s.cgpa || "-"}/10</td>
                    <td className="py-3 pr-4"><AttendanceBadge percentage={s.attendancePercentage || 0} size="sm" /></td>
                    <td className="py-3">
                      <div className="flex gap-1">
                        <button onClick={() => handleEditStudent(s)} className="p-1.5 hover:bg-muted rounded-md text-muted-foreground hover:text-foreground"><Edit2 size={13} /></button>
                        <button onClick={() => handleDeleteUser(s.userId._id, "student")} className="p-1.5 hover:bg-destructive/10 rounded-md text-muted-foreground hover:text-destructive"><Trash2 size={13} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="space-y-3">
              {filteredMentors.map(m => {
                const grouped = getMentorStudentsGrouped(m._id);
                const isExpanded = expandedMentor === m._id;
                return (
                  <div key={m._id} className="border border-border rounded-lg overflow-hidden">
                    <div onClick={() => setExpandedMentor(isExpanded ? null : m._id)}
                      className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        <div className="w-8 h-8 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-600 text-[11px] font-bold">
                          {m.userId.name.split(" ").map(n => n[0]).join("").slice(0, 2)}
                        </div>
                        <div>
                          <span className="font-medium text-sm">{m.userId.name}</span>
                          <p className="text-[11px] text-muted-foreground">{m.userId.email}</p>
                          <p className="text-[10px] text-muted-foreground">{m.branch} · {m.department}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground">
                          {(() => {
                            const count = students.filter(s => {
                              const studentMentorId = s.mentorId?._id || s.mentorId;
                              return studentMentorId === m._id;
                            }).length;
                            return `${count} students`;
                          })()}
                        </span>
                        <span className={`badge-${m.isActive ? "success" : "neutral"}`}>{m.isActive ? "active" : "inactive"}</span>
                        <div className="flex gap-1">
                          <button onClick={e => { e.stopPropagation(); handleEditMentor(m); }} className="p-1.5 hover:bg-muted rounded-md text-muted-foreground hover:text-foreground"><Edit2 size={13} /></button>
                          <button onClick={e => { e.stopPropagation(); handleDeleteUser(m.userId._id, "mentor"); }} className="p-1.5 hover:bg-destructive/10 rounded-md text-muted-foreground hover:text-destructive"><Trash2 size={13} /></button>
                        </div>
                      </div>
                    </div>
                    {isExpanded && Object.keys(grouped).length > 0 && (
                      <div className="border-t border-border bg-muted/20 p-4 space-y-3">
                        {Object.entries(grouped).map(([groupLabel, students]) => (
                          <div key={groupLabel}>
                            <p className="text-xs font-medium text-muted-foreground mb-2">{groupLabel}</p>
                            <div className="space-y-2">
                              {students.map(s => (
                                <div key={s._id} className="flex items-center gap-3 p-2 bg-background rounded-lg">
                                  <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-primary text-[10px] font-bold">
                                    {s.userId.name.split(" ").map(n => n[0]).join("")}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs font-medium truncate">{s.userId.name}</p>
                                    <p className="text-[10px] text-muted-foreground">{s.jntuNo} · {s.branch}</p>
                                  </div>
                                  <span className="text-xs font-semibold">{s.cgpa || "-"}/10</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        )}
      </SectionCard>
    </div>
  );
}
