import { useState, useEffect, useRef } from "react";
import { Send, Paperclip, Video, Search, Phone, Users, Loader2, MessageSquare, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { mentorApi } from "@/lib/api";
import { useSocket } from "@/hooks/useSocket";
import GroupDetailsModal from "@/components/chat/GroupDetailsModal";
import MessageContextMenu from "@/components/chat/MessageContextMenu";
import { useWebRTC } from "@/hooks/useWebRTC";
import ActiveCallUI from "@/components/chat/ActiveCallUI";

interface Chat {
  _id: string;
  type: 'individual' | 'group';
  name: string;
  student?: {
    _id: string;
    name: string;
    email: string;
    profilePicture?: string;
  };
  participantCount?: number;
  unreadCount: number;
  lastMessage?: {
    content: string;
    senderId: string;
    senderRole: string;
    createdAt: string;
  };
  createdAt: string;
}

interface AssignedStudent {
  _id: string;
  name?: string;
  email?: string;
  jntuNo?: string;
  userId?: { name: string; email: string };
}

interface Message {
  _id: string;
  chatId: string;
  senderId: string | { _id: string; name?: string; profilePicture?: string };
  senderRole: 'mentor' | 'student';
  content: string;
  createdAt: string;
  isDeleted?: boolean;
}

export default function MentorCommunication() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [chats, setChats] = useState<Chat[]>([]);
  const [assignedStudents, setAssignedStudents] = useState<AssignedStudent[]>([]);
  const [activeChat, setActiveChat] = useState<Chat | null>(null);
  const [messageInput, setMessageInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showGroupDetails, setShowGroupDetails] = useState(false);
  const [creatingChat, setCreatingChat] = useState<string | null>(null);
  const [callState, setCallState] = useState<'audio' | 'video' | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const {
    socket,
    isConnected,
    messages,
    typingUsers,
    unreadCount,
    joinChat,
    leaveChat,
    sendMessage,
    markAsRead,
    sendTyping,
    setMessages
  } = useSocket();

  const {
    localStream,
    remoteParticipants,
    isAudioMuted,
    isVideoMuted,
    startCall,
    endCall,
    toggleAudio,
    toggleVideo
  } = useWebRTC(socket, activeChat?._id || null);

  const handleStartAudioCall = async () => {
    if (!activeChat) return;
    const success = await startCall(false);
    if (success) setCallState('audio');
  };

  const handleStartVideoCall = async () => {
    if (!activeChat) return;
    const success = await startCall(true);
    if (success) setCallState('video');
  };

  const handleEndCall = () => {
    endCall();
    setCallState(null);
  };

  // Load chats and assigned students on mount
  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [chatsRes, studentsRes] = await Promise.all([
          mentorApi.getChats(),
          mentorApi.getStudents().catch(() => ({ students: [] }))
        ]);
        const chatsList = chatsRes || [];
        setChats(chatsList);
        const studentsList = studentsRes?.students || studentsRes || [];
        setAssignedStudents(Array.isArray(studentsList) ? studentsList : []);
        
        if (chatsList.length > 0 && !activeChat) {
          setActiveChat(chatsList[0]);
          await loadMessages(chatsList[0]._id);
        }
      } catch (err) {
        console.error("Error loading communication data:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Load messages for active chat
  const loadMessages = async (chatId: string) => {
    try {
      const data = await mentorApi.getChatMessages(chatId);
      setMessages(data.messages || []);
      
      // Mark messages as read
      if (data.messages.length > 0) {
        markAsRead(chatId, data.messages.map((msg: Message) => msg._id));
      }
    } catch (err) {
      console.error("Error loading messages:", err);
    }
  };

  // Handle chat selection
  const handleChatSelect = async (chat: Chat) => {
    if (activeChat) {
      if (callState) handleEndCall();
      leaveChat(activeChat._id);
    }
    setActiveChat(chat);
    await loadMessages(chat._id);
  };

  // Start individual chat with student (create if not exists)
  const handleStartIndividualChat = async (student: AssignedStudent) => {
    const studentId = student._id;
    const existing = chats.find(c => c.type === 'individual' && c.student?._id === studentId);
    if (existing) {
      await handleChatSelect(existing);
      return;
    }
    try {
      setCreatingChat(studentId);
      const newChat = await mentorApi.createIndividualChat(studentId);
      const name = student.userId?.name || student.name || newChat.name || 'Student';
      const chatWithStudent: Chat = {
        ...newChat,
        name,
        student: { _id: studentId, name, email: student.userId?.email || student.email || '' }
      };
      setChats(prev => [chatWithStudent, ...prev]);
      await handleChatSelect(chatWithStudent);
    } catch (err) {
      console.error("Error creating individual chat:", err);
    } finally {
      setCreatingChat(null);
    }
  };

  // Handle sending messages
  const handleSendMessage = async () => {
    if (!messageInput.trim() || !activeChat) return;
    
    const content = messageInput.trim();
    setMessageInput("");
    
    // Send via socket for real-time
    if (socket && isConnected) {
      sendMessage(activeChat._id, content);
    } else {
      // Fallback to HTTP
      try {
        const newMessage = await mentorApi.sendChatMessage(activeChat._id, content);
        setMessages(prev => [...prev, newMessage]);
      } catch (err) {
        console.error("Error sending message:", err);
      }
    }
  };

  const handleDeleteForMe = async (messageId: string) => {
    if (!activeChat) return;
    try {
      await mentorApi.deleteChatMessageForMe(activeChat._id, messageId);
      setMessages(prev => prev.filter(msg => msg._id !== messageId));
    } catch (err) {
      console.error("Error deleting message for me:", err);
    }
  };

  const handleDeleteForEveryone = async (messageId: string) => {
    if (!activeChat) return;
    try {
      await mentorApi.deleteChatMessageForEveryone(activeChat._id, messageId);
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

  // Handle typing indicator
  const handleTyping = (isTyping: boolean) => {
    if (activeChat && socket && isConnected) {
      sendTyping(activeChat._id, isTyping);
    }
  };

  // Create group chat
  const handleCreateGroupChat = async () => {
    try {
      const newGroupChat = await mentorApi.createGroupChat();
      setChats(prev => [newGroupChat, ...prev]);
      await handleChatSelect(newGroupChat);
    } catch (err) {
      console.error("Error creating group chat:", err);
    }
  };

  // Create individual chat
  const handleCreateIndividualChat = async (studentId: string) => {
    try {
      const newChat = await mentorApi.createIndividualChat(studentId);
      setChats(prev => [newChat, ...prev]);
      await handleChatSelect(newChat);
    } catch (err) {
      console.error("Error creating individual chat:", err);
    }
  };

  // Join chat when activeChat or socket connection changes
  useEffect(() => {
    if (activeChat && socket && isConnected) {
      joinChat(activeChat._id);
    }
  }, [activeChat?._id, socket, isConnected]);

  // Handle chat renamed event
  const handleChatRenamed = (chatId: string, newName: string) => {
    // Update active chat name if it's the current one
    if (activeChat && activeChat._id === chatId) {
      setActiveChat(prev => prev ? { ...prev, name: newName } : null);
    }
    
    // Update chat in list
    setChats(prev => prev.map(chat => 
      chat._id === chatId ? { ...chat, name: newName } : chat
    ));
  };

  // Listen for Socket.IO chat renamed events
  useEffect(() => {
    if (socket && isConnected) {
      socket.on('chatRenamed', (data: { chatId: string; name: string }) => {
        handleChatRenamed(data.chatId, data.name);
      });

      return () => {
        socket.off('chatRenamed');
      };
    }
  }, [socket, isConnected, activeChat]);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Filter chats based on search
  const filteredChats = chats.filter(chat =>
    chat.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading chats...
        </div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-8rem)] flex gap-4">
      {/* Left Panel - Chat List */}
      <div className="w-80 bg-background border rounded-lg flex flex-col">
        {/* Header */}
        <div className="p-4 border-b">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Messages</h2>
            <button
              onClick={handleCreateGroupChat}
              className="flex items-center gap-2 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-sm hover:bg-primary/90 transition-colors"
            >
              <Users className="h-4 w-4" />
              Group Chat
            </button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-muted rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </div>

        {/* Chat List */}
        <div className="flex-1 overflow-y-auto">
          {filteredChats.length === 0 && assignedStudents.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground">
              <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>No conversations yet</p>
              <p className="text-sm">Create a group chat or you need students assigned to you</p>
            </div>
          ) : (
            <>
              {filteredChats.map((chat) => (
                <div
                  key={chat._id}
                  onClick={() => handleChatSelect(chat)}
                  className={`p-4 border-b cursor-pointer transition-colors hover:bg-muted/50 ${
                    activeChat?._id === chat._id ? 'bg-muted' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">
                      {chat.type === 'group' ? (
                        <Users className="h-5 w-5" />
                      ) : (
                        chat.student?.name?.split(" ").map(n => n[0]).join("") || "S"
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <p className="font-medium truncate">{chat.name}</p>
                        {chat.unreadCount > 0 && (
                          <span className="bg-primary text-primary-foreground text-xs rounded-full px-2 py-0.5">
                            {chat.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground truncate">
                        {chat.lastMessage?.content || "No messages yet"}
                      </p>
                    </div>
                  </div>
                </div>
              ))}

              {/* Individual chat - Start with student */}
              {assignedStudents.length > 0 && (
                <div className="p-3 border-t mt-2">
                  <p className="text-xs font-semibold text-muted-foreground mb-2 px-1">Message student</p>
                  {assignedStudents
                    .filter(s => !chats.some(c => c.type === 'individual' && c.student?._id === s._id))
                    .slice(0, 8)
                    .map((student) => (
                      <button
                        key={student._id}
                        onClick={() => handleStartIndividualChat(student)}
                        disabled={creatingChat === student._id}
                        className="w-full flex items-center gap-2 p-2 rounded-lg hover:bg-muted/50 transition-colors text-left disabled:opacity-50"
                      >
                        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                          <User className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">
                            {student.userId?.name || student.name || 'Student'}
                          </p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            {student.jntuNo || student.userId?.email || student.email || ''}
                          </p>
                        </div>
                        {creatingChat === student._id && (
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        )}
                      </button>
                    ))}
                  {assignedStudents.filter(s => !chats.some(c => c.type === 'individual' && c.student?._id === s._id)).length === 0 && (
                    <p className="text-xs text-muted-foreground px-1 py-2">All students have active chats</p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Right Panel - Chat Window */}
      <div className="flex-1 bg-background border rounded-lg flex flex-col">
        {activeChat ? (
          <>
            {/* Chat Header */}
            <div className="p-4 border-b">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">
                    {activeChat.type === 'group' ? (
                      <Users className="h-5 w-5" />
                    ) : (
                      activeChat.student?.name?.split(" ").map(n => n[0]).join("") || "S"
                    )}
                  </div>
                  <div>
                    <h3 className="font-semibold">{activeChat.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      {activeChat.type === 'group' 
                        ? `${activeChat.participantCount || 0} participants`
                        : activeChat.student?.email
                      }
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {activeChat.type === 'group' && (
                    <button 
                      onClick={() => setShowGroupDetails(true)}
                      className="p-2 hover:bg-muted rounded-lg transition-colors"
                      title="Group Details"
                    >
                      <Users className="h-4 w-4" />
                    </button>
                  )}
                  <button onClick={handleStartAudioCall} className="p-2 hover:bg-muted rounded-lg transition-colors" title="Start Audio Call">
                    <Phone className="h-4 w-4" />
                  </button>
                  <button onClick={handleStartVideoCall} className="p-2 hover:bg-muted rounded-lg transition-colors" title="Start Video Call">
                    <Video className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Active Call UI overlay */}
            {callState && (
              <ActiveCallUI
                localStream={localStream}
                remoteParticipants={remoteParticipants}
                isAudioMuted={isAudioMuted}
                isVideoMuted={isVideoMuted}
                onToggleAudio={toggleAudio}
                onToggleVideo={toggleVideo}
                onEndCall={handleEndCall}
                callType={callState}
              />
            )}

            {/* Messages Area - WhatsApp-style */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                  <MessageSquare className="h-12 w-12 mb-2 opacity-50" />
                  <p className="font-medium">No messages yet</p>
                  <p className="text-sm">Start the conversation!</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMe = msg.senderRole === 'mentor';
                  const senderName = msg.senderId && typeof msg.senderId === 'object' && 'name' in msg.senderId && (msg.senderId as any).name
                    ? (msg.senderId as any).name
                    : isMe ? 'You' : (activeChat?.type === 'group' ? 'Student' : activeChat?.name || 'Student');
                  return (
                    <div
                      key={msg._id}
                      className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`flex flex-col gap-0.5 max-w-[75%] sm:max-w-md ${isMe ? 'items-end' : 'items-start'}`}>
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
                          <div
                            className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-sm ${
                              isMe
                                ? 'bg-emerald-500 text-white rounded-br-md'
                                : 'bg-muted text-foreground rounded-bl-md'
                            } ${msg.isDeleted ? 'italic text-opacity-70 bg-opacity-70' : ''}`}
                          >
                            <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                            <p className={`text-[10px] mt-1.5 ${
                              isMe ? 'text-white/80' : 'text-muted-foreground'
                            }`}>
                              {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                        </MessageContextMenu>
                      </div>
                    </div>
                  );
                })
              )}
              {typingUsers.length > 0 && (
                <div className="flex justify-start">
                  <div className="bg-muted px-4 py-2 rounded-lg">
                    <p className="text-sm text-muted-foreground italic">
                      {typingUsers.map(user => user.userName).join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...
                    </p>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Message Input */}
            <div className="p-4 border-t">
              <div className="flex items-center gap-2">
                <button className="p-2 hover:bg-muted rounded-lg transition-colors">
                  <Paperclip className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  placeholder="Type a message..."
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                    handleTyping(true);
                  }}
                  onKeyUp={() => handleTyping(false)}
                  className="flex-1 px-4 py-2 bg-muted rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <button
                  onClick={handleSendMessage}
                  disabled={!messageInput.trim()}
                  className="p-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>Select a conversation to start messaging</p>
            </div>
          </div>
        )}
      </div>

      {/* Group Details Modal */}
      {activeChat && activeChat.type === 'group' && (
        <GroupDetailsModal
          isOpen={showGroupDetails}
          onClose={() => setShowGroupDetails(false)}
          chatId={activeChat._id}
          userRole="mentor"
          onChatRenamed={handleChatRenamed}
        />
      )}
    </div>
  );
}
