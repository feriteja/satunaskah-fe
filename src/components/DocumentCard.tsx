import { Link } from "@tanstack/react-router";
import { Clock, FileText, Trash2 } from "lucide-react";
import { useState } from "react";
import { Document } from "types/document";

interface DocumentCardProps {
  doc: Document;
  viewMode: "grid" | "list";
  onDelete: (id: string) => void;
}

export function DocumentCard({ doc, viewMode, onDelete }: DocumentCardProps) {
  const [showCollaborators, setShowCollaborators] = useState(false);

  return (
    <div
      className={`group relative bg-white border border-slate-100 shadow-[0_2px_8px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_24px_rgba(0,0,0,0.08)] hover:border-violet-100 transition-all duration-300 ease-out ${
        viewMode === "grid"
          ? "rounded-3xl p-5 flex flex-col h-64"
          : "rounded-2xl p-4 flex items-center gap-5"
      }`}
      style={{ zIndex: showCollaborators ? 20 : undefined }}
    >
      {doc.is_owner === false && (
        <span className="absolute top-5 right-5 bg-orange-50 text-orange-600 text-[10px] font-bold px-2.5 py-1 rounded-full tracking-wide z-10 border border-orange-100">
          SHARED
        </span>
      )}

      <div
        className={viewMode === "grid" ? "flex items-center gap-3 mb-3" : ""}
      >
        <div
          className={`${
            viewMode === "grid"
              ? "w-10 h-10 rounded-xl"
              : "w-12 h-12 rounded-xl"
          } bg-gradient-to-br from-violet-50 to-fuchsia-50 text-violet-600 flex items-center justify-center flex-shrink-0 border border-violet-100/50 shadow-sm group-hover:scale-105 transition-transform duration-300`}
        >
          <FileText size={viewMode === "grid" ? 20 : 24} strokeWidth={1.5} />
        </div>

        {viewMode === "grid" && (
          <Link
            to="/docs/$docId"
            params={{ docId: doc.id }}
            className="flex-1 min-w-0"
          >
            <h3
              className="font-bold text-slate-800 group-hover:text-violet-700 transition-colors truncate text-lg"
              title={doc.title}
            >
              {doc.title}
            </h3>
          </Link>
        )}
      </div>

      <Link
        to="/docs/$docId"
        params={{ docId: doc.id }}
        className={`flex-1 min-w-0 ${
          viewMode === "grid" ? "" : "flex flex-col"
        }`}
      >
        {viewMode === "list" && (
          <h3
            className="font-bold text-slate-800 group-hover:text-violet-700 transition-colors truncate text-lg"
            title={doc.title}
          >
            {doc.title}
          </h3>
        )}
        {viewMode === "grid" && (
          <p className="text-slate-500 text-sm leading-relaxed line-clamp-3 mb-4 font-medium opacity-80">
            {doc.snippet || "Click to open and start writing in this document."}
          </p>
        )}
        {viewMode === "list" && (
          <div className="flex items-center gap-4 text-xs text-slate-400 font-medium mt-1">
            <span className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-md">
              <Clock size={12} />
              {new Date(doc.updated_at).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}
            </span>
            <span className="hidden sm:inline">ID: {doc.id.slice(0, 6)}</span>
          </div>
        )}
      </Link>

      {viewMode === "grid" ? (
        <div className="mt-auto pt-4 border-t border-slate-50 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs text-slate-400 font-medium bg-slate-50 px-2 py-1 rounded-md">
            <Clock size={12} />
            {new Date(doc.updated_at).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            })}
          </span>

          <div className="flex items-center gap-2">
            {doc.collab && doc.collab.length > 0 && (
              <div
                className="relative flex -space-x-2 cursor-pointer hover:opacity-80 transition-opacity"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setShowCollaborators(!showCollaborators);
                }}
              >
                {doc.collab.slice(0, 3).map((c) => (
                  <div
                    key={c.id}
                    className="h-6 w-6 rounded-full ring-2 ring-white bg-white flex items-center justify-center text-[10px] font-bold text-violet-600 uppercase flex-shrink-0 shadow-sm overflow-hidden"
                    title={c.name}
                  >
                    {c.avatar ? (
                      <img
                        src={c.avatar}
                        alt={c.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      (c.name || "?")[0]
                    )}
                  </div>
                ))}
                {doc.collab.length > 3 && (
                  <div className="h-6 w-6 rounded-full ring-2 ring-white bg-slate-50 flex items-center justify-center text-[9px] font-bold text-slate-500">
                    +{doc.collab.length - 3}
                  </div>
                )}

                {showCollaborators && (
                  <div
                    className="absolute bottom-full right-0 mb-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-100 p-2 z-50 animate-in fade-in zoom-in-95 duration-200 origin-bottom-right cursor-default"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="px-2 py-1.5 border-b border-slate-50 mb-1">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Collaborators
                      </h4>
                    </div>
                    <div className="max-h-48 overflow-y-auto space-y-1">
                      {doc.collab.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center gap-2 p-1.5 hover:bg-slate-50 rounded-lg transition-colors"
                        >
                          <div className="h-6 w-6 rounded-full ring-1 ring-slate-100 bg-slate-50 flex items-center justify-center text-[10px] font-bold text-slate-500 uppercase flex-shrink-0 overflow-hidden">
                            {c.avatar ? (
                              <img
                                src={c.avatar}
                                alt={c.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              (c.name || "?")[0]
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-medium text-slate-700 truncate">
                              {c.name}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate capitalize">
                              {c.role}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete(doc.id);
              }}
              className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all opacity-0 group-hover:opacity-100"
              title="Delete document"
            >
              <Trash2 size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(doc.id);
          }}
          className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all opacity-0 group-hover:opacity-100"
          title="Delete document"
        >
          <Trash2 size={18} strokeWidth={1.5} />
        </button>
      )}
    </div>
  );
}
