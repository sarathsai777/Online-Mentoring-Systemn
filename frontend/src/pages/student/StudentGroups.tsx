import { useState } from "react";
import { mockGroups, getMentorGroups } from "@/lib/mockData";
import { SectionCard } from "@/components/ui/SectionCard";
import { Users, Plus, MessageCircle, X, GraduationCap } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function StudentGroups() {
  const [showCreate, setShowCreate] = useState(false);
  const navigate = useNavigate();

  // Mentor groups for s1's mentor (m1)
  const mentorGroups = getMentorGroups("m1");

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-end">
        <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90">
          <Plus size={16} /> Create Group
        </button>
      </div>

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl border border-border shadow-card-hover w-full max-w-md animate-fade-in">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="font-semibold">Create New Group</h2>
              <button onClick={() => setShowCreate(false)} className="p-1.5 hover:bg-muted rounded-lg"><X size={16} /></button>
            </div>
            <div className="p-5 space-y-4">
              <div><label className="block text-xs font-medium text-muted-foreground mb-1.5">Group Name</label>
                <input placeholder="e.g. CS5 Study Group" className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30" /></div>
              <div><label className="block text-xs font-medium text-muted-foreground mb-1.5">Description</label>
                <textarea placeholder="What is this group for?" rows={3} className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30 resize-none" /></div>
              <button className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90">Create Group</button>
            </div>
          </div>
        </div>
      )}

      {/* Mentor Groups */}
      {mentorGroups.length > 0 && (
        <SectionCard title="Mentor Groups" subtitle="Auto-created by your mentor">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {mentorGroups.map(group => (
              <div key={group.id} className="bg-card border border-border rounded-xl p-5 hover:shadow-card-hover transition-all">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-600">
                    <GraduationCap size={18} />
                  </div>
                  <span className="badge-warning">{group.members} members</span>
                </div>
                <h3 className="font-semibold text-sm mb-1">{group.name}</h3>
                <p className="text-xs text-muted-foreground mb-3">{group.description}</p>
                <button onClick={() => navigate("/student/communication")}
                  className="flex items-center gap-2 w-full justify-center py-2 bg-primary/10 text-primary rounded-lg text-xs font-medium hover:bg-primary/20 transition-colors">
                  <MessageCircle size={13} /> Open Group Chat
                </button>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Student Groups */}
      <SectionCard title="My Groups" subtitle="Groups you created or joined">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {mockGroups.map(group => (
            <div key={group.id} className="bg-card border border-border rounded-xl p-5 hover:shadow-card-hover transition-all">
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                  <Users size={18} />
                </div>
                <span className="badge-info">{group.members} members</span>
              </div>
              <h3 className="font-semibold text-sm mb-1">{group.name}</h3>
              <p className="text-xs text-muted-foreground mb-3">{group.description}</p>
              <p className="text-[11px] text-muted-foreground mb-4">Active {group.lastActive}</p>
              <button onClick={() => navigate("/student/communication")}
                className="flex items-center gap-2 w-full justify-center py-2 bg-primary/10 text-primary rounded-lg text-xs font-medium hover:bg-primary/20 transition-colors">
                <MessageCircle size={13} /> Open Group Chat
              </button>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
