"use client";

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ChevronLeft,
  Cloud,
  MessageSquare,
  List,
  MoreHorizontal,
  Share2,
  User,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import type Quill from "quill";
import Delta from "quill-delta";
import { useEffect, useRef, useState } from "react";
import Editor from "~/components/Editor";
import { supabase } from "~/lib/supabase";

const BACKEND_HOST = import.meta.env.VITE_BASE_URL || "localhost:8080";
const API_BASE_URL = `http://${BACKEND_HOST}`;

// ---------------- TYPES ----------------
type UpdatePayload = {
  ops: any[];
};
type PresenceUpdatePayload = UserStatus[];
type CommentPayload = Comment;
type CursorPayload = {
  index: number;
  length: number;
  name: string;
  color: string;
};
type MetadataPayload = {
  title: string;
};

type WSMessage =
  | {
      type: "UPDATE";
      payload: UpdatePayload;
      doc_id?: string;
      user_id?: string;
    }
  | {
      type: "PRESENCE_UPDATE";
      payload: PresenceUpdatePayload;
      doc_id?: string;
      user_id?: string;
    }
  | {
      type: "COMMENT";
      payload: CommentPayload;
      doc_id?: string;
      user_id?: string;
    }
  | {
      type: "CURSOR";
      payload: CursorPayload;
      doc_id?: string;
      user_id?: string;
    }
  | {
      type: "METADATA";
      payload: MetadataPayload;
      document_id?: string;
      user_id?: string;
    };

interface UserStatus {
  user_id: string;
  name?: string;
  role?: string;
  status?: "online" | "offline";
}

interface Comment {
  id: string;
  content: string;
  quote: string;
  user_id: string;
  user_email: string;
  created_at: string;
  text_range: { index: number; length: number };
}

interface TocItem {
  id: string;
  text: string;
  level: number;
  index: number;
}

// ---------------- PAGE ----------------
function DocumentEditor() {
  const { docId } = Route.useParams();
  const navigate = useNavigate();

  // 🔑 ref IS the Quill instance
  const quillRef = useRef<Quill | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const tokenRef = useRef<string | null>(null);
  const isInitializedRef = useRef(false);

  const [isConnected, setIsConnected] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [activeUsers, setActiveUsers] = useState<UserStatus[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [toc, setToc] = useState<TocItem[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [selection, setSelection] = useState<{
    index: number;
    length: number;
  } | null>(null);
  const [highlightedRange, setHighlightedRange] = useState<{
    index: number;
    length: number;
  } | null>(null);
  const [sidebarTab, setSidebarTab] = useState<"members" | "comments">(
    "members",
  );
  const [title, setTitle] = useState("Untitled Document");
  const [originalTitle, setOriginalTitle] = useState("Untitled Document");

  // -------- CONNECT WEBSOCKET --------
  useEffect(() => {
    if (!docId) return;

    // Reset initialization state when docId changes
    isInitializedRef.current = false;

    let ws: WebSocket | null = null;
    let isMounted = true;

    const connect = async () => {
      const { data } = await supabase.auth.getSession();
      const session = data.session;

      if (!isMounted) return;

      if (!session) {
        console.error("Not authenticated");
        return;
      }

      setCurrentUser(session.user);
      tokenRef.current = session.access_token;

      // Fetch initial comments
      const fetchComments = async () => {
        const response = await fetch(
          `${API_BASE_URL}/api/documents/comments?docId=${docId}`,
          {
            headers: { Authorization: `Bearer ${session.access_token}` },
          },
        );
        if (response.ok) {
          const fetchedComments = await response.json();
          if (isMounted) setComments(fetchedComments);
        }
      };
      fetchComments();

      ws = new WebSocket(
        `ws://${BACKEND_HOST}/ws?docId=${docId}&token=${session.access_token}`,
      );

      socketRef.current = ws;

      ws.onopen = () => {
        if (isMounted) setIsConnected(true);
      };
      ws.onclose = () => {
        if (isMounted) setIsConnected(false);
      };

      ws.onmessage = (event) => {
        if (!isMounted) return;
        const msg: WSMessage = JSON.parse(event.data);
        console.log("WebSocket message received:", msg);

        if (msg.type === "UPDATE") {
          const isSnapshot = msg.user_id === null;
          applyRemoteUpdate(msg.payload, isSnapshot);
        }

        if (msg.type === "METADATA") {
          setTitle(msg.payload.title);
          setOriginalTitle(msg.payload.title);
        }

        if (msg.type === "PRESENCE_UPDATE") {
          setActiveUsers(msg.payload);
        }

        if (msg.type === "CURSOR") {
          // TODO: Implement cursor handling to show other users' selections
          console.log("Cursor update received:", msg.payload);
        }

        if (msg.type === "COMMENT") {
          setComments((prev) => {
            if (prev.find((c) => c.id === msg.payload.id)) {
              return prev;
            }
            const newComments = [...prev, msg.payload];
            return newComments.sort(
              (a, b) =>
                new Date(a.created_at).getTime() -
                new Date(b.created_at).getTime(),
            );
          });
        }
      };
    };

    connect();

    return () => {
      isMounted = false;
      if (ws) {
        ws.close();
      }
      socketRef.current = null;
    };
  }, [docId]);

  // -------- AUTOSAVE ON UNLOAD --------
  useEffect(() => {
    const handleBeforeUnload = () => {
      const quill = quillRef.current;
      const token = tokenRef.current;

      // Ensure we have everything needed to save
      if (!quill || !docId || !token || !isInitializedRef.current) {
        return;
      }

      // Do not save if the document is empty or only contains a newline.
      // This can happen during a reload before content is fully re-hydrated,
      // and this check prevents overwriting the document with blank content.
      const length = quill.getLength();
      if (length <= 1) return;

      const body = JSON.stringify({
        document_id: docId,
        content: quill.getContents(),
      });

      // Use fetch with `keepalive` to ensure the request is sent even if the page is closing.
      fetch(`${API_BASE_URL}/api/documents/save`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body,
        keepalive: true,
      });
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [docId]);

  // -------- TOC --------
  const updateToc = () => {
    const quill = quillRef.current;
    if (!quill) return;

    const items: TocItem[] = [];
    const lines = quill.getLines();

    lines.forEach((line: any) => {
      const formats = line.formats();
      if (formats.header) {
        const text = line.domNode.innerText;
        const index = quill.getIndex(line);
        items.push({
          id: `header-${index}`,
          text,
          level: formats.header,
          index,
        });
      }
    });
    setToc(items);
  };

  // Initial ToC update
  useEffect(() => {
    const timer = setTimeout(() => {
      updateToc();
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  // -------- COMMENT HIGHLIGHTING --------
  useEffect(() => {
    const quill = quillRef.current;
    if (!quill) return;

    // Clear previous highlights
    quill.formatText(0, quill.getLength(), "background", false, "silent");

    if (highlightedRange) {
      quill.formatText(
        highlightedRange.index,
        highlightedRange.length,
        "background",
        "#fff59d",
        "silent",
      );
    }
  }, [highlightedRange]);

  // -------- APPLY REMOTE UPDATE --------
  const applyRemoteUpdate = (delta: any, isSnapshot: boolean) => {
    const editor = quillRef.current;
    if (!editor) return;

    if (isSnapshot || !isInitializedRef.current) {
      editor.setContents(delta, "silent");
      isInitializedRef.current = true;
    } else {
      editor.updateContents(delta, "api");
    }
    updateToc();
  };

  // -------- LOCAL TEXT/SELECTION CHANGE --------
  const handleTextChange = (_content: string, delta: any, source: string) => {
    updateToc();

    if (source !== "user") return;

    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: "UPDATE",
          payload: delta,
        }),
      );
    }
  };

  const handleSelectionChange = (
    range: any,
    _oldRange: any,
    source: string,
  ) => {
    if (source === "user" && range && range.length > 0) {
      setSelection(range);
    } else {
      setSelection(null);
    }

    // Send cursor updates for selections
    if (
      source === "user" &&
      socketRef.current?.readyState === WebSocket.OPEN &&
      range
    ) {
      const cursorPayload: Omit<CursorPayload, "color"> & { color?: string } = {
        index: range.index,
        length: range.length,
        name: currentUser?.email || "Anonymous",
      };
      socketRef.current.send(
        JSON.stringify({
          type: "CURSOR",
          payload: cursorPayload,
        }),
      );
    }
  };

  const scrollToHeader = (index: number) => {
    const quill = quillRef.current;
    if (quill) {
      quill.setSelection(index, 0);
    }
  };

  // -------- RENAME DOCUMENT --------
  const handleRename = async (newTitle: string) => {
    if (!docId || !newTitle.trim() || newTitle === originalTitle) {
      setTitle(originalTitle); // Revert if empty or unchanged
      return;
    }

    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      const response = await fetch(
        `${API_BASE_URL}/api/documents/update?docId=${docId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ title: newTitle }),
        },
      );

      if (!response.ok) {
        throw new Error("Failed to rename document");
      }
      setOriginalTitle(newTitle); // Update original title on success
    } catch (error) {
      console.error("Failed to rename document:", error);
      setTitle(originalTitle); // Revert on error
    }
  };

  // -------- ADD COMMENT --------
  const handleAddComment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const quill = quillRef.current;
    const formData = new FormData(e.currentTarget);
    const content = formData.get("content") as string;

    if (!content || !selection || !quill) return;

    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      const quote = quill.getText(selection.index, selection.length);

      const payload = {
        doc_id: docId,
        content,
        quote,
        text_range: { index: selection.index, length: selection.length },
      };

      const response = await fetch(
        `${API_BASE_URL}/api/documents/comments/add`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        },
      );

      if (!response.ok) {
        throw new Error("Failed to add comment");
      }

      e.currentTarget.reset();
      quill.setSelection(null); // deselect text
    } catch (error) {
      console.error("Failed to add comment:", error);
      alert((error as Error).message);
    }
  };

  // -------- INVITE USER --------
  const handleInvite = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const email = formData.get("email") as string;
    const role = formData.get("role") as string;

    if (!email || !role) return;

    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      const response = await fetch(`${API_BASE_URL}/api/documents/invite`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ doc_id: docId, email, role }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to invite user");
      }

      alert("User invited successfully!");
      e.currentTarget.reset();
    } catch (error) {
      console.error("Failed to invite user:", error);
      alert((error as Error).message);
    }
  };

  // -------- UI --------
  return (
    <div className="flex flex-col h-screen bg-[#F0F2F5] document-editor-page">
      {/* HEADER */}
      <header className="sticky top-0 z-50 flex items-center justify-between px-4 py-3 bg-white border-b border-gray-200 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate({ to: "/" })}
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
              onFocus={(e) => setOriginalTitle(e.target.value)}
              onBlur={(e) => handleRename(e.target.value)}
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
                title={u.user_id}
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
            onClick={() => {
              setSidebarTab("comments");
              setIsSidebarOpen(true);
            }}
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
            onClick={() => {
              setSidebarTab("members");
              setIsSidebarOpen(true);
            }}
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

      <div className="flex flex-1 overflow-hidden">
        {/* LEFT SIDEBAR - TOC */}
        <aside className="w-64 hidden xl:block border-r border-gray-200 bg-white flex-shrink-0 overflow-y-auto z-30">
          <div className="p-4 sticky top-0 bg-white z-10 border-b border-gray-100 mb-2">
            <div className="flex items-center gap-2 text-gray-500">
              <List size={16} />
              <h2 className="font-semibold text-xs uppercase tracking-wider">
                Contents
              </h2>
            </div>
          </div>
          <nav className="px-2 pb-4 space-y-0.5">
            {toc.map((item) => (
              <button
                key={item.id}
                onClick={() => scrollToHeader(item.index)}
                className={`block w-full text-left text-sm py-1.5 px-3 rounded-md hover:bg-gray-100 transition-colors truncate ${
                  item.level === 1
                    ? "font-medium text-gray-900"
                    : "text-gray-500 pl-6"
                }`}
              >
                {item.text || (
                  <span className="italic opacity-50">Empty Heading</span>
                )}
              </button>
            ))}
            {toc.length === 0 && (
              <p className="text-xs text-gray-400 px-3 py-2 italic">
                No headings found
              </p>
            )}
          </nav>
        </aside>

        {/* EDITOR */}
        <main className="flex-1 overflow-y-auto relative scroll-smooth">
          <Editor
            key={docId}
            ref={quillRef}
            onSelectionChange={handleSelectionChange}
            onTextChange={handleTextChange}
          />
        </main>
      </div>

      {/* MEMBERS SIDEBAR */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/20 z-[55]"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      <aside
        className={`fixed top-0 right-0 h-full w-80 bg-white shadow-2xl transform transition-transform duration-300 ease-in-out z-[60] ${
          isSidebarOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-800">
            {sidebarTab === "members" ? "Members" : "Comments"}
          </h2>
          <button
            onClick={() => setIsSidebarOpen(false)}
            className="p-2 text-gray-500 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-4 overflow-y-auto h-[calc(100%-65px)]">
          {sidebarTab === "members" && (
            <div className="space-y-6">
              {/* Current User */}
              {currentUser && (
                <div>
                  <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
                    You
                  </h3>
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-medium">
                      {currentUser.email?.[0].toUpperCase() || (
                        <User size={20} />
                      )}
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
                            <span className="text-green-600 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                              {u.status || "Online"}
                            </span>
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
                <form onSubmit={handleInvite} className="space-y-3">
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
          )}

          {sidebarTab === "comments" && (
            <div className="space-y-6">
              <form onSubmit={handleAddComment} className="space-y-2">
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
                    {quillRef.current?.getText(
                      selection.index,
                      selection.length,
                    )}
                    "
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

              {comments.length === 0 ? (
                <p className="text-sm text-gray-400 italic">No comments yet.</p>
              ) : (
                comments.map((comment) => (
                  <div
                    key={comment.id}
                    className="space-y-2 p-2 -mx-2 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors"
                    onMouseEnter={() => setHighlightedRange(comment.text_range)}
                    onMouseLeave={() => setHighlightedRange(null)}
                    onClick={() => {
                      quillRef.current?.setSelection(
                        comment.text_range.index,
                        0,
                        "user",
                      );
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <div className="h-6 w-6 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 text-xs">
                        {comment.user_email[0].toUpperCase()}
                      </div>
                      <p className="text-sm font-medium">
                        {comment.user_email}
                      </p>
                    </div>
                    {comment.quote && (
                      <blockquote className="border-l-2 border-gray-300 pl-2 text-sm text-gray-500 italic">
                        {comment.quote}
                      </blockquote>
                    )}
                    <p className="text-sm text-gray-800">{comment.content}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

export const Route = createFileRoute("/docs/$docId")({
  component: DocumentEditor,
});
