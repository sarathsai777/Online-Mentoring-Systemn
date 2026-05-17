import { useState, useEffect, useCallback } from "react";
import { Search, Save, Loader2, Trash2, Plus, AlertCircle } from "lucide-react";
import { branches, semesterSubjects } from "@/lib/mockData";
import { SectionCard } from "@/components/ui/SectionCard";
import { adminApi } from "@/lib/api";
import { toast } from "sonner";

interface SubjectMark {
  subjectName: string;
  mid1: number;
  mid2: number;
  internal: number;
  total: number;
}

const MAX_MID = 40;
const MAX_INTERNAL = 30;

function calculateTotal(mid1: number, mid2: number, internal: number): number {
  const m1 = Number(mid1) || 0;
  const m2 = Number(mid2) || 0;
  const int = Number(internal) || 0;
  let total = 0.8 * (Math.max(m1, m2) / 2) + 0.2 * (Math.min(m1, m2) / 2) + int / 3;
  total = Math.max(0, Math.min(30, total));
  return Number(total.toFixed(2));
}

function validateField(
  value: string | number,
  field: "mid1" | "mid2" | "internal"
): string | null {
  if (value === "" || value === null || value === undefined) return null;
  const num = Number(value);
  if (Number.isNaN(num)) return "Must be a number";
  if (num < 0) return "Cannot be negative";
  if (field === "internal" && num > MAX_INTERNAL) return `Max ${MAX_INTERNAL}`;
  if ((field === "mid1" || field === "mid2") && num > MAX_MID) return `Max ${MAX_MID}`;
  return null;
}

interface SemesterMark {
  semester: number;
  subjects: SubjectMark[];
  sgpa: number | null;
}

interface Student {
  _id: string;
  userId?: { name: string; email?: string };
  jntuNo: string;
  branch: string;
  semester: number;
  cgpa?: number;
  marks?: SemesterMark[];
}

export default function AdminMarksManagement() {
  const [filterBranch, setFilterBranch] = useState("");
  const [filterSemester, setFilterSemester] = useState("");
  const [search, setSearch] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [marksData, setMarksData] = useState<{ marks: SemesterMark[]; cgpa: number; currentSemester: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMarks, setLoadingMarks] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingSemester, setEditingSemester] = useState<number | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newSemester, setNewSemester] = useState(1);
  const [editedSubjects, setEditedSubjects] = useState<SubjectMark[]>([]);
  const [editedSgpa, setEditedSgpa] = useState<string>("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const loadStudents = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.getStudents({
        limit: 500,
        ...(filterBranch && { branch: filterBranch }),
        ...(filterSemester && { semester: Number(filterSemester) }),
        ...(search.trim() && { search: search.trim() }),
      });
      setStudents(res?.students || []);
    } catch (err) {
      setError("Failed to load students");
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [filterBranch, filterSemester, search]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const loadMarks = useCallback(async (studentId: string) => {
    if (!studentId) return;
    try {
      setLoadingMarks(true);
      setError(null);
      const res = await adminApi.getMarks(studentId);
      setMarksData({
        marks: res?.marks || [],
        cgpa: res?.cgpa ?? 0,
        currentSemester: res?.currentSemester ?? 1,
      });
      setEditingSemester(null);
      setIsAddingNew(false);
    } catch (err) {
      setError("Failed to load marks");
      setMarksData(null);
    } finally {
      setLoadingMarks(false);
    }
  }, []);

  const handleSelectStudent = (student: Student) => {
    setSelectedStudent(student);
    loadMarks(student._id);
  };

  const currentSem = marksData?.currentSemester ?? selectedStudent?.semester ?? 1;
  const branch = selectedStudent?.branch || "CSE";

  const getSubjectsForSemester = (sem: number) => {
    const subs = semesterSubjects[branch as keyof typeof semesterSubjects]?.[sem] || [];
    return subs.map((name) => ({
      subjectName: name,
      mid1: 0,
      mid2: 0,
      internal: 0,
      total: 0,
    }));
  };

  const startEdit = (sem: number) => {
    const existing = marksData?.marks?.find((m) => m.semester === sem);
    setFieldErrors({});
    if (existing) {
      setEditedSubjects(
        existing.subjects.map((s) => ({
          ...s,
          total: calculateTotal(s.mid1 ?? 0, s.mid2 ?? 0, s.internal ?? 0),
        }))
      );
      setEditedSgpa(existing.sgpa != null ? String(existing.sgpa) : "");
    } else {
      setEditedSubjects(getSubjectsForSemester(sem));
      setEditedSgpa("");
    }
    setEditingSemester(sem);
    setIsAddingNew(false);
  };

  const startAddNew = () => {
    setFieldErrors({});
    const existingSems = new Set((marksData?.marks || []).map((m) => m.semester));
    let next = 1;
    for (let i = 1; i <= currentSem; i++) {
      if (!existingSems.has(i)) {
        next = i;
        break;
      }
      next = i + 1;
    }
    if (next > currentSem) next = currentSem;
    setNewSemester(next);
    setEditedSubjects(getSubjectsForSemester(next));
    setEditedSgpa("");
    setEditingSemester(null);
    setIsAddingNew(true);
  };

  const updateSubject = (
    idx: number,
    field: "mid1" | "mid2" | "internal",
    rawValue: string
  ) => {
    const key = `${idx}-${field}`;
    const err = validateField(rawValue, field);
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (err) next[key] = err;
      else delete next[key];
      return next;
    });

    const num = rawValue === "" ? 0 : Number(rawValue);
    const value = Number.isNaN(num) ? 0 : num;

    setEditedSubjects((prev) => {
      const next = [...prev];
      const s = { ...next[idx], [field]: value };
      s.total = calculateTotal(s.mid1 ?? 0, s.mid2 ?? 0, s.internal ?? 0);
      next[idx] = s;
      return next;
    });
  };

  const canEditSgpa = (sem: number) => sem < currentSem;

  const validateAllSubjects = (): boolean => {
    const errors: Record<string, string> = {};
    editedSubjects.forEach((s, idx) => {
      const e1 = validateField(s.mid1, "mid1");
      const e2 = validateField(s.mid2, "mid2");
      const e3 = validateField(s.internal, "internal");
      if (e1) errors[`${idx}-mid1`] = e1;
      if (e2) errors[`${idx}-mid2`] = e2;
      if (e3) errors[`${idx}-internal`] = e3;
    });
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async () => {
    if (!selectedStudent) return;
    const sem = isAddingNew ? newSemester : editingSemester;
    if (sem == null) return;

    if (sem > currentSem) {
      toast.error("Cannot add marks for future semester");
      return;
    }

    if (!validateAllSubjects()) {
      toast.error("Please fix validation errors before saving");
      return;
    }

    const sgpaVal = editedSgpa.trim() ? parseFloat(editedSgpa) : null;
    if (sgpaVal != null && (sgpaVal < 0 || sgpaVal > 10)) {
      toast.error("SGPA must be between 0 and 10");
      return;
    }

    if (!canEditSgpa(sem) && sgpaVal != null) {
      toast.error("SGPA can only be set for completed semesters");
      return;
    }

    try {
      setSaving(true);
      setError(null);
      if (isAddingNew) {
        await adminApi.postMarks(selectedStudent._id, {
          semester: sem,
          subjects: editedSubjects,
          sgpa: canEditSgpa(sem) ? sgpaVal : undefined,
        });
        toast.success("Marks added successfully");
      } else {
        await adminApi.updateMarks(selectedStudent._id, sem, {
          subjects: editedSubjects,
          sgpa: canEditSgpa(sem) ? sgpaVal : undefined,
        });
        toast.success("Marks updated successfully");
      }
      await loadMarks(selectedStudent._id);
      await loadStudents();
      setEditingSemester(null);
      setIsAddingNew(false);
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message || "Failed to save marks";
      toast.error(msg);
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (sem: number) => {
    if (!selectedStudent) return;
    if (!confirm(`Delete all marks for Semester ${sem}?`)) return;
    try {
      setSaving(true);
      setError(null);
      await adminApi.deleteMarks(selectedStudent._id, sem);
      toast.success("Semester marks deleted");
      await loadMarks(selectedStudent._id);
      await loadStudents();
      setEditingSemester(null);
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message || "Failed to delete";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const cancelEdit = () => {
    setEditingSemester(null);
    setIsAddingNew(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <SectionCard title="Marks Management" subtitle="Manage semester-wise marks for students">
        <div className="flex flex-wrap gap-3 mb-4">
          <div className="flex items-center gap-2 bg-muted rounded-lg px-3 py-2 flex-1 min-w-[200px]">
            <Search size={14} className="text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by JNTU No or Name..."
              className="bg-transparent text-sm outline-none flex-1"
            />
          </div>
          <select
            value={filterBranch}
            onChange={(e) => setFilterBranch(e.target.value)}
            className="px-3 py-2 rounded-lg border border-input bg-background text-sm"
          >
            <option value="">All Branches</option>
            {branches.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
          <select
            value={filterSemester}
            onChange={(e) => setFilterSemester(e.target.value)}
            className="px-3 py-2 rounded-lg border border-input bg-background text-sm"
          >
            <option value="">All Semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <option key={s} value={s}>Sem {s}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Student List */}
          <div className="lg:col-span-1 border rounded-lg p-3 max-h-[500px] overflow-y-auto">
            <h3 className="text-sm font-medium mb-3">Students</h3>
            {loading ? (
              <div className="flex items-center gap-2 text-muted-foreground py-8">
                <Loader2 size={16} className="animate-spin" /> Loading...
              </div>
            ) : students.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">No students found</p>
            ) : (
              <div className="space-y-1">
                {students.map((s) => (
                  <button
                    key={s._id}
                    onClick={() => handleSelectStudent(s)}
                    className={`w-full text-left p-3 rounded-lg transition-colors ${
                      selectedStudent?._id === s._id
                        ? "bg-primary/15 border border-primary/30"
                        : "hover:bg-muted"
                    }`}
                  >
                    <p className="text-sm font-medium">{s.userId?.name || "—"}</p>
                    <p className="text-xs text-muted-foreground">{s.jntuNo} · Sem {s.semester}</p>
                    <p className="text-xs text-muted-foreground">
                      CGPA: {(s.cgpa ?? 0).toFixed(2)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Panel */}
          <div className="lg:col-span-2 space-y-4">
            {!selectedStudent ? (
              <div className="border rounded-lg p-8 text-center text-muted-foreground">
                Select a student to view and manage marks
              </div>
            ) : loadingMarks ? (
              <div className="flex items-center gap-2 text-muted-foreground py-12">
                <Loader2 size={18} className="animate-spin" /> Loading marks...
              </div>
            ) : error ? (
              <div className="flex items-center gap-2 text-destructive py-4">
                <AlertCircle size={18} /> {error}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="font-medium">
                    {selectedStudent.userId?.name} — {selectedStudent.jntuNo} (Sem {currentSem})
                  </h3>
                  <p className="text-sm text-muted-foreground">CGPA: {(marksData?.cgpa ?? 0).toFixed(2)}</p>
                </div>

                {/* Add New Semester */}
                {!isAddingNew && !editingSemester && (
                  <button
                    onClick={startAddNew}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed hover:bg-muted/50 text-sm"
                  >
                    <Plus size={14} /> Add Semester Marks
                  </button>
                )}

                {/* Add New Form */}
                {isAddingNew && (
                  <div className="border rounded-lg p-4 space-y-4">
                    <div className="flex items-center gap-2">
                      <label className="text-sm">Semester:</label>
                      <select
                        value={newSemester}
                        onChange={(e) => {
                          setNewSemester(Number(e.target.value));
                          setEditedSubjects(getSubjectsForSemester(Number(e.target.value)));
                        }}
                        className="px-2 py-1 rounded border text-sm"
                      >
                        {Array.from({ length: currentSem }, (_, i) => i + 1).map((s) => (
                          <option key={s} value={s}>Sem {s}</option>
                        ))}
                      </select>
                    </div>
                    <MarksTable
                      subjects={editedSubjects}
                      onUpdate={updateSubject}
                      sgpa={editedSgpa}
                      onSgpaChange={setEditedSgpa}
                      canEditSgpa={canEditSgpa(newSemester)}
                      fieldErrors={fieldErrors}
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                      >
                        {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                        Save
                      </button>
                      <button onClick={cancelEdit} className="px-4 py-2 rounded-lg border hover:bg-muted">
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Existing semesters */}
                {(marksData?.marks || []).map((m) => (
                  <div key={m.semester} className="border rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium">Semester {m.semester}</h4>
                      <div className="flex gap-2">
                        {editingSemester !== m.semester && (
                          <>
                            <button
                              onClick={() => startEdit(m.semester)}
                              className="text-sm text-primary hover:underline"
                            >
                              Update
                            </button>
                            <button
                              onClick={() => handleDelete(m.semester)}
                              disabled={saving}
                              className="text-sm text-destructive hover:underline flex items-center gap-1"
                            >
                              <Trash2 size={12} /> Delete
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {editingSemester === m.semester ? (
                      <>
                        <MarksTable
                          subjects={editedSubjects}
                          onUpdate={updateSubject}
                          sgpa={editedSgpa}
                          onSgpaChange={setEditedSgpa}
                          canEditSgpa={canEditSgpa(m.semester)}
                          fieldErrors={fieldErrors}
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={handleSave}
                            disabled={saving}
                            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground"
                          >
                            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                            Update
                          </button>
                          <button onClick={cancelEdit} className="px-4 py-2 rounded-lg border">
                            Cancel
                          </button>
                        </div>
                      </>
                    ) : (
                      <MarksTableReadOnly subjects={m.subjects} sgpa={m.sgpa} />
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </SectionCard>
    </div>
  );
}

function MarksTable({
  subjects,
  onUpdate,
  sgpa,
  onSgpaChange,
  canEditSgpa,
  fieldErrors = {},
}: {
  subjects: SubjectMark[];
  onUpdate: (idx: number, field: "mid1" | "mid2" | "internal", rawValue: string) => void;
  sgpa: string;
  onSgpaChange: (v: string) => void;
  canEditSgpa: boolean;
  fieldErrors?: Record<string, string>;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b">
            <th className="text-left py-2 pr-4">Subject</th>
            <th className="text-left py-2 pr-4">Mid 1 (0-40)</th>
            <th className="text-left py-2 pr-4">Mid 2 (0-40)</th>
            <th className="text-left py-2 pr-4">Internal (0-30)</th>
            <th className="text-left py-2 pr-4">Total</th>
          </tr>
        </thead>
        <tbody>
          {subjects.map((s, i) => (
            <tr key={i} className="border-b align-top">
              <td className="py-2 pr-4">{s.subjectName}</td>
              <td className="py-2 pr-4">
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={s.mid1 === 0 ? "" : s.mid1}
                  onChange={(e) => onUpdate(i, "mid1", e.target.value)}
                  className={`w-16 px-2 py-1 rounded border text-sm ${fieldErrors[`${i}-mid1`] ? "border-destructive" : ""}`}
                />
                {fieldErrors[`${i}-mid1`] && (
                  <p className="text-xs text-destructive mt-0.5">{fieldErrors[`${i}-mid1`]}</p>
                )}
              </td>
              <td className="py-2 pr-4">
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={s.mid2 === 0 ? "" : s.mid2}
                  onChange={(e) => onUpdate(i, "mid2", e.target.value)}
                  className={`w-16 px-2 py-1 rounded border text-sm ${fieldErrors[`${i}-mid2`] ? "border-destructive" : ""}`}
                />
                {fieldErrors[`${i}-mid2`] && (
                  <p className="text-xs text-destructive mt-0.5">{fieldErrors[`${i}-mid2`]}</p>
                )}
              </td>
              <td className="py-2 pr-4">
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={s.internal === 0 ? "" : s.internal}
                  onChange={(e) => onUpdate(i, "internal", e.target.value)}
                  className={`w-16 px-2 py-1 rounded border text-sm ${fieldErrors[`${i}-internal`] ? "border-destructive" : ""}`}
                />
                {fieldErrors[`${i}-internal`] && (
                  <p className="text-xs text-destructive mt-0.5">{fieldErrors[`${i}-internal`]}</p>
                )}
              </td>
              <td className="py-2 pr-4 font-medium">{s.total.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex items-center gap-3 mt-3">
        <label className="text-sm">SGPA:</label>
        <input
          type="number"
          step="0.01"
          min={0}
          max={10}
          value={sgpa}
          onChange={(e) => onSgpaChange(e.target.value)}
          disabled={!canEditSgpa}
          placeholder={canEditSgpa ? "Enter SGPA" : "— (current sem)"}
          className="w-24 px-2 py-1 rounded border text-sm disabled:opacity-50 disabled:bg-muted"
        />
      </div>
    </div>
  );
}

function MarksTableReadOnly({ subjects, sgpa }: { subjects: SubjectMark[]; sgpa: number | null }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b">
            <th className="text-left py-2 pr-4">Subject</th>
            <th className="text-left py-2 pr-4">Mid 1</th>
            <th className="text-left py-2 pr-4">Mid 2</th>
            <th className="text-left py-2 pr-4">Internal</th>
            <th className="text-left py-2 pr-4">Total</th>
          </tr>
        </thead>
        <tbody>
          {subjects.map((s, i) => (
            <tr key={i} className="border-b">
              <td className="py-2 pr-4">{s.subjectName}</td>
              <td className="py-2 pr-4">{s.mid1 ?? 0}</td>
              <td className="py-2 pr-4">{s.mid2 ?? 0}</td>
              <td className="py-2 pr-4">{s.internal ?? 0}</td>
              <td className="py-2 pr-4 font-medium">{(s.total ?? 0).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm mt-2">SGPA: {sgpa != null ? sgpa.toFixed(2) : "—"}</p>
    </div>
  );
}
