import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { api, getAuthToken } from "~/lib/api";
import { Document } from "types/document";

export function useDashboard() {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "az">("newest");

  useEffect(() => {
    const fetchDocuments = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const token = await getAuthToken();
        const docs = await api.getDocuments(token);
        setDocuments(docs);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchDocuments();
  }, []);

  const createDocument = async () => {
    try {
      const token = await getAuthToken();
      const { document_id } = await api.createDocument(
        token,
        "Untitled Document",
      );
      navigate({ to: "/docs/$docId", params: { docId: document_id } });
    } catch (err: any) {
      setError(err.message);
    }
  };

  const deleteDocument = async (docId: string) => {
    if (!window.confirm("Are you sure you want to delete this document?"))
      return;
    try {
      const token = await getAuthToken();
      await api.deleteDocument(token, docId);
      setDocuments((prev) => prev.filter((doc) => doc.id !== docId));
    } catch (err: any) {
      setError(err.message);
    }
  };

  const filteredDocuments = useMemo(() => {
    return documents
      .filter((doc) =>
        doc.title.toLowerCase().includes(searchQuery.toLowerCase()),
      )
      .sort((a, b) => {
        if (sortBy === "newest")
          return (
            new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
          );
        if (sortBy === "oldest")
          return (
            new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime()
          );
        if (sortBy === "az") return a.title.localeCompare(b.title);
        return 0;
      });
  }, [documents, searchQuery, sortBy]);

  return {
    documents: filteredDocuments,
    isLoading,
    error,
    viewMode,
    setViewMode,
    searchQuery,
    setSearchQuery,
    sortBy,
    setSortBy,
    createDocument,
    deleteDocument,
  };
}
