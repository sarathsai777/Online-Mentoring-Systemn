import React from "react";
import { useParams, useNavigate } from "react-router-dom";
import { SectionCard } from "@/components/ui/SectionCard";

export default function VideoCallPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Video Call</h1>
        <button
          onClick={() => navigate(-1)}
          className="px-4 py-2 text-sm font-medium border rounded-md hover:bg-muted"
        >
          Go Back
        </button>
      </div>

      <SectionCard title={roomId ? `Room: ${roomId}` : "Start a Call"}>
        <div className="flex flex-col items-center justify-center p-12 text-center border-2 border-dashed rounded-xl border-muted">
          <p className="mb-4 text-muted-foreground">
            WebRTC call feature coming soon...
          </p>
          <div className="flex gap-4">
            <button className="px-6 py-2 text-white bg-primary rounded-lg hover:bg-primary/90">
              Join Call
            </button>
            <button className="px-6 py-2 border rounded-lg hover:bg-muted">
              End Call
            </button>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
