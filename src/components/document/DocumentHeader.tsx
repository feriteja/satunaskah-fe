import {
  ChevronLeft,
  Cloud,
  MessageSquare,
  MoreHorizontal,
  Share2,
  User,
  Users,
  WifiOff,
} from "lucide-react";
import { useNavigate } from "@tanstack/react-router";

interface UserStatus {
  user_id: string;
  name?: string;
  role?: string;
  status?: "online" | "offline";
}

interface DocumentHeaderProps {
  isConnected: boolean;
  title: string;
  originalTitle: string;
  onTitleChange: (newTitle: string) => void;
  setTitle: (title: string) => void;
  activeUsers: UserStatus[];
  onShowComments: () => void;
  onShowMembers: () => void;
  isSidebarOpen: boolean;
  sidebarTab: "members" | "comments";
  onBack?: () => void;
}

export function DocumentHeader({
  isConnected,
  title,
  originalTitle,
  onTitleChange,
  setTitle,
  activeUsers,
  onShowComments,
  onShowMembers,
  isSidebarOpen,
  sidebarTab,
  onBack,
}: DocumentHeaderProps) {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-50 flex items-center justify-between px-4 py-3 bg-white border-b border-gray-200 shadow-sm">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            if (onBack) {
              onBack();
            } else {
              navigate({ to: "/" });
            }
          }}
          className="p-2 text-gray-500 hover:bg-gray-100 rounded-full transition-colors"
          title="Back to documents"
        >
          <ChevronLeft size={20} />
        </button>

        <div className="h-6 w-px bg-gray-200 mx-1" />

        <div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={(e) => onTitleChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") {
                setTitle(originalTitle);
                e.currentTarget.blur();
              }
            }}
            className="block w-full text-sm font-semibold text-gray-800 border-none p-0 focus:ring-0 bg-transparent hover:bg-gray-50 rounded px-1 -ml-1 transition-colors cursor-text"
          />
          <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
            {isConnected ? (
              <span className="flex items-center gap-1.5 text-gray-400">
                <Cloud size={12} />
                Saved to cloud
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-amber-500 font-medium">
                <WifiOff size={12} />
                Offline
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex -space-x-2">
          {activeUsers.slice(0, 3).map((u) => (
            <div
              key={u.user_id}
              className="h-8 w-8 rounded-full ring-2 ring-white bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-medium shadow-sm cursor-help"
              title={u.name || u.user_id}
            >
              <User size={14} strokeWidth={2.5} />
            </div>
          ))}
          {activeUsers.length > 3 && (
            <div className="h-8 w-8 rounded-full ring-2 ring-white bg-gray-100 flex items-center justify-center text-gray-600 text-xs font-medium shadow-sm">
              +{activeUsers.length - 3}
            </div>
          )}
        </div>

        <div className="h-6 w-px bg-gray-200" />

        <button
          onClick={onShowComments}
          className={`p-2 rounded-full transition-colors ${
            isSidebarOpen && sidebarTab === "comments"
              ? "bg-blue-100 text-blue-600"
              : "text-gray-500 hover:bg-gray-100"
          }`}
          title="Show comments"
        >
          <MessageSquare size={20} />
        </button>

        <button
          onClick={onShowMembers}
          className={`p-2 rounded-full transition-colors ${
            isSidebarOpen && sidebarTab === "members"
              ? "bg-blue-100 text-blue-600"
              : "text-gray-500 hover:bg-gray-100"
          }`}
          title="Show members"
        >
          <Users size={20} />
        </button>

        <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-full transition-all shadow-sm hover:shadow">
          <Share2 size={16} />
          <span>Share</span>
        </button>

        <button className="p-2 text-gray-500 hover:bg-gray-100 rounded-full transition-colors">
          <MoreHorizontal size={20} />
        </button>
      </div>
    </header>
  );
}
