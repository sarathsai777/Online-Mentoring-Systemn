import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Send, Loader2 } from "lucide-react";
import { studentApi } from "@/lib/api";
import { SectionCard } from "@/components/ui/SectionCard";
import MessageContextMenu from "@/components/chat/MessageContextMenu";
import { useSocket } from "@/hooks/useSocket";

interface Message {
  _id: string;
  sender: string;
  receiver: string;
  message: string;
  timestamp: string;
  isDeletedForEveryone?: boolean;
}

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function StudentFriendChat() {
  const { friendId } = useParams<{ friendId: string }>();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [friendName, setFriendName] = useState<string>("Friend");
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { socket, isConnected } = useSocket();

  useEffect(() => {
    if (socket && isConnected) {
      socket.on('friendMessageDeleted', (data: { messageId: string, senderId: string }) => {
        setMessages(prev => prev.map(msg => 
          msg._id === data.messageId ? { ...msg, message: "This message was deleted", isDeletedForEveryone: true } : msg
        ));
      });
      return () => {
        socket.off('friendMessageDeleted');
      };
    }
  }, [socket, isConnected]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!friendId) {
      setError("Friend not specified");
      setLoading(false);
      return;
    }
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const [friendsRes, messagesRes] = await Promise.all([
          studentApi.getFriends(),
          studentApi.getFriendChatMessages(friendId),
        ]);
        const friends = friendsRes?.friends || [];
        const friend = friends.find((f: { id: string }) => f.id === friendId);
        if (friend) setFriendName(friend.name || "Friend");
        setMessages(messagesRes?.messages || []);
      } catch (err) {
        setError("Failed to load chat");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [friendId]);

  const currentUserId = (() => {
    try {
      const u = localStorage.getItem("user");
      if (!u) return null;
      const parsed = JSON.parse(u);
      return parsed.id || parsed._id || null;
    } catch {
      return null;
    }
  })();

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || !friendId || sending) return;
    try {
      setSending(true);
      const sentMsg = await studentApi.sendFriendChatMessage(friendId, text);
      setMessages((prev) => [
        ...prev,
        {
          _id: sentMsg._id,
          sender: sentMsg.sender,
          receiver: sentMsg.receiver,
          message: sentMsg.message,
          timestamp: sentMsg.timestamp,
        },
      ]);
      setInput("");
    } catch {
      setError("Failed to send message");
    } finally {
      setSending(false);
    }
  };

  const handleDeleteForMe = async (messageId: string) => {
    try {
      await studentApi.deleteFriendChatMessageForMe(messageId);
      setMessages((prev) => prev.filter((msg) => msg._id !== messageId));
    } catch {
      setError("Failed to delete message for me.");
    }
  };

  const handleDeleteForEveryone = async (messageId: string) => {
    try {
      await studentApi.deleteFriendChatMessageForEveryone(messageId);
      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === messageId ? { ...msg, message: "This message was deleted", isDeletedForEveryone: true } : msg
        )
      );
    } catch {
      setError("Failed to delete message for everyone.");
    }
  };

  const handleCopy = (content: string) => {
    navigator.clipboard.writeText(content);
  };

  const handleShare = (content: string) => {
    if (navigator.share) {
      navigator.share({
        title: "Share Message",
        text: content,
      }).catch(console.error);
    } else {
      navigator.clipboard.writeText(content);
      alert("Message copied to clipboard.");
    }
  };

  if (!friendId) {
    return (
      <div className="space-y-6 animate-fade-in">
        <SectionCard title="Chat" subtitle="Invalid friend">
          <p className="text-sm text-muted-foreground">Friend not specified.</p>
          <button
            onClick={() => navigate("/student/friends")}
            className="mt-4 flex items-center gap-2 text-primary hover:underline"
          >
            <ArrowLeft size={16} /> Back to Friends
          </button>
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <SectionCard
        title={
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/student/friends")}
              className="p-1.5 hover:bg-muted rounded-lg transition-colors"
              title="Back to Friends"
            >
              <ArrowLeft size={18} />
            </button>
            <span>Chat with {friendName}</span>
          </div>
        }
        subtitle="Messages with your friend"
      >
        {loading ? (
          <div className="flex items-center justify-center py-12 gap-2 text-muted-foreground">
            <Loader2 size={18} className="animate-spin" /> Loading...
          </div>
        ) : error ? (
          <div className="py-6 text-center">
            <p className="text-sm text-destructive mb-4">{error}</p>
            <button
              onClick={() => navigate("/student/friends")}
              className="flex items-center gap-2 text-primary hover:underline mx-auto"
            >
              <ArrowLeft size={16} /> Back to Friends
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-2 max-h-[400px] overflow-y-auto min-h-[200px] p-2 border rounded-lg bg-muted/30">
              {messages.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No messages yet. Say hello!</p>
              ) : (
                messages.map((m) => {
                  const isMe = String(m.sender) === String(currentUserId);
                  return (
                    <div
                      key={m._id}
                      className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                    >
                      <div className={`flex flex-col gap-0.5 max-w-[75%] sm:max-w-md ${isMe ? "items-end" : "items-start"}`}>
                        <MessageContextMenu
                          isSender={isMe}
                          onDeleteForMe={() => handleDeleteForMe(m._id)}
                          onDeleteForEveryone={
                            isMe && !m.isDeletedForEveryone
                              ? () => handleDeleteForEveryone(m._id)
                              : undefined
                          }
                          onCopy={() => handleCopy(m.message)}
                          onShare={() => handleShare(m.message)}
                        >
                          <div
                            className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-sm ${
                              isMe
                                ? "bg-emerald-500 text-white rounded-br-md"
                                : "bg-muted text-foreground rounded-bl-md"
                            } ${m.isDeletedForEveryone ? "italic text-opacity-70 bg-opacity-70" : ""}`}
                          >
                            <p className="whitespace-pre-wrap break-words">{m.message}</p>
                            <p
                              className={`text-[10px] mt-1.5 ${
                                isMe ? "text-white/80" : "text-muted-foreground"
                              }`}
                            >
                              {formatTime(m.timestamp)}
                            </p>
                          </div>
                        </MessageContextMenu>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>
            <div className="flex gap-2 mt-3">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
                placeholder="Type a message..."
                className="flex-1 px-3 py-2 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim() || sending}
                className="px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                Send
              </button>
            </div>
          </>
        )}
      </SectionCard>
    </div>
  );
}
