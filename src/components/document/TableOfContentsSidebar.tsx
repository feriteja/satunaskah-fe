import { List } from "lucide-react";

interface TocItem {
  id: string;
  text: string;
  level: number;
  index: number;
}

interface TableOfContentsSidebarProps {
  toc: TocItem[];
  onItemClick: (index: number) => void;
}

export function TableOfContentsSidebar({
  toc,
  onItemClick,
}: TableOfContentsSidebarProps) {
  return (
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
            onClick={() => onItemClick(item.index)}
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
  );
}
