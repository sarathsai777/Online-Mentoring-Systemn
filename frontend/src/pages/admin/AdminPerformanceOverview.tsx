import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Users, BarChart2, Loader2 } from "lucide-react";
import { adminApi } from "@/lib/api";

interface MentorCard {
  mentorId: string;
  mentorName: string;
  department: string;
  semester: number;
  studentCount: number;
  avgCGPA: number;
}

export default function AdminPerformanceOverview() {
  const navigate = useNavigate();
  const [mentors, setMentors] = useState<MentorCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    adminApi
      .getPerformanceMentors()
      .then((res) => {
        if (!cancelled) setMentors(res.mentors || []);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e.message || "Failed to load mentor groups");
          setMentors([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-muted-foreground">
          <Loader2 className="h-10 w-10 animate-spin" />
          <p className="text-sm">Loading mentor groups…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-destructive">
        <p className="font-medium">Error loading mentor groups</p>
        <p className="mt-1 text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <h2 className="text-lg font-semibold">Performance Analytics — Mentor Groups</h2>

      {mentors.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center text-muted-foreground">
          No mentor groups with students found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {mentors.map((m) => (
            <button
              key={m.mentorId}
              type="button"
              onClick={() => navigate(`/admin/performance/${m.mentorId}`)}
              className="group flex flex-col items-stretch text-left bg-card border border-border rounded-xl p-5 hover:shadow-card-hover hover:border-primary/30 transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                  <Users size={18} />
                </div>
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-muted text-muted-foreground">
                  {m.studentCount} student{m.studentCount !== 1 ? "s" : ""}
                </span>
              </div>
              <h3 className="font-semibold text-sm mb-1">{m.mentorName}</h3>
              <p className="text-xs text-muted-foreground mb-2">
                {m.department} · Semester {m.semester}
              </p>
              <div className="flex items-center justify-between pt-3 border-t border-border">
                <div>
                  <p className="text-[11px] text-muted-foreground">Avg CGPA</p>
                  <p className="text-lg font-bold text-primary">
                    {m.avgCGPA}
                    <span className="text-xs text-muted-foreground font-normal">/10</span>
                  </p>
                </div>
                <BarChart2
                  size={16}
                  className="text-muted-foreground group-hover:text-primary transition-colors"
                />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
