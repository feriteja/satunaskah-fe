"use client";

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { MessageSquarePlus } from "lucide-react";
import { lazy, Suspense } from "react";
import { CollaborationSidebar } from "~/components/document/CollaborationSidebar";
import { DocumentHeader } from "~/components/document/DocumentHeader";
import { TableOfContentsSidebar } from "~/components/document/TableOfContentsSidebar";
import { useDocumentLogic } from "~/hooks/useDocumentLogic";

const Editor = lazy(() => import("~/components/Editor"));

// ---------------- PAGE ----------------
function DocumentEditor() {
  const { docId } = Route.useParams();
  const navigate = useNavigate();
  const {
    mainRef,
    quillRef,
    setQuillRef,
    isConnected,
    currentUser,
    onlineMembers,
    sidebarMembers,
    isSidebarOpen,
    toc,
    comments,
    selection,
    selectionBounds,
    sidebarTab,
    title,
    originalTitle,
    isLoaded,
    activeCommentId,
    setIsSidebarOpen,
    setSidebarTab,
    setTitle,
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
  } = useDocumentLogic(docId);

  // -------- UI --------
  return (
    <div className="flex flex-col h-screen bg-[#F0F2F5] document-editor-page">
      <DocumentHeader
        isConnected={isConnected}
        title={title}
        originalTitle={originalTitle}
        onTitleChange={handleRename}
        setTitle={setTitle}
        activeUsers={onlineMembers}
        onShowComments={() => {
          setSidebarTab("comments");
          setIsSidebarOpen(true);
        }}
        onShowMembers={() => {
          setSidebarTab("members");
          setIsSidebarOpen(true);
        }}
        isSidebarOpen={isSidebarOpen}
        sidebarTab={sidebarTab}
        onBack={() => {
          saveDocument();
          navigate({ to: "/" });
        }}
      />

      <div className="flex flex-1 overflow-hidden">
        <TableOfContentsSidebar toc={toc} onItemClick={scrollToHeader} />

        {/* EDITOR */}
        <main
          ref={mainRef}
          className="flex-1 overflow-y-auto relative scroll-smooth"
        >
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center text-gray-400">
                Loading Editor...
              </div>
            }
          >
            <Editor
              key={docId}
              ref={setQuillRef}
              readOnly={!isLoaded}
              onSelectionChange={handleSelectionChange}
              onTextChange={handleTextChange}
            />
          </Suspense>

          {/* Floating Comment Button */}
          {selectionBounds && (
            <button
              className="absolute z-50 bg-white shadow-lg border border-gray-200 rounded-full p-2 hover:bg-blue-50 text-gray-600 hover:text-blue-600 transition-all duration-200 animate-in fade-in zoom-in"
              style={{
                top: selectionBounds.top - 50, // Position above the selection
                left: selectionBounds.left + selectionBounds.width / 2 - 20, // Center horizontally
              }}
              onClick={() => {
                setIsSidebarOpen(true);
                setSidebarTab("comments");
              }}
              title="Add comment"
            >
              <MessageSquarePlus size={20} />
            </button>
          )}
        </main>
      </div>

      <CollaborationSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        activeTab={sidebarTab}
        currentUser={currentUser}
        activeUsers={sidebarMembers}
        comments={comments}
        selection={selection}
        activeCommentId={activeCommentId}
        quillRef={quillRef}
        onInvite={handleInvite}
        onAddComment={handleAddComment}
        onCommentHover={handleCommentCardHover}
        onCommentClick={handleCommentCardClick}
        onDeleteComment={handleDeleteComment}
      />
    </div>
  );
}

export const Route = createFileRoute("/docs/$docId")({
  component: DocumentEditor,
});
