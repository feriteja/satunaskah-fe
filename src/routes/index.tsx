import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { FilePlus, Loader2, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "~/lib/supabase";

const BACKEND_HOST = import.meta.env.VITE_BASE_URL || "localhost:8080";
const API_BASE_URL = `http://${BACKEND_HOST}`;

interface Document {
  id: string;
  title: string;
  updated_at: string;
}

async function getDocuments(token: string): Promise<Document[]> {
  const response = await fetch(`${API_BASE_URL}/api/documents`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error("Failed to fetch documents");
  return await response.json();
}

async function createDocument(
  token: string,
  title: string,
): Promise<{ doc_id: string }> {
  console.log({ token, title });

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
}

async function deleteDocument(token: string, docId: string): Promise<void> {
  const response = await fetch(
    `${API_BASE_URL}/api/documents/delete?docId=${docId}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!response.ok) throw new Error("Failed to delete document");
}

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDocuments = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) throw new Error("Not authenticated");
      const docs = await getDocuments(session.access_token);
      setDocuments(docs);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  const handleCreateDocument = async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      console.log({ session });

      if (!session) throw new Error("Not authenticated");
      const { doc_id } = await createDocument(
        session.access_token,
        "Untitled Document",
      );
      navigate({ to: "/docs/$docId", params: { docId: doc_id } });
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    if (window.confirm("Are you sure you want to delete this document?")) {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) throw new Error("Not authenticated");
        await deleteDocument(session.access_token, docId);
        setDocuments((prev) => prev.filter((doc) => doc.id !== docId));
      } catch (err: any) {
        setError(err.message);
      }
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-4xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-800">My Documents</h1>
        <button
          onClick={handleCreateDocument}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors shadow-sm"
        >
          <FilePlus size={18} />
          <span>New Document</span>
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded bg-red-50 p-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center items-center p-10">
          <Loader2 className="animate-spin text-gray-400" size={32} />
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow border border-gray-200/60">
          <ul className="divide-y divide-gray-200">
            {documents.length === 0 ? (
              <li className="p-6 text-center text-gray-500">
                No documents found. Create one to get started!
              </li>
            ) : (
              documents.map((doc) => (
                <li
                  key={doc.id}
                  className="p-4 flex justify-between items-center hover:bg-gray-50 transition-colors"
                >
                  <div>
                    <Link
                      to="/docs/$docId"
                      params={{ docId: doc.id }}
                      className="font-medium text-blue-600 hover:underline"
                    >
                      {doc.title}
                    </Link>
                    <p className="text-sm text-gray-500 mt-1">
                      Last updated: {new Date(doc.updated_at).toLocaleString()}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDeleteDocument(doc.id)}
                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                    title="Delete document"
                  >
                    <Trash2 size={18} />
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
