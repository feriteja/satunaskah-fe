import { Document } from "types/document";
import { supabase } from "~/lib/supabase";

const BACKEND_HOST = import.meta.env.VITE_BASE_URL || "localhost:8080";
const API_BASE_URL = `http://${BACKEND_HOST}`;

export const getAuthToken = async () => {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("Not authenticated");
  return session.access_token;
};

export const api = {
  getDocuments: async (token: string): Promise<Document[]> => {
    const response = await fetch(`${API_BASE_URL}/api/documents`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error("Failed to fetch documents");
    return await response.json();
  },

  createDocument: async (
    token: string,
    title: string,
  ): Promise<{ document_id: string }> => {
    const response = await fetch(`${API_BASE_URL}/api/documents/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ title }),
    });
    if (!response.ok) throw new Error("Failed to create document");
    return await response.json();
  },

  deleteDocument: async (token: string, docId: string): Promise<void> => {
    const response = await fetch(
      `${API_BASE_URL}/api/documents/delete?docId=${docId}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    if (!response.ok) throw new Error("Failed to delete document");
  },
};
