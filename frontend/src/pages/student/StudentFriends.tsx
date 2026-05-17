import { useEffect, useState, useCallback } from "react";
import { branches } from "@/lib/mockData";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatusDot } from "@/components/ui/StatusBadge";
import { Search, UserPlus, MessageCircle, UserCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { studentApi } from "@/lib/api";

type RequestStatus = "none" | "pending" | "accepted";

interface Friend {
  id: string;
  name: string;
  email?: string;
  jntuNo?: string;
  branch?: string;
  semester?: number | null;
}

interface StudentSuggestion {
  userId: string;
  studentId: string;
  name: string;
  email?: string;
  jntuNo?: string;
  branch?: string;
  semester?: number | null;
}

export default function StudentFriends() {
  const [search, setSearch] = useState("");
  const [filterBranch, setFilterBranch] = useState("");
  const [filterSemester, setFilterSemester] = useState("");
  const [requestStatus, setRequestStatus] = useState<Record<string, RequestStatus>>({});
  const [friends, setFriends] = useState<Friend[]>([]);
  const [suggestions, setSuggestions] = useState<StudentSuggestion[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(true);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const navigate = useNavigate();

  const fetchStatuses = useCallback(async (userIds: string[]) => {
    if (userIds.length === 0) return;
    const results = await Promise.all(
      userIds.map(async (id) => {
        try {
          const res = await studentApi.getFriendRequestStatus(id);
          return { id, status: (res?.status || "none") as RequestStatus };
        } catch {
          return { id, status: "none" as RequestStatus };
        }
      })
    );
    setRequestStatus((prev) => {
      const next = { ...prev };
      results.forEach(({ id, status }) => {
        next[id] = status;
      });
      return next;
    });
  }, []);

  // Load friends on mount
  useEffect(() => {
    async function loadFriends() {
      try {
        setLoadingFriends(true);
        const res = await studentApi.getFriends();
        setFriends(res.friends || []);
      } catch (err) {
        console.error("Failed to load friends", err);
      } finally {
        setLoadingFriends(false);
      }
    }
    loadFriends();
  }, []);

  // Load suggestions when filters/search change
  useEffect(() => {
    async function loadSuggestions() {
      try {
        setLoadingSuggestions(true);
        const res = await studentApi.searchStudents(search, filterBranch || undefined, filterSemester || undefined);
        const students: StudentSuggestion[] = res.students || [];
        const friendIds = new Set(friends.map((f) => f.id));
        const filtered = students.filter((s) => !friendIds.has(s.userId)).slice(0, 8);
        setSuggestions(filtered);
        fetchStatuses(filtered.map((s) => s.userId));
      } catch (err) {
        console.error("Failed to search students", err);
        setSuggestions([]);
      } finally {
        setLoadingSuggestions(false);
      }
    }
    loadSuggestions();
  }, [search, filterBranch, filterSemester, friends, fetchStatuses]);

  const sendRequest = async (userId: string) => {
    try {
      await studentApi.sendFriendRequest(userId);
      setRequestStatus((prev) => ({ ...prev, [userId]: "pending" }));
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string; status?: string } };
      if (apiErr?.data?.message?.includes("already pending") || apiErr?.data?.status === "pending") {
        setRequestStatus((prev) => ({ ...prev, [userId]: "pending" }));
      }
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <SectionCard title="My Friends" subtitle={`${friends.length} friends`}>
        {loadingFriends ? (
          <div className="py-6 text-sm text-muted-foreground text-center">Loading friends...</div>
        ) : friends.length === 0 ? (
          <div className="py-6 text-sm text-muted-foreground text-center">
            You don't have any friends yet. Send a connection request to get started.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {friends.map(friend => (
              <div key={friend.id} className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold">
                      {friend.name
                        ?.split(" ")
                        .map(n => n[0])
                        .join("")
                        .toUpperCase()}
                    </div>
                    <span className="absolute -bottom-0.5 -right-0.5">
                      <StatusDot online={true} />
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-medium">{friend.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {friend.jntuNo || "JNTU N/A"} · {friend.branch || "Branch N/A"} · {friend.semester ? `Sem ${friend.semester}` : "Sem N/A"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => navigate(`/student/chat/${friend.id}`)}
                  className="p-2 hover:bg-primary/10 rounded-lg text-primary transition-colors"
                  title="Chat"
                >
                  <MessageCircle size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard title="Find Students" subtitle="Search by name, JNTU No, branch, or semester">
        <div className="flex flex-wrap gap-3 mb-4">
          <div className="flex items-center gap-2 bg-muted rounded-lg px-3 py-2 flex-1 min-w-[200px]">
            <Search size={14} className="text-muted-foreground" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or JNTU No..."
              className="bg-transparent text-sm outline-none flex-1 text-foreground placeholder:text-muted-foreground" />
          </div>
          <select value={filterBranch} onChange={e => setFilterBranch(e.target.value)}
            className="px-3 py-2 rounded-lg border border-input bg-background text-sm outline-none">
            <option value="">All Branches</option>
            {branches.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
          <select value={filterSemester} onChange={e => setFilterSemester(e.target.value)}
            className="px-3 py-2 rounded-lg border border-input bg-background text-sm outline-none">
            <option value="">All Semesters</option>
            {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>Sem {s}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {loadingSuggestions ? (
            <p className="text-sm text-muted-foreground col-span-2 text-center py-4">Searching students...</p>
          ) : suggestions.map((s, idx) => (
            <div key={s.userId || s.studentId || `s-${idx}`} className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-muted/30 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-600 text-xs font-bold">
                  {s.name.split(" ").map(n => n[0]).join("")}
                </div>
                <div>
                  <p className="text-sm font-medium">{s.name}</p>
                  <p className="text-xs text-muted-foreground">{s.jntuNo} · {s.branch} · Sem {s.semester}</p>
                </div>
              </div>
              {(requestStatus[s.userId] ?? "none") === "pending" ? (
                <span className="flex items-center gap-1 px-3 py-1.5 bg-muted text-muted-foreground rounded-lg text-xs font-medium cursor-not-allowed">
                  <UserCheck size={12} /> Sent
                </span>
              ) : (requestStatus[s.userId] ?? "none") === "accepted" ? (
                <button
                  onClick={() => navigate(`/student/chat/${s.userId}`)}
                  className="p-2 hover:bg-primary/10 rounded-lg text-primary transition-colors"
                  title="Chat"
                >
                  <MessageCircle size={15} />
                </button>
              ) : (
                <button
                  onClick={() => sendRequest(s.userId)}
                  className="flex items-center gap-1 px-3 py-1.5 bg-primary/10 text-primary rounded-lg text-xs font-medium hover:bg-primary/20 transition-colors"
                >
                  <UserPlus size={12} /> Add
                </button>
              )}
            </div>
          ))}
          {!loadingSuggestions && suggestions.length === 0 && (
            <p className="text-sm text-muted-foreground col-span-2 text-center py-4">No students found matching your filters.</p>
          )}
        </div>
      </SectionCard>
    </div>
  );
}
