"use client";

import { Loader2, X } from "lucide-react";

export function FloatingActionBar({ selectedCount, onDelete, onClear, isDeleting, showDelete = true }) {
  if (!selectedCount) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 flex justify-center pb-6 pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-4 rounded-xl border border-gray-200 bg-white px-5 py-3 shadow-xl">
        <span className="text-sm font-medium text-gray-700 whitespace-nowrap">
          {selectedCount} selected
        </span>
        {showDelete && <>
          <div className="h-5 w-px bg-gray-200" />
          <button
            onClick={onDelete}
            disabled={isDeleting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-red-600 disabled:opacity-50"
          >
            {isDeleting && <Loader2 className="size-4 animate-spin" />}
            {isDeleting ? "Deleting…" : "Delete"}
          </button>
        </>}
        <button
          onClick={onClear}
          className="flex items-center justify-center rounded-md p-1 text-gray-400 transition-colors hover:text-gray-600"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
