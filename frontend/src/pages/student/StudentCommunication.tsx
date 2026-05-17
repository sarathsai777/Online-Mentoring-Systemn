import { useState, useEffect, useRef } from "react";
import { Send, Search, Users, Loader2, MessageSquare, AlertTriangle, RefreshCw, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { studentApi } from "@/lib/api";
import { SectionCard } from "@/components/ui/SectionCard";
import MessageContextMenu from "@/components/chat/MessageContextMenu";

interface Chat {
  _id: string;
  type: "group" | "individual";
  name: string;
  lastMessage?: { content: string; senderRole: string; createdAt: string };
  unreadCount: number;
  participantCount?: number;
  mentor?: { _id: string; name: string; email: string };
  createdAt: string;
}

interface ApiMessage {
  _id: string;
  senderId: { _id: string; name: string };
  senderRole: string;
  content: string;
  createdAt: string;
  isDeleted?: boolean;
}

function formatTime(iso: string) {
  try { return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch { return ""; }
}

function formatDate(iso: string) {
  try { return new Date(iso).toLocaleDateString([], { day: "numeric", month: "short" }); } catch { return ""; }
}

export default function StudentCommunication() {
  const navigate = useNavigate();
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<ApiMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchChats, setSearchChats] = useState("");
  const [searchMessages, setSearchMessages] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    const u = localStorage.getItem("user");
    if (u) {
      try {
        const parsed = JSON.parse(u);
        setCurrentUserId(parsed.id || parsed._id || null);
      } catch {}
    }
  }, []);

  useEffect(() => {
    loadChats();
  }, []);

  useEffect(() => {
    if (activeChat) loadMessages(activeChat._id);
  }, [activeChat?._id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function loadChats() {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem("token");
      if (!token) { navigate("/"); return; }
      const res = await studentApi.getChats();
      setChats(Array.isArray(res) ? res : []);
      if (!activeChat && res?.length > 0) {
        setActiveChat(res[0]);
      }
    } catch (err: any) {
      const status = err?.status;
      if (status === 401 || status === 403) { navigate("/"); return; }
      if (status === 404) setError("Student profile not found. Contact admin.");
      else setError("Server error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function loadMessages(chatId: string) {
    if (!chatId) return;
    try {
      setMessagesLoading(true);
      const res = await studentApi.getChatMessages(chatId);
      const list = res?.messages || [];
      setMessages(list);
    } catch (err: any) {
      const status = err?.status;
      if (status === 401 || status === 403) { navigate("/"); return; }
      setMessages([]);
    } finally {
      setMessagesLoading(false);
    }
  }

  async function handleSend() {
    if (!messageInput.trim() || !activeChat) return;
    setSending(true);
    setSendError(null);
    try {
      const sent = await studentApi.sendChatMessage(activeChat._id, messageInput.trim());
      const newMsg: ApiMessage = {
        _id: sent._id,
        senderId: { _id: currentUserId || "", name: "You" },
        senderRole: "student",
        content: messageInput.trim(),
        createdAt: sent.createdAt || new Date().toISOString(),
      };
      setMessages(prev => [...prev, newMsg]);
      setMessageInput("");
      inputRef.current?.focus();
      loadChats(); // refresh unread, lastMessage
    } catch {
      setSendError("Failed to send message. Please try again.");
    } finally {
      setSending(false);
    }
  }

  const handleDeleteForMe = async (messageId: string) => {
    if (!activeChat) return;
    try {
      await studentApi.deleteChatMessageForMe(activeChat._id, messageId);
      setMessages(prev => prev.filter(msg => msg._id !== messageId));
    } catch (err) {
      console.error("Error deleting message for me:", err);
    }
  };

  const handleDeleteForEveryone = async (messageId: string) => {
    if (!activeChat) return;
    try {
      await studentApi.deleteChatMessageForEveryone(activeChat._id, messageId);
      setMessages(prev => prev.map(msg => 
        msg._id === messageId ? { ...msg, content: 'This message was deleted', isDeleted: true } : msg
      ));
    } catch (err) {
      console.error("Error deleting message for everyone:", err);
    }
  };

  const handleCopy = (content: string) => {
    navigator.clipboard.writeText(content);
  };

  const handleShare = (content: string) => {
    if (navigator.share) {
      navigator.share({
        title: 'Share Message',
        text: content,
      }).catch(console.error);
    } else {
      navigator.clipboard.writeText(content);
      alert('Message copied to clipboard (sharing not supported)');
    }
  };

  function handleKeyPress(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  }

  const filteredMessages = messages.filter(m =>
    !searchMessages || m.content.toLowerCase().includes(searchMessages.toLowerCase()) ||
    (m.senderId?.name || "").toLowerCase().includes(searchMessages.toLowerCase())
  );

  const messagesByDate: Record<string, ApiMessage[]> = {};
  filteredMessages.forEach(m => {
    const date = formatDate(m.createdAt);
    if (!messagesByDate[date]) messagesByDate[date] = [];
    messagesByDate[date].push(m);
  });

  const filteredChats = chats.filter(c =>
    !searchChats || c.name.toLowerCase().includes(searchChats.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="animate-spin h-8 w-8 text-primary" />
        <span className="ml-3 text-muted-foreground">Loading conversations…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-2">
          <AlertTriangle className="h-10 w-10 text-destructive mx-auto" />
          <p className="text-destructive font-medium">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-160px)] gap-4 animate-fade-in min-h-[500px]">
      {/* Left panel — Chats (groups + individual) */}
      <div className="w-64 flex flex-col gap-4 flex-shrink-0">
        <SectionCard
          title="My Chats"
          subtitle={`${chats.length} conversation${chats.length !== 1 ? "s" : ""}`}
          className="flex-shrink-0"
        >
          <div className="mb-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search chats…"
                value={searchChats}
                onChange={e => setSearchChats(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs border border-border rounded-lg bg-background w-full focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
          {chats.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              <Users className="h-10 w-10 mx-auto mb-2 opacity-40" />
              <p className="font-medium">You are not assigned to any mentor group yet.</p>
              <p className="text-xs mt-1">Your mentor will create a group and add you.</p>
            </div>
          ) : (
            <div className="space-y-1">
              {filteredChats.map(chat => (
                <button
                  key={chat._id}
                  onClick={() => setActiveChat(chat)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    activeChat?._id === chat._id
                      ? "border-primary bg-primary/10"
                      : "border-border hover:bg-muted/50"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center text-primary flex-shrink-0">
                      {chat.type === "group" ? (
                        <Users className="h-4 w-4" />
                      ) : (
                        <User className="h-4 w-4" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-sm font-medium truncate">{chat.name}</p>
                        {chat.unreadCount > 0 && (
                          <span className="bg-primary text-primary-foreground text-[10px] rounded-full px-1.5 py-0.5 min-w-[18px] text-center">
                            {chat.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-muted-foreground truncate">
                        {chat.lastMessage?.content || "No messages yet"}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {/* Right panel — Messages */}
      <div className="flex-1 flex flex-col border border-border rounded-xl bg-card shadow-sm overflow-hidden">
        {activeChat ? (
          <>
            <div className="px-5 py-3 border-b border-border flex items-center justify-between bg-card/80 backdrop-blur-sm">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-primary" />
                <div>
                  <h3 className="font-semibold text-sm">{activeChat.name}</h3>
                  <p className="text-[10px] text-muted-foreground">
                    {activeChat.type === "group"
                      ? `${activeChat.participantCount ?? 0} participants`
                      : activeChat.mentor?.email}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search messages…"
                    value={searchMessages}
                    onChange={e => setSearchMessages(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs border border-border rounded-lg bg-background w-36 focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <button
                  onClick={() => activeChat && loadMessages(activeChat._id)}
                  className="p-1.5 hover:bg-muted rounded-lg transition-colors"
                  title="Refresh messages"
                >
                  <RefreshCw className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {messagesLoading ? (
                <div className="flex items-center justify-center h-32">
                  <Loader2 className="animate-spin h-6 w-6 text-primary" />
                </div>
              ) : filteredMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                  <MessageSquare className="h-12 w-12 mb-2 opacity-30" />
                  <p className="text-sm">{searchMessages ? "No messages match your search." : "No messages yet. Start the conversation!"}</p>
                </div>
              ) : (
                Object.entries(messagesByDate).map(([date, msgs]) => (
                  <div key={date}>
                    <div className="flex items-center gap-2 my-4">
                      <div className="flex-1 h-px bg-border" />
                      <span className="text-[10px] text-muted-foreground font-medium px-2">{date}</span>
                      <div className="flex-1 h-px bg-border" />
                    </div>
                    <div className="space-y-3">
                      {msgs.map(msg => {
                        const isMe = msg.senderRole === "student" && (msg.senderId?._id === currentUserId);
                        const senderName = isMe ? "You" : (msg.senderId?.name || (msg.senderRole === "mentor" ? "Mentor" : "Student"));
                        return (
                          <div key={msg._id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                            <div className={`flex flex-col gap-0.5 max-w-[75%] sm:max-w-md ${isMe ? "items-end" : "items-start"}`}>
                              {!isMe && (
                                <span className="text-xs font-semibold text-muted-foreground px-1">
                                  {senderName}
                                </span>
                              )}
                              <MessageContextMenu
                                isSender={isMe}
                                onDeleteForMe={() => handleDeleteForMe(msg._id)}
                                onDeleteForEveryone={isMe && !msg.isDeleted ? () => handleDeleteForEveryone(msg._id) : undefined}
                                onCopy={() => handleCopy(msg.content)}
                                onShare={() => handleShare(msg.content)}
                              >
                                <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-sm ${
                                  isMe
                                    ? "bg-emerald-500 text-white rounded-br-md"
                                    : "bg-muted text-foreground rounded-bl-md"
                                } ${msg.isDeleted ? 'italic text-opacity-70 bg-opacity-70' : ''}`}>
                                  <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                                  <p className={`text-[10px] mt-1.5 ${isMe ? "text-white/80" : "text-muted-foreground"}`}>
                                    {formatTime(msg.createdAt)}
                                  </p>
                                </div>
                              </MessageContextMenu>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            {sendError && (
              <div className="px-4 pb-2 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" /> {sendError}
              </div>
            )}

            <div className="px-4 py-3 border-t border-border bg-card/80">
              <div className="flex gap-2 items-center">
                <input
                  ref={inputRef}
                  type="text"
                  placeholder={`Message ${activeChat.name}…`}
                  value={messageInput}
                  onChange={e => setMessageInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  className="flex-1 px-4 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                />
                <button
                  onClick={handleSend}
                  disabled={!messageInput.trim() || sending}
                  className="p-2.5 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 disabled:opacity-50 transition-all flex items-center gap-1.5"
                >
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-30" />
              <p>{chats.length === 0 ? "No conversations yet" : "Select a conversation to start messaging"}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
