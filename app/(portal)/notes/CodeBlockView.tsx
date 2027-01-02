"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { common, createLowlight } from "lowlight";
import { Check, ChevronDown, Copy, Search } from "lucide-react";

const lowlight = createLowlight(common);

export type CodeLanguageOption = {
  value: string;
  label: string;
};

const CODE_LANGUAGES: CodeLanguageOption[] = [
  { value: "", label: "Plain text" },
  { value: "bash", label: "Bash" },
  { value: "c", label: "C" },
  { value: "cpp", label: "C++" },
  { value: "csharp", label: "C#" },
  { value: "css", label: "CSS" },
  { value: "diff", label: "Diff" },
  { value: "go", label: "Go" },
  { value: "graphql", label: "GraphQL" },
  { value: "ini", label: "INI" },
  { value: "java", label: "Java" },
  { value: "javascript", label: "JavaScript" },
  { value: "json", label: "JSON" },
  { value: "kotlin", label: "Kotlin" },
  { value: "less", label: "Less" },
  { value: "lua", label: "Lua" },
  { value: "makefile", label: "Makefile" },
  { value: "markdown", label: "Markdown" },
  { value: "objectivec", label: "Objective-C" },
  { value: "perl", label: "Perl" },
  { value: "php", label: "PHP" },
  { value: "python", label: "Python" },
  { value: "r", label: "R" },
  { value: "ruby", label: "Ruby" },
  { value: "rust", label: "Rust" },
  { value: "scss", label: "SCSS" },
  { value: "shell", label: "Shell" },
  { value: "sql", label: "SQL" },
  { value: "swift", label: "Swift" },
  { value: "typescript", label: "TypeScript" },
  { value: "xml", label: "HTML / XML" },
  { value: "yaml", label: "YAML" },
];

function getCursorLineAndColumn(
  editor: NodeViewProps["editor"],
  getPos: NodeViewProps["getPos"],
  nodeText: string
): { line: number; column: number } {
  const pos = typeof getPos === "function" ? getPos() : undefined;
  if (typeof pos !== "number") return { line: 1, column: 1 };

  const { from } = editor.state.selection;
  const contentStart = pos + 1;
  const contentEnd = contentStart + nodeText.length;

  if (from < contentStart || from > contentEnd) {
    return { line: 1, column: 1 };
  }

  const beforeCursor = nodeText.slice(0, from - contentStart);
  const lines = beforeCursor.split("\n");
  return {
    line: lines.length,
    column: (lines[lines.length - 1]?.length ?? 0) + 1,
  };
}

function CodeBlockView({ node, updateAttributes, editor, getPos }: NodeViewProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const [langQuery, setLangQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [wrapLines, setWrapLines] = useState(false);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedLang = (node.attrs.language as string | null) ?? "";
  const selectedLangLabel =
    CODE_LANGUAGES.find((l) => l.value === selectedLang)?.label ??
    (selectedLang ? selectedLang : "Plain text");

  const filteredLanguages = useMemo(() => {
    const q = langQuery.trim().toLowerCase();
    if (!q) return CODE_LANGUAGES;
    return CODE_LANGUAGES.filter(
      (lang) =>
        lang.label.toLowerCase().includes(q) ||
        lang.value.toLowerCase().includes(q)
    );
  }, [langQuery]);

  // Track Line & Column whenever selection or document updates
  useEffect(() => {
    function syncCursor() {
      const pos = typeof getPos === "function" ? getPos() : undefined;
      if (typeof pos !== "number") return;
    
      const { from, to } = editor.state.selection;
      const isEditorFocused = editor.isFocused
      const contentStart = pos + 1;
      const contentEnd = contentStart + node.nodeSize - 2;
    
      const active = !menuOpen && isEditorFocused && from >= contentStart && to <= contentEnd;
    
      setIsActive(active);
    
      if (active) {
        const next = getCursorLineAndColumn(editor, getPos, node.textContent);
    
        setCursor((prev) =>
          prev.line === next.line && prev.column === next.column ? prev : next
        );
      }
    }

    syncCursor();
    editor.on("selectionUpdate", syncCursor);
    editor.on("transaction", syncCursor);
    editor.on("focus", syncCursor);
    editor.on("blur", syncCursor);
    return () => {
      editor.off("selectionUpdate", syncCursor);
      editor.off("transaction", syncCursor);
      editor.off("focus", syncCursor);
      editor.off("blur", syncCursor);
    };
  }, [editor, getPos, menuOpen, node.nodeSize, node.textContent]);

  // Prevents code block from getting focus when dropdown language selection menu is focused
  useEffect(() => {
    const el = dropdownRef.current;
    if (!el) return;

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.tagName === "INPUT") {
        e.stopPropagation();
        return;
      }

      e.preventDefault();
      e.stopPropagation();
    };

    el.addEventListener("mousedown", handleMouseDown);
    return () => el.removeEventListener("mousedown", handleMouseDown);
  }, []);

  // Focus language search input when popup opens
  useEffect(() => {
    if (!menuOpen) return;
    const id = setTimeout(() => searchInputRef.current?.focus(), 0);
    return () => clearTimeout(id);
  }, [menuOpen]);

  // Close language dropdown on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;

    function handleMouseDown(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(node.textContent);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
  }

  return (
    <NodeViewWrapper className="cryptnotes-code-block relative my-3 overflow-visible rounded-2xl border border-white/10 bg-surface-sunken">
      {/* Minimal-height header (non-editable) */}
      <div
        contentEditable={false}
        className="flex min-h-[34px] select-none items-center justify-end gap-2 rounded-t-2xl border-b border-border bg-card px-3 py-1 text-[11px] text-subtle"
      >
        {isActive && (
          <>
            <span className="tabular-nums">Line {cursor.line},</span>
            <span className="tabular-nums">Column {cursor.column}</span>
          </>
        )}

        <button
          type="button"
          onClick={() => setWrapLines((prev) => !prev)}
          title={wrapLines ? "Disable line wrap" : "Enable line wrap"}
          aria-pressed={wrapLines}
          className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition md:hidden cursor-pointer ${
            wrapLines
              ? "bg-accent/20 text-accent"
              : "text-text-soft hover:bg-white/10 hover:text-white"
          }`}
        >
          Wrap: {wrapLines ? "On" : "Off"}
        </button>

        <div ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setMenuOpen((prev) => !prev);
              setLangQuery("");
            }}
            title="Select language"
            className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-text-soft transition hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <span className="max-w-[110px] truncate">{selectedLangLabel}</span>
            <ChevronDown className="h-3 w-3 shrink-0 text-faint" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full z-40 mt-1.5 w-48 overflow-hidden rounded-2xl border border-white/10 bg-surface-elevated shadow-xl shadow-black/45">
              <div className="flex items-center gap-1.5 border-b border-white/8 bg-surface-deep px-3 py-2">
                <Search className="h-3 w-3 shrink-0 text-faint" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={langQuery}
                  onChange={(e) => setLangQuery(e.target.value)}
                  placeholder="Search language..."
                  className="min-w-0 flex-1 bg-transparent text-[11px] text-white placeholder:text-faint outline-none"
                />
              </div>

              <div className="cryptnotes-scroll-y max-h-52 overflow-y-auto p-1.5 space-y-0.5">
                {filteredLanguages.length === 0 ? (
                  <div className="px-2 py-2 text-center text-[11px] text-faint">
                    No matches
                  </div>
                ) : (
                  filteredLanguages.map((lang) => {
                    const isActive = lang.value === selectedLang;
                    return (
                      <button
                        key={lang.value || "plain"}
                        type="button"
                        onClick={() => {
                          updateAttributes({
                            language: lang.value || null,
                          });
                          setMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-[11px] transition cursor-pointer ${
                          isActive
                            ? "bg-accent/15 font-medium text-foreground"
                            : "text-text-soft hover:bg-hover-active hover:text-foreground"
                        }`}
                      >
                        <span className="truncate">{lang.label}</span>
                        {isActive && (
                          <Check className="h-3 w-3 shrink-0 text-accent" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleCopy}
          title={copied ? "Copied" : "Copy code"}
          aria-label={copied ? "Copied" : "Copy code"}
          className={`flex h-6 w-6 items-center justify-center rounded-full transition cursor-pointer ${
            copied
              ? "bg-emerald-500/15 text-emerald-300"
              : "text-subtle hover:bg-white/10 hover:text-white"
          }`}
        >
          {copied ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Editable code area */}
      <pre
        className={`cryptnotes-scroll-x !m-0 overflow-x-auto !rounded-none !rounded-b-2xl !border-0 !bg-transparent !px-4 !py-3 ${
          wrapLines
            ? "!whitespace-pre-wrap break-words md:!whitespace-pre md:break-normal"
            : "!whitespace-pre [overflow-wrap:normal] [word-break:normal]"
        }`}
      >
        <NodeViewContent
          as ={"code" as unknown as "div"}
          className={
            wrapLines
              ? "!whitespace-pre-wrap break-words md:!whitespace-pre md:break-normal"
              : "!whitespace-pre [overflow-wrap:normal] [word-break:normal]"
          }
        />
      </pre>
    </NodeViewWrapper>
  );
}

export const CustomCodeBlock = CodeBlockLowlight.extend({
  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockView);
  },
}).configure({
  lowlight,
  defaultLanguage: null,
});
