import { useState, useEffect } from "react";
import { StatusDot } from "@/components/ui/StatusBadge";
import { Send, Paperclip, Video, Search, Phone, Users, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { mentorApi } from "@/lib/api";

export default function MentorCommunication() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<any[]>([]);
  const [allMessages, setAllMessages] = useState<any[]>([]);
  const [activeConv, setActiveConv] = useState<any>(null);
  const [message, setMessage] = useState("");
  const [searchConv, setSearchConv] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [studentsRes, messagesRes] = await Promise.all([
          mentorApi.getStudents(),
          mentorApi.getCommunication()
        ]);
        
        const studentList = studentsRes.students || [];
        setStudents(studentList);
        setAllMessages(messagesRes || []);

        if (studentList.length > 0 && !activeConv) {
          const firstStudent = studentList[0];
          setActiveConv({
            id: firstStudent._id,
            userId: firstStudent.userId?._id,
            name: firstStudent.userId?.name || "Student",
            role: "Student",
            avatar: firstStudent.userId?.name?.split(" ").map((n: string) => n[0]).join("") || "S"
          });
        }
      } catch (err) {
        console.error("Error loading communication data:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleSend = async () => {
    if (!message.trim() || !activeConv) return;
    
    try {
      const res = await mentorApi.sendMessage({
        receiverId: activeConv.userId || activeConv.id,
        message: message.trim()
      });
      
      setAllMessages(prev => [res, ...prev]);
      setMessage("");
    } catch (err) {
      console.error("Error sending message:", err);
    }
  };

  const conversations = students.map(s => {
    const studentMessages = allMessages.filter(m => 
      (m.senderId?._id === s.userId?._id || m.receiverId?._id === s.userId?._id)
    );
    const lastMsg = studentMessages[0];
    
    return {
      id: s._id,
      userId: s.userId?._id,
      name: s.userId?.name || "Unknown",
      role: "Student",
      lastMessage: lastMsg ? lastMsg.message : "Tap to start chatting...",
      time: lastMsg ? new Date(lastMsg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "",
      unread: 0,
      online: true,
      avatar: s.userId?.name?.split(" ").map((n: string) => n[0]).join("") || "S"
    };
  });

  const filteredConvs = conversations.filter(c =>
    c.name.toLowerCase().includes(searchConv.toLowerCase())
  );

  const currentMessages = activeConv ? allMessages.filter(m => 
    (m.senderId?._id === activeConv.userId || m.receiverId?._id === activeConv.userId)
  ).reverse() : [];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-9rem)] bg-card rounded-xl border border-border overflow-hidden animate-fade-in">
      {/* Sidebar */}
      <div className="w-72 border-r border-border flex flex-col flex-shrink-0">
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-2 bg-muted rounded-lg px-3 py-2">
            <Search size={13} className="text-muted-foreground" />
            <input value={searchConv} onChange={e => setSearchConv(e.target.value)}
              placeholder="Search..." className="bg-transparent text-xs outline-none flex-1 text-foreground placeholder:text-muted-foreground" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {filteredConvs.map(conv => (
            <div key={conv.id} onClick={() => setActiveConv(conv)}
              className={`flex items-center gap-3 p-3 cursor-pointer transition-colors border-b border-border ${
                activeConv?.id === conv.id ? "bg-primary/5 border-l-2 border-l-primary" : "hover:bg-muted/50"
              }`}>
              <div className="relative flex-shrink-0">
                <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold bg-primary/10 text-primary">
                  {conv.avatar}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5"><StatusDot online={conv.online} /></span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold truncate">{conv.name}</p>
                  <span className="text-[10px] text-muted-foreground">{conv.time}</span>
                </div>
                <p className="text-[11px] text-muted-foreground truncate">{conv.lastMessage}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Chat area */}
      <div className="flex-1 flex flex-col">
        {activeConv ? (
          <>
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold">
                  {activeConv.avatar}
                </div>
                <div>
                  <p className="text-sm font-semibold">{activeConv.name}</p>
                  <p className="text-xs text-muted-foreground">{activeConv.role}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button className="p-2 hover:bg-muted rounded-lg transition-colors text-muted-foreground hover:text-foreground"><Phone size={16} /></button>
                <button onClick={() => navigate("/mentor/video-call")}
                  className="p-2 hover:bg-muted rounded-lg transition-colors text-muted-foreground hover:text-foreground"><Video size={16} /></button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {currentMessages.length === 0 ? (
                <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
                  No messages yet. Start the conversation!
                </div>
              ) : (
                currentMessages.map(msg => {
                  const isMe = msg.senderId?._id === JSON.parse(localStorage.getItem('user') || '{}').id;
                  return (
                    <div key={msg._id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                      <div className="max-w-xs lg:max-w-md">
                        {!isMe && <p className="text-[10px] text-muted-foreground mb-1 px-1">{msg.senderId?.name}</p>}
                        <div className={isMe ? "chat-bubble-sent px-4 py-2.5" : "chat-bubble-received px-4 py-2.5 border border-border"}>
                          <p className="text-sm">{msg.message}</p>
                        </div>
                        <p className={`text-[10px] text-muted-foreground mt-1 px-1 ${isMe ? "text-right" : ""}`}>
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-4 border-t border-border">
              <div className="flex items-center gap-2 bg-muted rounded-xl px-4 py-2.5">
                <button className="text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"><Paperclip size={16} /></button>
                <input value={message} onChange={e => setMessage(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleSend()}
                  placeholder="Type a message..."
                  className="flex-1 bg-transparent text-sm outline-none text-foreground placeholder:text-muted-foreground" />
                <button onClick={handleSend}
                  className="p-1.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors flex-shrink-0">
                  <Send size={14} />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            Select a student to start chatting
          </div>
        )}
      </div>
    </div>
  );
}
