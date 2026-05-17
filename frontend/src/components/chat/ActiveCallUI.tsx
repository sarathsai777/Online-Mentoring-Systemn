import React, { useEffect, useRef } from 'react';
import { Mic, MicOff, Video, VideoOff, PhoneOff } from 'lucide-react';

interface ActiveCallUIProps {
  localStream: MediaStream | null;
  remoteParticipants: any[];
  isAudioMuted: boolean;
  isVideoMuted: boolean;
  callType: 'audio' | 'video';
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onEndCall: () => void;
}

export default function ActiveCallUI({
  localStream,
  remoteParticipants,
  isAudioMuted,
  isVideoMuted,
  callType,
  onToggleAudio,
  onToggleVideo,
  onEndCall
}: ActiveCallUIProps) {
  const localVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  return (
    <div className="absolute inset-0 bg-black/90 z-50 flex flex-col items-center justify-center text-white p-4 overflow-hidden rounded-b-lg">
      <div className="flex-1 w-full flex items-center justify-center relative">
        {callType === 'video' ? (
          <video ref={localVideoRef} autoPlay playsInline muted className="w-full max-w-3xl max-h-[60vh] rounded-xl bg-gray-800 object-cover" />
        ) : (
          <div className="w-32 h-32 bg-gray-700 rounded-full flex items-center justify-center">
            <Mic size={64} className="text-gray-400" />
          </div>
        )}
      </div>

      <div className="flex gap-6 mt-6 pb-6">
        <button onClick={onToggleAudio} className={`p-4 rounded-full transition-colors ${isAudioMuted ? 'bg-red-500 hover:bg-red-600' : 'bg-gray-700 hover:bg-gray-600'}`}>
          {isAudioMuted ? <MicOff size={24} /> : <Mic size={24} />}
        </button>
        {callType === 'video' && (
          <button onClick={onToggleVideo} className={`p-4 rounded-full transition-colors ${isVideoMuted ? 'bg-red-500 hover:bg-red-600' : 'bg-gray-700 hover:bg-gray-600'}`}>
            {isVideoMuted ? <VideoOff size={24} /> : <Video size={24} />}
          </button>
        )}
        <button onClick={onEndCall} className="p-4 rounded-full bg-red-600 hover:bg-red-700 transition-colors">
          <PhoneOff size={24} />
        </button>
      </div>
    </div>
  );
}
