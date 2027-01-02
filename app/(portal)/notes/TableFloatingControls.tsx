"use client";

import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import {
  BetweenHorizontalEnd,
  BetweenHorizontalStart,
  BetweenVerticalEnd,
  BetweenVerticalStart,
  Merge,
  MoreVertical,
  Plus,
  Split,
  TableProperties,
  Trash2,
} from "lucide-react";

type TableCoords = {
  colTop: number;
  colLeft: number;
  rowTop: number;
  rowLeft: number;
};

type TableFloatingControlsProps = {
  editor: Editor | null;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  selectionTick: number;
};

export function TableFloatingControls({
  editor,
  scrollContainerRef,
  selectionTick,
}: TableFloatingControlsProps) {
  const [coords, setCoords] = useState<TableCoords | null>(null);
  const [openMenu, setOpenMenu] = useState<"col" | "row" | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const colHandleRef = useRef<HTMLDivElement | null>(null);
  const rowHandleRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function updateCoords() {
      if (!editor || !editor.isActive("table") || editor.isDestroyed) {
        setCoords(null);
        setOpenMenu(null);
        return;
      }

      try {
        const { from } = editor.state.selection;
        const domAtPos = editor.view.domAtPos(from);
        const startNode =
          domAtPos.node.nodeType === Node.ELEMENT_NODE
            ? (domAtPos.node as Element)
            : domAtPos.node.parentElement;

        const cell = startNode?.closest("td, th");
        const table = cell?.closest("table");
        if (!cell || !table) {
          setCoords(null);
          return;
        }

        const cellRect = cell.getBoundingClientRect();
        const tableRect = table.getBoundingClientRect();

        setCoords({
          colTop: tableRect.top - 28,
          colLeft: cellRect.left + cellRect.width / 2,
          rowTop: cellRect.top + cellRect.height / 2,
          rowLeft: tableRect.left - 30,
        });
      } catch {
        setCoords(null);
      }
    }

    updateCoords();

    const scrollEl = scrollContainerRef.current;
    scrollEl?.addEventListener("scroll", updateCoords, { passive: true });
    window.addEventListener("resize", updateCoords);

    return () => {
      scrollEl?.removeEventListener("scroll", updateCoords);
      window.removeEventListener("resize", updateCoords);
    };
  }, [editor, scrollContainerRef, selectionTick]);

  // Close open menu on outside click or Escape
  useEffect(() => {
    if (!openMenu) return;

    function handleMouseDown(e: MouseEvent) {
      const target = e.target as Node;
      if (
        menuRef.current?.contains(target) ||
        colHandleRef.current?.contains(target) ||
        rowHandleRef.current?.contains(target)
      ) {
        return;
      }
      setOpenMenu(null);
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenMenu(null);
    }

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenu]);

  if (!editor || !coords) return null;

  function toggleMenu(which: "col" | "row", anchor: HTMLDivElement | null) {
    if (openMenu === which) {
      setOpenMenu(null);
      return;
    }
    if (anchor) {
      const rect = anchor.getBoundingClientRect();
      const menuWidth = 208;
      const clampedLeft = Math.min(
        rect.left,
        Math.max(8, window.innerWidth - menuWidth - 8)
      );
      setMenuPos({
        top: Math.min(rect.bottom + 6, window.innerHeight - 280),
        left: clampedLeft,
      });
    }
    setOpenMenu(which);
  }

  return (
    <>
      {/* Column handle above active column */}
      <div
        ref={colHandleRef}
        style={{ top: coords.colTop, left: coords.colLeft }}
        className="fixed z-40 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-accent/25 bg-rail/95 px-1 py-0.5 shadow-md shadow-black/30 backdrop-blur-sm"
      >
        <button
          type="button"
          title="Column options"
          aria-label="Column options"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggleMenu("col", colHandleRef.current)}
          className={`rounded-full p-0.5 transition cursor-pointer ${
            openMenu === "col"
              ? "bg-accent text-btn-ink"
              : "text-subtle hover:bg-white/10 hover:text-white"
          }`}
        >
          <MoreVertical className="h-3.5 w-3.5" />
        </button>
        <span className="h-3 w-px bg-white/10" />
        <button
          type="button"
          title="Insert column right"
          aria-label="Insert column right"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().addColumnAfter().run()}
          className="rounded-full p-0.5 text-subtle transition hover:bg-accent/20 hover:text-accent cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Row handle left of active row */}
      <div
        ref={rowHandleRef}
        style={{ top: coords.rowTop, left: coords.rowLeft }}
        className="fixed z-40 flex -translate-y-1/2 flex-col items-center gap-0.5 rounded-full border border-accent/25 bg-rail/95 px-0.5 py-1 shadow-md shadow-black/30 backdrop-blur-sm"
      >
        <button
          type="button"
          title="Row options"
          aria-label="Row options"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggleMenu("row", rowHandleRef.current)}
          className={`rounded-full p-0.5 transition cursor-pointer ${
            openMenu === "row"
              ? "bg-accent text-btn-ink"
              : "text-subtle hover:bg-white/10 hover:text-white"
          }`}
        >
          <MoreVertical className="h-3.5 w-3.5" />
        </button>
        <span className="h-px w-3 bg-white/10" />
        <button
          type="button"
          title="Insert row below"
          aria-label="Insert row below"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().addRowAfter().run()}
          className="rounded-full p-0.5 text-subtle transition hover:bg-accent/20 hover:text-accent cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Floating Column / Row Menu */}
      {openMenu && (
        <div
          ref={menuRef}
          style={{ top: menuPos.top, left: menuPos.left }}
          className="fixed z-50 w-52 overflow-hidden rounded-2xl border border-white/10 bg-surface-elevated p-1.5 text-xs text-text-soft shadow-2xl shadow-black/50"
        >
          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-accent">
            {openMenu === "col" ? "Column actions" : "Row actions"}
          </p>

          {openMenu === "col" ? (
            <div className="space-y-0.5">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  editor.chain().focus().addColumnBefore().run();
                  setOpenMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <BetweenVerticalStart className="h-3.5 w-3.5 text-accent" />
                Insert column left
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  editor.chain().focus().addColumnAfter().run();
                  setOpenMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <BetweenVerticalEnd className="h-3.5 w-3.5 text-accent" />
                Insert column right
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  editor.chain().focus().deleteColumn().run();
                  setOpenMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-red-200 hover:bg-red-500/15 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete column
              </button>

              <div className="my-1 border-t border-white/10" />

              <button
                type="button"
                disabled={!editor.can().mergeCells()}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  editor.chain().focus().mergeCells().run();
                  setOpenMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/10 hover:text-white disabled:opacity-40 cursor-pointer disabled:cursor-default"
              >
                <Merge className="h-3.5 w-3.5 text-subtle" />
                Merge cells
              </button>
              <button
                type="button"
                disabled={!editor.can().splitCell()}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  editor.chain().focus().splitCell().run();
                  setOpenMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/10 hover:text-white disabled:opacity-40 cursor-pointer disabled:cursor-default"
              >
                <Split className="h-3.5 w-3.5 text-subtle" />
                Split cell
              </button>

              <div className="my-1 border-t border-white/10" />

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  editor.chain().focus().deleteTable().run();
                  setOpenMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-red-300 hover:bg-red-500/20 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete table
              </button>
            </div>
          ) : (
            <div className="space-y-0.5">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  editor.chain().focus().addRowBefore().run();
                  setOpenMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <BetweenHorizontalStart className="h-3.5 w-3.5 text-accent" />
                Insert row above
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  editor.chain().focus().addRowAfter().run();
                  setOpenMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <BetweenHorizontalEnd className="h-3.5 w-3.5 text-accent" />
                Insert row below
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  editor.chain().focus().toggleHeaderRow().run();
                  setOpenMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <TableProperties className="h-3.5 w-3.5 text-subtle" />
                Toggle header row
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  editor.chain().focus().deleteRow().run();
                  setOpenMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-red-200 hover:bg-red-500/15 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete row
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
