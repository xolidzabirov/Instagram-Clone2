"use client";

import { FiSearch } from "react-icons/fi";
import { ExploreGrid } from "@/widgets/explore-grid";
import { useNavigationStore } from "@/widgets/navigation";

export function ExplorePage() {
  const togglePanel = useNavigationStore((s) => s.togglePanel);

  return (
    <div className="w-full max-w-[975px] py-4 px-3 sm:px-4 flex flex-col gap-4">
      {/* Search bar on phones (opens search panel) */}
      <div className="md:hidden">
        <button
          type="button"
          onClick={() => togglePanel("search")}
          className="w-full flex items-center gap-2.5 px-4 py-2.5 bg-secondary/50 rounded-xl text-sm text-muted-foreground hover:bg-secondary transition-colors"
        >
          <FiSearch className="size-4" />
          <span>Поиск...</span>
        </button>
      </div>

      {/* Explore Mosaic Grid */}
      <ExploreGrid />
    </div>
  );
}
