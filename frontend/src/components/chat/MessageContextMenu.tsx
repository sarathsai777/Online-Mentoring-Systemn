import { useState, useRef, useEffect } from "react";
import { Trash2, Copy, Share2, MoreVertical, Trash } from "lucide-react";

interface MessageContextMenuProps {
  isSender: boolean;
  onDeleteForMe: () => void;
  onDeleteForEveryone?: () => void;
  onCopy: () => void;
  onShare: () => void;
  children: React.ReactNode;
}

export default function MessageContextMenu({
  isSender,
  onDeleteForMe,
  onDeleteForEveryone,
  onCopy,
  onShare,
  children
}: MessageContextMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsOpen(true);
  };

  return (
    <div className="relative inline-flex flex-col max-w-full" ref={menuRef}>
      <div
        onContextMenu={handleContextMenu}
        onClick={() => setIsOpen(!isOpen)}
        className="cursor-pointer group relative flex flex-col max-w-full"
      >
        {children}
      </div>

      {isOpen && (
        <div 
          className={`absolute top-0 z-50 w-48 bg-card border rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in-95 ${
            isSender ? "right-full mr-2" : "left-full ml-2"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              onCopy();
              setIsOpen(false);
            }}
            className="w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-muted transition-colors text-left"
          >
            <Copy className="h-4 w-4" /> Copy
          </button>
          <button
            onClick={() => {
              onShare();
              setIsOpen(false);
            }}
            className="w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-muted transition-colors text-left"
          >
            <Share2 className="h-4 w-4" /> Share
          </button>
          <div className="h-px bg-border my-1" />
          <button
            onClick={() => {
              if (window.confirm("Delete this message for yourself?")) {
                onDeleteForMe();
              }
              setIsOpen(false);
            }}
            className="w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-muted transition-colors text-left text-destructive"
          >
            <Trash className="h-4 w-4" /> Delete for Me
          </button>
          
          {isSender && onDeleteForEveryone && (
            <button
              onClick={() => {
                if (window.confirm("Delete this message for everyone?")) {
                  onDeleteForEveryone();
                }
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-muted transition-colors text-left text-destructive font-medium"
            >
              <Trash2 className="h-4 w-4" /> Delete for Everyone
            </button>
          )}
        </div>
      )}
    </div>
  );
}
