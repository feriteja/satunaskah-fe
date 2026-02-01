import { Trash2, User, X } from "lucide-react";
import type Quill from "quill";
import { useEffect } from "react";

interface UserStatus {
  user_id: string;
  name?: string;
  role?: string;
  status?: "online" | "offline";
}

interface Comment {
  id: string;
  content: string;
  quote: string | null;
  user_id: string;
  created_at: string;
  document_id: string;
  text_range: { index: number; length: number } | null;
  resolved?: boolean;
}

interface CollaborationSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: "members" | "comments";
  currentUser: any;
  activeUsers: UserStatus[];
  comments: Comment[];
  selection: { index: number; length: number } | null;
  activeCommentId: string | null;
  quillRef: React.RefObject<Quill | null>;
  onInvite: (e: React.FormEvent<HTMLFormElement>) => void;
  onAddComment: (e: React.FormEvent<HTMLFormElement>) => void;
  onCommentHover: (commentId: string | null) => void;
  onCommentClick: (commentId: string) => void;
  onDeleteComment: (commentId: string) => void;
}

export function CollaborationSidebar({
  isOpen,
  onClose,
  activeTab,
  currentUser,
  activeUsers,
  comments,
  selection,
  activeCommentId,
  quillRef,
  onInvite,
  onAddComment,
  onCommentHover,
  onCommentClick,
  onDeleteComment,
}: CollaborationSidebarProps) {
  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 bg-black/20 z-[55]" onClick={onClose} />
      )}
      <aside
        className={`fixed top-0 right-0 h-full w-80 bg-white shadow-2xl transform transition-transform duration-300 ease-in-out z-[60] ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-800">
            {activeTab === "members" ? "Members" : "Comments"}
          </h2>
          <button
            onClick={onClose}
            className="p-2 text-gray-500 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-4 overflow-y-auto h-[calc(100%-65px)]">
          {activeTab === "members" && (
            <MembersTab
              currentUser={currentUser}
              activeUsers={activeUsers}
              onInvite={onInvite}
            />
          )}
          {activeTab === "comments" && (
            <CommentsTab
              comments={comments}
              activeCommentId={activeCommentId}
              currentUser={currentUser}
              activeUsers={activeUsers}
              selection={selection}
              quillRef={quillRef}
              onAddComment={onAddComment}
              onCommentHover={onCommentHover}
              onCommentClick={onCommentClick}
              onDeleteComment={onDeleteComment}
            />
          )}
        </div>
      </aside>
    </>
  );
}

function MembersTab({
  currentUser,
  activeUsers,
  onInvite,
}: Pick<
  CollaborationSidebarProps,
  "currentUser" | "activeUsers" | "onInvite"
>) {
  return (
    <div className="space-y-6">
      {/* Current User */}
      {currentUser && (
        <div>
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
            You
          </h3>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-medium">
              {currentUser.email?.[0].toUpperCase() || <User size={20} />}
            </div>
            <div>
              <p className="text-sm font-medium text-gray-900">
                {currentUser.email}
              </p>
              <p className="text-xs text-green-600 flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                Online
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Other Users */}
      <div>
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
          Others ({activeUsers.length})
        </h3>
        <div className="space-y-4">
          {activeUsers.length === 0 ? (
            <p className="text-sm text-gray-400 italic">
              No other members online
            </p>
          ) : (
            activeUsers.map((u) => (
              <div key={u.user_id} className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-600">
                  <User size={20} />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {u.name || u.user_id}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
                    <span>{u.role || "Viewer"}</span>
                    <span className="w-1 h-1 rounded-full bg-gray-300" />
                    {u.status === "online" ? (
                      <span className="text-green-600 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                        Online
                      </span>
                    ) : (
                      <span className="text-gray-400 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-gray-300" />
                        Offline
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Invite Form */}
      <div className="pt-4 border-t border-gray-100">
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
          Invite People
        </h3>
        <form onSubmit={onInvite} className="space-y-3">
          <input
            type="email"
            name="email"
            placeholder="friend@example.com"
            required
            className="w-full text-sm rounded border-gray-300 focus:border-blue-500 focus:ring-blue-500"
          />
          <select
            name="role"
            defaultValue="writer"
            className="w-full text-sm rounded border-gray-300 focus:border-blue-500 focus:ring-blue-500"
          >
            <option value="writer">Writer</option>
            <option value="reviewer">Reviewer</option>
            <option value="reader">Reader</option>
          </select>
          <button
            type="submit"
            className="w-full px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700"
          >
            Invite
          </button>
        </form>
      </div>
    </div>
  );
}

function CommentsTab({
  comments,
  activeCommentId,
  currentUser,
  activeUsers,
  selection,
  quillRef,
  onAddComment,
  onCommentHover,
  onCommentClick,
  onDeleteComment,
}: Pick<
  CollaborationSidebarProps,
  | "comments"
  | "activeCommentId"
  | "currentUser"
  | "activeUsers"
  | "selection"
  | "quillRef"
  | "onAddComment"
  | "onCommentHover"
  | "onCommentClick"
  | "onDeleteComment"
>) {
  const getUserEmail = (userId: string) => {
    if (currentUser?.id === userId) return currentUser.email;
    const user = activeUsers.find((u) => u.user_id === userId);
    return user?.name || userId;
  };

  useEffect(() => {
    if (activeCommentId) {
      const el = document.getElementById(`comment-card-${activeCommentId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, [activeCommentId]);

  return (
    <div className="space-y-6">
      <form onSubmit={onAddComment} className="space-y-2">
        <textarea
          name="content"
          placeholder={
            selection
              ? "Add a comment on the selected text..."
              : "Select text to comment on..."
          }
          required
          disabled={!selection}
          rows={3}
          className="w-full text-sm rounded border-gray-300 focus:border-blue-500 focus:ring-blue-500 disabled:bg-gray-100"
        />
        {selection && (
          <p className="text-xs text-gray-500 italic truncate">
            Quote: "
            {quillRef.current?.getText(selection.index, selection.length)}"
          </p>
        )}
        <button
          type="submit"
          disabled={!selection}
          className="w-full px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:bg-gray-400"
        >
          Add Comment
        </button>
      </form>

      <hr />

      {!comments || comments?.length === 0 ? (
        <p className="text-sm text-gray-400 italic">No comments yet.</p>
      ) : (
        comments?.map((comment) => {
          const userEmail = getUserEmail(comment.user_id);
          const isAuthor = currentUser?.id === comment.user_id;

          return (
            <div
              id={`comment-card-${comment.id}`}
              key={comment.id}
              className={`space-y-2 p-2 -mx-2 rounded-lg transition-colors ${comment.text_range ? "cursor-pointer hover:bg-gray-100" : ""} ${activeCommentId === comment.id ? "bg-blue-50 ring-1 ring-blue-200" : ""}`}
              onMouseEnter={() => onCommentHover(comment.id)}
              onMouseLeave={() => onCommentHover(null)}
              onClick={() => onCommentClick(comment.id)}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="h-6 w-6 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 text-xs">
                    {(userEmail[0] || "?").toUpperCase()}
                  </div>
                  <p className="text-sm font-medium">{userEmail}</p>
                </div>
                {isAuthor && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteComment(comment.id);
                    }}
                    className="text-gray-400 hover:text-red-500 transition-colors p-1 rounded hover:bg-gray-200"
                    title="Delete comment"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              {comment.quote && (
                <blockquote className="border-l-2 border-gray-300 pl-2 text-sm text-gray-500 italic">
                  {comment.quote}
                </blockquote>
              )}
              <p className="text-sm text-gray-800">{comment.content}</p>
            </div>
          );
        })
      )}
    </div>
  );
}
