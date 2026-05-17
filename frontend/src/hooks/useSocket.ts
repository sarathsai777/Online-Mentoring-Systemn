import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

interface UseSocketOptions {
  autoConnect?: boolean;
}

interface Message {
  _id: string;
  chatId: string;
  senderId: string;
  senderRole: 'mentor' | 'student';
  content: string;
  createdAt: string;
  isDeleted?: boolean;
  sender?: {
    name: string;
    profilePicture?: string;
  };
}

interface TypingUser {
  userId: string;
  userName: string;
  isTyping: boolean;
}

export const useSocket = (options: UseSocketOptions = { autoConnect: true }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const currentChatId = useRef<string | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!options.autoConnect) return;

    const token = localStorage.getItem('token');
    if (!token) return;

    const newSocket = io('http://localhost:5000', {
      auth: {
        token
      },
      transports: ['websocket', 'polling']
    });

    newSocket.on('connect', () => {
      console.log('Connected to server');
      setIsConnected(true);
    });

    newSocket.on('disconnect', () => {
      console.log('Disconnected from server');
      setIsConnected(false);
    });

    newSocket.on('error', (error) => {
      console.error('Socket error:', error);
    });

    // Message events
    newSocket.on('receiveMessage', (data: { chatId: string; message: Message }) => {
      if (data.chatId === currentChatId.current) {
        setMessages(prev => [...prev, data.message]);
      }
    });

    newSocket.on('unreadMessage', (data: { chatId: string; unreadCount: number; senderName: string }) => {
      setUnreadCount(prev => prev + data.unreadCount);
      // You can also show a notification here
      console.log(`New message from ${data.senderName}`);
    });

    newSocket.on('messageDeletedForEveryone', (data: { chatId: string; messageId: string }) => {
      if (data.chatId === currentChatId.current) {
        setMessages(prev => prev.map(msg => 
          msg._id === data.messageId 
            ? { ...msg, content: 'This message was deleted' }
            : msg
        ));
      }
    });

    // Typing events
    newSocket.on('userTyping', (data: TypingUser) => {
      setTypingUsers(prev => {
        const filtered = prev.filter(user => user.userId !== data.userId);
        if (data.isTyping) {
          return [...filtered, data];
        }
        return filtered;
      });
    });

    // Room events
    newSocket.on('userJoined', (data: { userId: string; userName: string; userRole: string }) => {
      console.log(`${data.userName} joined the chat`);
    });

    newSocket.on('userLeft', (data: { userId: string; userName: string; userRole: string }) => {
      console.log(`${data.userName} left the chat`);
    });

    // Chat renamed event
    newSocket.on('chatRenamed', (data: { chatId: string; name: string; updatedBy: { id: string; name: string; role: string } }) => {
      console.log(`Chat renamed to: ${data.name} by ${data.updatedBy.name}`);
      // This will be handled by the parent component
    });

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, [options.autoConnect]);

  const joinChat = (chatId: string) => {
    if (socket && isConnected) {
      currentChatId.current = chatId;
      socket.emit('joinChat', { chatId });
    }
  };

  const leaveChat = (chatId: string) => {
    if (socket && isConnected) {
      socket.emit('leaveChat', { chatId });
      if (currentChatId.current === chatId) {
        currentChatId.current = null;
        setMessages([]);
        setTypingUsers([]);
      }
    }
  };

  const sendMessage = (chatId: string, content: string) => {
    if (socket && isConnected) {
      socket.emit('sendMessage', { chatId, content });
    }
  };

  const markAsRead = (chatId: string, messageIds: string[]) => {
    if (socket && isConnected) {
      socket.emit('markAsRead', { chatId, messageIds });
    }
  };

  const sendTyping = (chatId: string, isTyping: boolean) => {
    if (socket && isConnected) {
      socket.emit('typing', { chatId, isTyping });

      // Auto-stop typing after 3 seconds
      if (isTyping) {
        if (typingTimeoutRef.current) {
          clearTimeout(typingTimeoutRef.current);
        }
        typingTimeoutRef.current = setTimeout(() => {
          socket.emit('typing', { chatId, isTyping: false });
        }, 3000);
      }
    }
  };

  return {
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
    setMessages,
    setUnreadCount
  };
};
