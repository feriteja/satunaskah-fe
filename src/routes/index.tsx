import { createFileRoute, Link } from "@tanstack/react-router";
import { User } from "@supabase/supabase-js";
import {
  FilePlus,
  LayoutGrid,
  List as ListIcon,
  Loader2,
  Search,
  Plus,
  LogIn,
} from "lucide-react";
import { useEffect, useState } from "react";
import { DocumentCard } from "~/components/DocumentCard";
import { useDashboard } from "~/hooks/useDashboard";
import { supabase } from "~/lib/supabase";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const {
    documents,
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
  } = useDashboard();

  return (
    <div className="min-h-screen bg-slate-50/50 text-slate-900 font-sans selection:bg-violet-100 selection:text-violet-900">
      {/* Navbar */}
      <nav className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-slate-200/50 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between transition-all">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-violet-600 rounded-lg flex items-center justify-center text-white font-bold text-lg shadow-sm">
            S
          </div>
          <span className="text-xl font-bold text-slate-900 tracking-tight">
            Satunaskah
          </span>
        </div>
        <div className="flex items-center gap-4">
          {user ? (
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-slate-600 hidden sm:block">
                {user.email}
              </span>
              <button
                onClick={() => supabase.auth.signOut()}
                className="text-sm font-semibold text-slate-500 hover:text-slate-900 transition-colors"
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-sm font-semibold transition-all"
            >
              <LogIn size={16} />
              <span>Sign In</span>
            </Link>
          )}
        </div>
      </nav>

      {/* Decorative background elements */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] rounded-full bg-violet-100/40 blur-3xl" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[600px] h-[600px] rounded-full bg-blue-50/40 blur-3xl" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 mb-2 bg-clip-text text-transparent bg-gradient-to-r from-slate-900 to-slate-700">
              Dashboard
            </h1>
            <p className="text-lg text-slate-500 font-medium">
              Manage your documents and ideas.
            </p>
          </div>
          <button
            onClick={createDocument}
            disabled={!user}
            className="group inline-flex items-center justify-center gap-2 bg-violet-700 hover:bg-violet-600 text-white px-6 py-3 rounded-2xl font-semibold shadow-lg shadow-slate-200 transition-all transform active:scale-95 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            <div className="bg-white/20 rounded-lg p-1 group-hover:bg-white/30 transition-colors">
              <Plus size={18} strokeWidth={3} />
            </div>
            <span>New Document</span>
          </button>
        </header>

        {/* Controls Toolbar */}
        <div className="sticky top-4 z-20 flex flex-col sm:flex-row gap-4 mb-10 justify-between items-center bg-white/80 backdrop-blur-xl p-2 rounded-2xl border border-white/20 shadow-sm ring-1 ring-slate-900/5 transition-all">
          <div className="relative w-full sm:flex-1 sm:max-w-lg group">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <Search
                size={18}
                className="text-slate-400 group-focus-within:text-violet-500 transition-colors"
              />
            </div>
            <input
              type="text"
              placeholder="Search documents..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="block w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500/50 focus:bg-white transition-all font-medium"
            />
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end px-2">
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="appearance-none py-2 pl-3 pr-8 bg-transparent hover:bg-slate-100/50 rounded-lg text-sm font-semibold text-slate-600 focus:outline-none cursor-pointer transition-colors"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="az">A-Z</option>
              </select>
            </div>

            <div className="h-6 w-px bg-slate-200" />

            <div className="flex bg-slate-100/50 p-1 rounded-xl gap-1">
              <button
                onClick={() => setViewMode("grid")}
                className={`p-2 rounded-lg transition-all ${
                  viewMode === "grid"
                    ? "bg-white text-violet-600 shadow-sm ring-1 ring-black/5"
                    : "text-slate-400 hover:text-slate-600 hover:bg-slate-200/50"
                }`}
              >
                <LayoutGrid size={18} />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`p-2 rounded-lg transition-all ${
                  viewMode === "list"
                    ? "bg-white text-violet-600 shadow-sm ring-1 ring-black/5"
                    : "text-slate-400 hover:text-slate-600 hover:bg-slate-200/50"
                }`}
              >
                <ListIcon size={18} />
              </button>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-8 p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl flex items-center gap-3 animate-in slide-in-from-top-2">
            <div className="w-2 h-2 bg-red-500 rounded-full" />
            <span className="font-medium">{error}</span>
          </div>
        )}

        {/* Content */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-32">
            <Loader2 className="animate-spin text-violet-600 mb-4" size={40} />
            <p className="text-slate-400 font-medium animate-pulse">
              Loading your workspace...
            </p>
          </div>
        ) : (
          <div className="animate-in fade-in duration-500 slide-in-from-bottom-4">
            {documents.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-32 px-4 bg-white/50 backdrop-blur-sm rounded-[2rem] border-2 border-dashed border-slate-200/60 text-center hover:border-violet-200/60 transition-colors group">
                <div className="w-24 h-24 bg-gradient-to-br from-violet-50 to-fuchsia-50 text-violet-500 rounded-3xl flex items-center justify-center mb-6 shadow-sm group-hover:scale-110 transition-transform duration-300">
                  <FilePlus size={40} strokeWidth={1.5} />
                </div>
                <h3 className="text-2xl font-bold text-slate-900 mb-3">
                  {searchQuery ? "No matches found" : "Start your journey"}
                </h3>
                <p className="text-slate-500 max-w-md mb-8 text-lg leading-relaxed">
                  {searchQuery
                    ? "We couldn't find any documents matching your search. Try different keywords."
                    : "Your workspace is looking a bit empty. Create your first document to start capturing your ideas."}
                </p>
                <button
                  onClick={createDocument}
                  disabled={!user}
                  className="text-violet-600 font-bold hover:text-violet-700 hover:underline text-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline"
                >
                  Create a document <span className="text-xl">&rarr;</span>
                </button>
              </div>
            ) : (
              <div
                className={
                  viewMode === "grid"
                    ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
                    : "flex flex-col gap-3"
                }
              >
                {documents.map((doc) => (
                  <DocumentCard
                    key={doc.id}
                    doc={doc}
                    viewMode={viewMode}
                    onDelete={deleteDocument}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
