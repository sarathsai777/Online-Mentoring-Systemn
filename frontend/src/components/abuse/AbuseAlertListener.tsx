/**
 * AbuseAlertListener.tsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Mounts inside DashboardLayout for admin and mentor roles.
 * Listens for `abuseAlert` Socket.IO events and shows a persistent red toast.
 *
 * Socket payload (from abuseService.js):
 *  { studentName, jntuno, semester, message, badWord, score, detectionMethod, timestamp }
 */

import { useEffect } from "react";
import { useSocket } from "@/hooks/useSocket";
import { useToast } from "@/hooks/use-toast";
import { ShieldAlert } from "lucide-react";

interface AbuseAlertPayload {
  studentName: string;
  jntuno: string;
  sem: number;
  message: string;
  badWord: string | null;
}

export function AbuseAlertListener() {
  const { socket, isConnected } = useSocket();
  const { toast } = useToast();

  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleAbuseAlert = (payload: AbuseAlertPayload) => {
      const {
        studentName,
        jntuno,
        sem,
        message,
        badWord
      } = payload;

      const badWordText = badWord
        ? `Trigged by word: "${badWord}"`
        : "Detected by AI model";

      console.warn("[AbuseAlert]", payload);

      toast({
        title: "⚠️ Abusive Message Detected",
        description: (
          <div className="flex flex-col gap-1 text-sm">
            <div className="flex items-center gap-2 font-semibold text-destructive">
              <ShieldAlert size={14} />
              <span>
                {studentName} · {jntuno} · Sem {sem}
              </span>
            </div>
            <p className="line-clamp-2 italic text-muted-foreground">
              &ldquo;{message}&rdquo;
            </p>
            <p className="text-xs font-medium">
              {badWordText}
            </p>
          </div>
        ),
        variant: "destructive",
        duration: 10000,
      });
    };

    socket.on("abuse_alert", handleAbuseAlert);
    return () => {
      socket.off("abuse_alert", handleAbuseAlert);
    };
  }, [socket, isConnected, toast]);

  // Renders nothing — purely a listener
  return null;
}
