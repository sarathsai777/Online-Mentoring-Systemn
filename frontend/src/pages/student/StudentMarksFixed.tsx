import { useState, useEffect } from "react";
import { SectionCard } from "@/components/ui/SectionCard";
import { studentApi } from "@/lib/api";
import { useNavigate } from "react-router-dom";

export default function StudentMarks() {
  const [marksData, setMarksData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedSem, setSelectedSem] = useState(1);
  const navigate = useNavigate();

  useEffect(() => {
    async function loadMarks() {
      try {
        setLoading(true);
        const userStr = localStorage.getItem('user');
        if (!userStr) {
          navigate('/');
          return;
        }
        const user = JSON.parse(userStr);
        
        const marksResponse = await studentApi.getMarks(user.id);
        setMarksData(marksResponse.marks || []);
        
        // Set selected semester to the latest one
        if (marksResponse.marks && marksResponse.marks.length > 0) {
          const latestSem = Math.max(...marksResponse.marks.map((m: any) => m.semester));
          setSelectedSem(latestSem);
        }
      } catch (err) {
        console.error('Failed to load marks:', err);
        setError('Failed to load marks data');
        // Fallback to mock data if API fails
        setMarksData([
          {
            semester: 1,
            sgpa: 8.5,
            subjects: [
              { name: 'Mathematics', mid1: 35, mid2: 38, final: 85, total: 158, grade: 'A+' },
              { name: 'Physics', mid1: 32, mid2: 35, final: 78, total: 145, grade: 'A' },
              { name: 'Chemistry', mid1: 38, mid2: 40, final: 88, total: 166, grade: 'A+' },
            ]
          },
          {
            semester: 2,
            sgpa: 8.2,
            subjects: [
              { name: 'Mathematics', mid1: 36, mid2: 37, final: 82, total: 155, grade: 'A' },
              { name: 'Physics', mid1: 34, mid2: 36, final: 80, total: 150, grade: 'A' },
              { name: 'Chemistry', mid1: 35, mid2: 38, final: 85, total: 158, grade: 'A+' },
            ]
          }
        ]);
      } finally {
        setLoading(false);
      }
    }
    loadMarks();
  }, [navigate]);

  const currentSemData = marksData.find(s => s.semester === selectedSem);
  const currentStudyingSemester = marksData.length > 0 ? Math.max(...marksData.map(s => s.semester)) : null;
  const isCurrentSemester = selectedSem === currentStudyingSemester;

  if (loading) return <div className="p-8 text-center">Loading marks...</div>;
  if (error) return <div className="p-8 text-center text-red-500">{error}</div>;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Semester SGPA overview */}
      <SectionCard title="All Semester SGPA" subtitle="Academic record">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {marksData.map(sem => (
            <div key={sem.semester} onClick={() => setSelectedSem(sem.semester)}
              className={`p-4 rounded-xl border text-center cursor-pointer transition-all ${
                selectedSem === sem.semester ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
              }`}>
              <p className="text-xs text-muted-foreground mb-1">Semester {sem.semester}</p>
              <p className="text-2xl font-bold text-primary">{sem.sgpa}</p>
              <p className="text-[10px] text-muted-foreground">out of 10</p>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Selected semester marks */}
      {currentSemData && (
        <SectionCard title={`Semester ${selectedSem} — ${isCurrentSemester ? "Current (In Progress)" : "Marks Detail"}`}
          subtitle={`SGPA: ${currentSemData.sgpa}/10 · ${currentSemData.subjects.length} subjects${isCurrentSemester ? " · Final marks not yet available" : ""}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  {isCurrentSemester ? (
                    // Current semester: Mid1, Mid2, Internal (out of 30), Grade only
                    <>
                      <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">Subject</th>
                      <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">Mid 1 (/40)</th>
                      <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">Mid 2 (/40)</th>
                      <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">Internal (/30)</th>
                      <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">Grade</th>
                    </>
                  ) : (
                    // Past semesters: Mid1, Mid2, Internal, Grade
                    <>
                      <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">Subject</th>
                      <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">Mid 1 (/40)</th>
                      <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">Mid 2 (/40)</th>
                      <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">Internal (/30)</th>
                      <th className="text-left text-xs font-medium text-muted-foreground py-2 pb-3 pr-4">Grade</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {currentSemData.subjects.map(m => {
                  // Calculate internal marks out of 30: average of mid1+mid2 scaled to 30
                  const internal = Math.round(((m.mid1 + m.mid2) / 80) * 30);
                  return (
                    <tr key={m.name} className="hover:bg-muted/30">
                      <td className="py-2.5 pr-4 text-xs font-medium">{m.name}</td>
                      <td className="py-2.5 pr-4 text-xs">{m.mid1}</td>
                      <td className="py-2.5 pr-4 text-xs">{m.mid2}</td>
                      <td className="py-2.5 pr-4 text-xs">{internal}</td>
                      <td className="py-2.5">
                        <span className={`badge-${m.grade.startsWith("A") ? "success" : m.grade.startsWith("B") ? "info" : m.grade === "-" ? "neutral" : "warning"}`}>
                          {isCurrentSemester && m.grade === "-" ? "Pending" : m.grade}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {isCurrentSemester && (
            <p className="mt-4 text-xs text-muted-foreground bg-muted/50 rounded-lg p-3">
              ℹ️ This is your current semester. Only Mid 1, Mid 2, Internal marks, and Grade (if available) are shown. Final exam marks and totals will appear after the semester ends.
            </p>
          )}
        </SectionCard>
      )}
    </div>
  );
}
