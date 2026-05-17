import { useState, useEffect } from 'react';
import { X, Edit2, Save, Users, User, Mail, Phone, BookOpen } from 'lucide-react';
import { mentorApi } from '@/lib/api';

interface Participant {
  _id: string;
  name: string;
  email: string;
  profilePicture?: string;
  jntuNo: string;
  branch: string;
  semester: number;
}

interface ChatDetails {
  _id: string;
  type: 'group' | 'individual';
  name: string;
  mentor: {
    _id: string;
    name: string;
    email: string;
    profilePicture?: string;
  };
  participants: Participant[];
  participantCount: number;
  createdAt: string;
}

interface GroupDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  chatId: string;
  userRole: string;
  onChatRenamed?: (chatId: string, newName: string) => void;
}

export default function GroupDetailsModal({ 
  isOpen, 
  onClose, 
  chatId, 
  userRole, 
  onChatRenamed 
}: GroupDetailsModalProps) {
  const [chatDetails, setChatDetails] = useState<ChatDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && chatId) {
      loadChatDetails();
    }
  }, [isOpen, chatId]);

  const loadChatDetails = async () => {
    try {
      setLoading(true);
      setError('');
      const details = await mentorApi.getChatDetails(chatId);
      setChatDetails(details);
      setNewName(details.name);
    } catch (err: any) {
      console.error('Failed to load chat details:', err);
      setError(err.message || 'Failed to load chat details');
    } finally {
      setLoading(false);
    }
  };

  const handleRename = async () => {
    if (!newName.trim() || newName.trim().length < 3 || newName.trim().length > 50) {
      setError('Group name must be between 3 and 50 characters');
      return;
    }

    try {
      setSaving(true);
      setError('');
      
      const updatedChat = await mentorApi.renameChat(chatId, newName.trim());
      
      // Update local state
      if (chatDetails) {
        setChatDetails({ ...chatDetails, name: updatedChat.name });
      }
      
      // Notify parent component
      if (onChatRenamed) {
        onChatRenamed(chatId, updatedChat.name);
      }
      
      setEditing(false);
    } catch (err: any) {
      console.error('Failed to rename chat:', err);
      setError(err.message || 'Failed to rename group');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setEditing(false);
    setNewName(chatDetails?.name || '');
    setError('');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-background rounded-lg shadow-xl w-full max-w-md max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Group Details</h2>
              <p className="text-sm text-muted-foreground">
                {chatDetails?.participantCount || 0} participants
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <p className="text-red-500">{error}</p>
              <button
                onClick={loadChatDetails}
                className="mt-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm"
              >
                Retry
              </button>
            </div>
          ) : chatDetails ? (
            <div className="space-y-6">
              {/* Group Name */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-muted-foreground">Group Name</label>
                  {userRole === 'mentor' && chatDetails.type === 'group' && (
                    <button
                      onClick={() => setEditing(true)}
                      className="p-1 hover:bg-muted rounded transition-colors"
                      disabled={editing}
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {editing ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="flex-1 px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="Enter group name"
                      maxLength={50}
                    />
                    <button
                      onClick={handleRename}
                      disabled={saving}
                      className="p-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
                    >
                      {saving ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current"></div>
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      onClick={handleCancelEdit}
                      disabled={saving}
                      className="p-2 bg-muted hover:bg-muted/80 rounded-lg transition-colors disabled:opacity-50"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <p className="text-lg font-medium">{chatDetails.name}</p>
                )}
              </div>

              {/* Mentor Info */}
              <div>
                <label className="text-sm font-medium text-muted-foreground mb-2 block">Mentor</label>
                <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                    <User className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium">{chatDetails.mentor.name}</p>
                    <p className="text-sm text-muted-foreground">{chatDetails.mentor.email}</p>
                  </div>
                </div>
              </div>

              {/* Participants */}
              <div>
                <label className="text-sm font-medium text-muted-foreground mb-3 block">
                  Participants ({chatDetails.participants.length})
                </label>
                <div className="space-y-2">
                  {chatDetails.participants.map((participant) => (
                    <div
                      key={participant._id}
                      className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg"
                    >
                      <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">
                        {participant.name?.split(' ').map(n => n[0]).join('') || 'S'}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{participant.name}</p>
                        <p className="text-sm text-muted-foreground">{participant.email}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium">{participant.jntuNo}</p>
                        <p className="text-xs text-muted-foreground">
                          {participant.branch} • Sem {participant.semester}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Created Date */}
              <div>
                <label className="text-sm font-medium text-muted-foreground mb-1 block">Created</label>
                <p className="text-sm text-muted-foreground">
                  {new Date(chatDetails.createdAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
