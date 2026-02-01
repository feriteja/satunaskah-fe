import { useCallback, useEffect, useRef, useState } from "react";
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
      document_id?: string;
      user_id?: string;
    }
  | {
      type: "PRESENCE_UPDATE";
      payload: PresenceUpdatePayload;
      document_id?: string;
      user_id?: string;
    }
  | {
      type: "COMMENT";
      payload: CommentPayload;
      document_id?: string;
      user_id?: string;
    }
  | {
      type: "CURSOR";
      payload: CursorPayload;
      document_id?: string;
      user_id?: string;
    }
  | {
      type: "METADATA";
      payload: MetadataPayload;
      document_id?: string;
      user_id?: string;
    }
  | {
      type: "COMMENT_UPDATE";
      payload: { id: string };
      document_id?: string;
      user_id?: string;
    }
  | {
      type: "COMMENT_DELETE";
      payload: { id: string };
      document_id?: string;
      user_id?: string;
    };

export interface UserStatus {
  user_id: string;
  name?: string;
  role?: string;
  status?: "online" | "offline";
}

export interface Comment {
  id: string;
  content: string;
  quote: string | null;
  user_id: string;
  created_at: string;
  document_id: string;
  text_range: { index: number; length: number } | null;
  resolved?: boolean;
}

interface Member {
  user_id: string;
  email: string;
  role: string;
}

export interface TocItem {
  id: string;
  text: string;
  level: number;
  index: number;
}

export function useDocumentLogic(docId: string) {
  // 🔑 ref IS the Quill instance
  const quillRef = useRef<any | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const tokenRef = useRef<string | null>(null);
  const isInitializedRef = useRef(false);
  const pendingUpdates = useRef<Array<{ delta: any; isSnapshot: boolean }>>([]);

  const [isConnected, setIsConnected] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [toc, setToc] = useState<TocItem[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [selection, setSelection] = useState<{
    index: number;
    length: number;
  } | null>(null);
  const [selectionBounds, setSelectionBounds] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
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
  const [isLoaded, setIsLoaded] = useState(false);
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const highlightedRangeRef = useRef<{ index: number; length: number } | null>(
    null,
  );

  const removeHighlightFromEditor = useCallback((commentId: string) => {
    const quill = quillRef.current;
    if (!quill) return;

    const delta = quill.getContents();
    let currentPos = 0;

    if (delta && Array.isArray(delta.ops)) {
      delta.ops.forEach((op: any) => {
        const len = typeof op.insert === "string" ? op.insert.length : 1;
        if (op.attributes && op.attributes.comment === commentId) {
          quill.formatText(currentPos, len, "comment", false, "api");
        }
        currentPos += len;
      });
    }
  }, []);

  // -------- TOC --------
  const updateToc = useCallback(() => {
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
  }, []);

  // -------- APPLY REMOTE UPDATE --------
  const processPendingUpdates = useCallback(
    (editor: any) => {
      if (!editor) return;

      while (pendingUpdates.current.length > 0) {
        const update = pendingUpdates.current.shift();
        if (update) {
          if (update.isSnapshot) {
            editor.setContents(update.delta, "silent");
            isInitializedRef.current = true;
            setIsLoaded(true);
            editor.history?.clear();
          } else if (isInitializedRef.current) {
            editor.updateContents(update.delta, "api");
          }
        }
      }
      updateToc();
    },
    [updateToc],
  );

  const applyRemoteUpdate = (delta: any, isSnapshot: boolean) => {
    const editor = quillRef.current;
    if (editor) {
      if (isSnapshot) {
        editor.setContents(delta, "silent");
        isInitializedRef.current = true;
        setIsLoaded(true);
        editor.history?.clear();
      } else if (isInitializedRef.current) {
        editor.updateContents(delta, "api");
      }
      updateToc();
    } else {
      pendingUpdates.current.push({ delta, isSnapshot });
    }
  };

  // -------- CONNECT WEBSOCKET --------
  useEffect(() => {
    if (!docId) return;

    // Reset initialization state when docId changes
    isInitializedRef.current = false;
    setIsLoaded(false);
    pendingUpdates.current = [];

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

      // Fetch members
      const fetchMembers = async () => {
        const response = await fetch(
          `${API_BASE_URL}/api/documents/members?docId=${docId}`,
          { headers: { Authorization: `Bearer ${session.access_token}` } },
        );
        if (response.ok) {
          const data = await response.json();
          if (isMounted) setMembers(data);
        }
      };
      fetchMembers();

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
          const isSnapshot = !msg.user_id;
          applyRemoteUpdate(msg.payload, isSnapshot);
        }

        if (msg.type === "METADATA") {
          setTitle(msg.payload.title);
          setOriginalTitle(msg.payload.title);
        }

        if (msg.type === "PRESENCE_UPDATE") {
          const ids = new Set(
            msg.payload.map((u: any) => u.user_id || u.id || u),
          );
          setOnlineUserIds(ids);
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

        if (msg.type === "COMMENT_UPDATE") {
          setComments((prev) =>
            prev.map((c) =>
              c.id === msg.payload.id ? { ...c, resolved: !c.resolved } : c,
            ),
          );
        }

        if (msg.type === "COMMENT_DELETE") {
          setComments((prev) => prev.filter((c) => c.id !== msg.payload.id));
          removeHighlightFromEditor(msg.payload.id);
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
  }, [docId, removeHighlightFromEditor]);

  // -------- AUTOSAVE ON UNLOAD --------
  const saveDocument = useCallback(() => {
    const quill = quillRef.current;
    const token = tokenRef.current;

    // Ensure we have everything needed to save
    if (!quill || !docId || !token || !isLoaded) {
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
  }, [docId, isLoaded]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      saveDocument();
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [saveDocument]);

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

    // Clear previous highlight if it exists
    if (highlightedRangeRef.current) {
      quill.formatText(
        highlightedRangeRef.current.index,
        highlightedRangeRef.current.length,
        "background",
        false, // remove format
        "silent",
      );
    }

    if (highlightedRange) {
      quill.formatText(
        highlightedRange.index,
        highlightedRange.length,
        "background",
        "#b3d7ff", // A slightly darker blue for better visibility
        "silent",
      );
    }
    // Store the current range for the next cleanup
    highlightedRangeRef.current = highlightedRange;
  }, [highlightedRange]);

  const setQuillRef = useCallback(
    (node: any) => {
      quillRef.current = node;
      if (node) {
        processPendingUpdates(node);
      }
    },
    [processPendingUpdates],
  );

  const findRangeForComment = useCallback(
    (commentId: string): { index: number; length: number } | null => {
      const quill = quillRef.current;
      if (!quill) return null;

      const delta = quill.getContents();
      let currentPos = 0;
      let startPos: number | null = null;
      let totalLength = 0;

      for (const op of delta.ops || []) {
        const len = typeof op.insert === "string" ? op.insert.length : 1;
        // Use loose equality to handle potential string/number mismatches
        if (op.attributes && op.attributes.comment == commentId) {
          if (startPos === null) {
            startPos = currentPos;
          }
          totalLength += len;
        } else if (startPos !== null) {
          break;
        }
        currentPos += len;
      }

      if (startPos !== null) {
        return { index: startPos, length: totalLength };
      }

      return null;
    },
    [],
  );

  const handleCommentCardHover = useCallback(
    (commentId: string | null) => {
      if (!commentId) {
        setHighlightedRange(null);
        return;
      }
      let range = findRangeForComment(commentId);

      // Fallback: If not found in document (e.g. legacy comment), use static text_range
      if (!range) {
        const comment = comments.find((c) => c.id === commentId);
        if (comment?.text_range) {
          range = comment.text_range;
        }
      }
      setHighlightedRange(range);
    },
    [findRangeForComment, comments],
  );

  const handleCommentCardClick = useCallback(
    (commentId: string) => {
      let range = findRangeForComment(commentId);

      // Fallback: If not found in document (e.g. legacy comment), use static text_range
      if (!range) {
        const comment = comments.find((c) => c.id === commentId);
        if (comment?.text_range) {
          range = comment.text_range;
        }
      }

      if (range) {
        const quill = quillRef.current;
        quill?.focus();
        quill?.setSelection(range.index, range.length, "user");

        if (quill && mainRef.current) {
          // Use setTimeout to ensure layout is stable and scroll happens after focus
          setTimeout(() => {
            const bounds = quill.getBounds(range.index, range.length);
            if (bounds && mainRef.current) {
              mainRef.current.scrollTo({
                top:
                  bounds.top +
                  bounds.height / 2 -
                  mainRef.current.clientHeight / 2,
                behavior: "smooth",
              });
            }
          }, 0);
        }
      }
    },
    [findRangeForComment, comments],
  );

  // -------- LOCAL TEXT/SELECTION CHANGE --------
  const handleTextChange = (delta: any, _oldDelta: any, source: string) => {
    updateToc();

    if (source !== "user" || !isLoaded) return;

    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: "UPDATE",
          document_id: docId,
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
    if (source === "user") {
      if (range && range.length > 0) {
        setSelection(range);

        // Calculate bounds for floating comment button
        const quill = quillRef.current;
        const main = mainRef.current;
        if (quill && main) {
          const bounds = quill.getBounds(range.index, range.length);
          const editorRect = quill.root.getBoundingClientRect();
          const mainRect = main.getBoundingClientRect();

          setSelectionBounds({
            top: editorRect.top - mainRect.top + main.scrollTop + bounds.top,
            left:
              editorRect.left - mainRect.left + main.scrollLeft + bounds.left,
            width: bounds.width,
            height: bounds.height,
          });
        }
      } else if (range && range.length === 0) {
        setSelection(null);
        setSelectionBounds(null);
      } else if (!range) {
        // Blur: keep selection but hide floating button
        setSelectionBounds(null);
      }
    } else {
      setSelection(null);
      setSelectionBounds(null);
    }

    // Handle comment selection
    if (source === "user" && range) {
      const quill = quillRef.current;
      if (quill) {
        const formats = quill.getFormat(range.index);
        if (formats.comment) {
          setActiveCommentId(formats.comment);
          setIsSidebarOpen(true);
          setSidebarTab("comments");
        } else {
          setActiveCommentId(null);
        }
      }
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
          document_id: docId,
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
    const form = e.currentTarget;
    const quill = quillRef.current;
    const formData = new FormData(form);
    const content = formData.get("content") as string;

    if (!content || !selection || !quill) return;

    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      const quote = quill.getText(selection.index, selection.length);

      const payload = {
        document_id: docId,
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

      const newComment = await response.json();

      // Paint the comment ID onto the text so it moves with the content
      if (newComment && newComment.id) {
        console.log("Formatting text with comment ID:", newComment.id);
        quill.formatText(
          selection.index,
          selection.length,
          "comment",
          newComment.id,
          "user",
        );
      }

      setComments((prev) => [...prev, newComment]);
      form.reset();
      quill.setSelection(null); // deselect text
    } catch (error) {
      console.error("Failed to add comment:", error);
      alert((error as Error).message);
    }
  };

  // -------- DELETE COMMENT --------
  const handleDeleteComment = async (commentId: string) => {
    if (!confirm("Are you sure you want to delete this comment?")) return;

    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Not authenticated");

      const response = await fetch(
        `${API_BASE_URL}/api/documents/comments/delete?commentId=${commentId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!response.ok) {
        throw new Error("Failed to delete comment");
      }

      setComments((prev) => prev.filter((c) => c.id !== commentId));
      removeHighlightFromEditor(commentId);
    } catch (error) {
      console.error("Failed to delete comment:", error);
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
        body: JSON.stringify({ document_id: docId, email, role }),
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

  // -------- DERIVED STATE --------
  const allMembersStatus: UserStatus[] = members.map((m) => ({
    user_id: m.user_id,
    name: m.email,
    role: m.role,
    status: onlineUserIds.has(m.user_id) ? "online" : "offline",
  }));

  const onlineMembers = allMembersStatus.filter((m) => m.status === "online");

  const sidebarMembers = allMembersStatus.filter(
    (m) => m.user_id !== currentUser?.id,
  );

  return {
    // refs
    mainRef,
    quillRef,
    setQuillRef,

    // state
    isConnected,
    currentUser,
    onlineMembers,
    sidebarMembers,
    isSidebarOpen,
    toc,
    comments,
    selection,
    selectionBounds,
    highlightedRange,
    sidebarTab,
    title,
    originalTitle,
    isLoaded,
    activeCommentId,

    // setters
    setIsSidebarOpen,
    setSidebarTab,
    setTitle,

    // handlers
    handleRename,
    handleAddComment,
    handleInvite,
    handleSelectionChange,
    handleTextChange,
    scrollToHeader,
    handleCommentCardHover,
    handleCommentCardClick,
    handleDeleteComment,
    saveDocument,
  };
}
