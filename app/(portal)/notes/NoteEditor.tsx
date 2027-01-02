"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor, type Editor, type JSONContent } from "@tiptap/react";
import { Selection } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import ListItem from "@tiptap/extension-list-item";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { FontSize, TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import {
  Table,
  TableCell,
  TableHeader,
  TableRow,
} from "@tiptap/extension-table";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  CaseSensitive,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Plus,
  Quote,
  Regex,
  Replace,
  SquareCode,
  Strikethrough,
  Table2,
  Underline,
  WholeWord,
  X,
} from "lucide-react";
import { TableFloatingControls } from "./TableFloatingControls";
import { LinkControls } from "./LinkPopover";
import { CustomCodeBlock } from "./CodeBlockView";
import {
  BULLET_LIST_STYLES,
  ORDERED_LIST_STYLES,
  StyledBulletList,
  StyledOrderedList,
} from "./listExtensions";
import {
  DEFAULT_SEARCH_OPTIONS,
  SearchHighlightExtension,
  searchPluginKey,
  type SearchOptions,
} from "./searchExtension";

type NoteEditorProps = {
  initialContent: JSONContent | null;
  readOnly?: boolean;
  onChange: (jsonString: string) => void;
  onHistoryChange?: (state: { canUndo: boolean; canRedo: boolean }) => void;
  editorRef?: React.MutableRefObject<Editor | null>;
  header?: ReactNode;
  searchOpen?: boolean;
  onCloseSearch?: () => void;
};

type ToolbarButtonProps = {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: ReactNode;
};

const MIN_FONT_SIZE = 10;
const MAX_FONT_SIZE = 48;
const DEFAULT_FONT_SIZE = 15;
const FONT_SIZE_STEP = 1;

const FlexibleListItem = ListItem.extend({
  content: "block+",
});

const HEADING_OPTIONS = [
  { value: "p", label: "Paragraph", size: 15, Icon: Pilcrow },
  { value: "1", label: "Heading 1", size: 28, Icon: Heading1 },
  { value: "2", label: "Heading 2", size: 22, Icon: Heading2 },
  { value: "3", label: "Heading 3", size: 18, Icon: Heading3 },
  { value: "4", label: "Heading 4", size: 16, Icon: Heading4 },
  { value: "5", label: "Heading 5", size: 14, Icon: Heading5 },
  { value: "6", label: "Heading 6", size: 12, Icon: Heading6 },
] as const;

const ALIGN_OPTIONS = [
  { value: "left", label: "Align Left", Icon: AlignLeft },
  { value: "center", label: "Align Center", Icon: AlignCenter },
  { value: "right", label: "Align Right", Icon: AlignRight },
  { value: "justify", label: "Justify", Icon: AlignJustify },
] as const;

type OpenPopover =
  | "heading"
  | "align"
  | "bulletList"
  | "orderedList"
  | "table"
  | null;

function ToolbarButton({
  onClick,
  active = false,
  disabled = false,
  title,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={`rounded-full p-1.5 transition cursor-pointer disabled:opacity-35 disabled:cursor-default ${
        active
          ? "bg-accent/15 text-accent"
          : "text-subtle hover:bg-hover-active hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function ToolbarDivider() {
  return <span className="mx-1 h-4 w-px shrink-0 bg-white/10" />;
}

export function NoteEditor({
  initialContent,
  readOnly = false,
  onChange,
  onHistoryChange,
  editorRef,
  header,
  searchOpen = false,
  onCloseSearch,
}: NoteEditorProps) {
  // Forces toolbar readout (font size, active heading, alignment) to stay synced on cursor movement.
  const [selectionTick, setSelectionTick] = useState(0);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  const [openPopover, setOpenPopover] = useState<OpenPopover>(null);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [withHeaderRow, setWithHeaderRow] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [replaceQuery, setReplaceQuery] = useState("");
  const [showReplace, setShowReplace] = useState(false);
  const [showSearchOptions, setShowSearchOptions] = useState(false);
  const [searchOptions, setSearchOptions] = useState<SearchOptions>(
    DEFAULT_SEARCH_OPTIONS
  );

  const [linkEditOpen, setLinkEditOpen] = useState(false);
  const [linkEditPos, setLinkEditPos] = useState<{ top: number; left: number }>(
    { top: 0, left: 0 }
  );
  const [linkEditTarget, setLinkEditTarget] = useState<{
    href: string;
    text: string;
    from: number;
    to: number;
    isExisting: boolean;
  } | null>(null);

  const headingBtnRef = useRef<HTMLButtonElement | null>(null);
  const alignBtnRef = useRef<HTMLButtonElement | null>(null);
  const bulletBtnRef = useRef<HTMLButtonElement | null>(null);
  const orderedBtnRef = useRef<HTMLButtonElement | null>(null);
  const linkBtnRef = useRef<HTMLButtonElement | null>(null);
  const tableBtnRef = useRef<HTMLButtonElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        bulletList: false,
        orderedList: false,
        listItem: false,
        codeBlock: false,
        link: {
          openOnClick: false,
          autolink: true,
        },
      }),
      FlexibleListItem,
      CustomCodeBlock,
      StyledBulletList,
      StyledOrderedList,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Highlight.configure({
        multicolor: true,
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      TextStyle,
      FontSize,
      Color,
      Table.configure({
        resizable: true,
      }),
      TableRow,
      TableHeader,
      TableCell,
      SearchHighlightExtension,
    ],
    content: initialContent ?? {
      type: "doc",
      content: [{ type: "paragraph" }],
    },
    editorProps: {
      attributes: {
        class: "cryptnotes-editor",
      },
      handleKeyDown(view, event) {
        if (event.key !== "Backspace") return false;
        const { state, dispatch } = view;
        const { selection, schema } = state;
        if (!selection.empty) return false;
        const { $from } = selection;

        // 1) Empty code block -> replace with paragraph in place so nested lists never break.
        if (
          $from.parent.type.name === "codeBlock" &&
          $from.parent.textContent.length === 0
        ) {
          const from = $from.before($from.depth);
          const to = $from.after($from.depth);
          const paragraph = schema.nodes.paragraph.create();
          const tr = state.tr.replaceWith(from, to, paragraph);
          tr.setSelection(Selection.near(tr.doc.resolve(from + 1)));
          dispatch(tr);
          return true;
        }

        // 2) Empty table (every cell empty) -> delete table in place and leave a paragraph.
        for (let d = $from.depth; d > 0; d--) {
          const node = $from.node(d);
          if (node.type.name === "table") {
            if (node.textContent.trim().length === 0) {
              const from = $from.before(d);
              const to = $from.after(d);
              const paragraph = schema.nodes.paragraph.create();
              const tr = state.tr.replaceWith(from, to, paragraph);
              tr.setSelection(Selection.near(tr.doc.resolve(from + 1)));
              dispatch(tr);
              return true;
            }
            break;
          }
        }

        return false;
      },
    },
    onSelectionUpdate() {
      setSelectionTick((t) => t + 1);
    },
    onTransaction({ editor: current }) {
      setSelectionTick((t) => t + 1);
      onHistoryChange?.({
        canUndo: current.can().undo(),
        canRedo: current.can().redo(),
      });
    },
    onUpdate({ editor: current }) {
      onChange(JSON.stringify(current.getJSON()));
    },
  });

  // Expose editor instance and sync readOnly state.
  useEffect(() => {
    if (editorRef) {
      editorRef.current = editor ?? null;
    }
    if (editor) {
      editor.setEditable(!readOnly);
      onHistoryChange?.({
        canUndo: editor.can().undo(),
        canRedo: editor.can().redo(),
      });
    }
    return () => {
      if (editorRef) {
        editorRef.current = null;
      }
    };
  }, [editor, editorRef, onHistoryChange, readOnly]);

  // Track viewport size for mobile-centered popovers.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobileViewport(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Close desktop popovers when scrolling the toolbar horizontally so they never drift.
  useEffect(() => {
    const el = toolbarRef.current;
    if (!el || !openPopover || isMobileViewport) return;
    function handleToolbarScroll() {
      setOpenPopover(null);
    }
    el.addEventListener("scroll", handleToolbarScroll, { passive: true });
    return () => el.removeEventListener("scroll", handleToolbarScroll);
  }, [openPopover, isMobileViewport]);

  // Close any open toolbar popover on outside click or Escape
  useEffect(() => {
    if (!openPopover) return;

    function handleMouseDown(e: MouseEvent) {
      const target = e.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        headingBtnRef.current?.contains(target) ||
        alignBtnRef.current?.contains(target) ||
        bulletBtnRef.current?.contains(target) ||
        orderedBtnRef.current?.contains(target) ||
        tableBtnRef.current?.contains(target)
      ) {
        return;
      }
      setOpenPopover(null);
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenPopover(null);
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openPopover]);

  // Focus & select search input ONLY when the search bar opens (never on keystrokes).
  useEffect(() => {
    if (!searchOpen) return;
    requestAnimationFrame(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    });
  }, [searchOpen]);

  // Sync search highlights whenever query, options, or open state changes.
  useEffect(() => {
    if (!editor) return;
    if (searchOpen) {
      editor.commands.setSearchQuery(searchQuery, 0, searchOptions);
    } else {
      editor.commands.clearSearch();
    }
  }, [editor, searchOpen, searchQuery, searchOptions]);

  const searchState = editor ? searchPluginKey.getState(editor.state) : undefined;
  const searchMatchCount = searchState?.matches.length ?? 0;
  const searchActiveIndex = searchState?.activeIndex ?? 0;
  const isInvalidRegex = Boolean(searchState?.invalidRegex);

  function scrollMatchIntoView(index: number) {
    if (!editor) return;
    const state = searchPluginKey.getState(editor.state);
    const match = state?.matches[index];
    if (!match) return;
    try {
      const dom = editor.view.domAtPos(match.from);
      const el =
        dom.node.nodeType === Node.ELEMENT_NODE
          ? (dom.node as Element)
          : dom.node.parentElement;
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch {
      // Ignore if node was removed during rapid edits
    }
  }

  function handleStepMatch(delta: number) {
    if (!editor || searchMatchCount === 0) return;
    const nextIdx =
      ((searchActiveIndex + delta) % searchMatchCount + searchMatchCount) %
      searchMatchCount;
    editor.commands.setSearchQuery(searchQuery, nextIdx, searchOptions);
    requestAnimationFrame(() => scrollMatchIntoView(nextIdx));
  }

  function handleReplaceCurrent() {
    if (!editor || searchMatchCount === 0) return;
    const match = searchState?.matches[searchActiveIndex];
    if (!match) return;
    editor
      .chain()
      .focus()
      .insertContentAt({ from: match.from, to: match.to }, replaceQuery)
      .run();
  }

  function handleReplaceAll() {
    if (!editor || !searchState || searchState.matches.length === 0) return;
    const { tr } = editor.state;
    // Replace from end to start so earlier match positions stay valid.
    for (let i = searchState.matches.length - 1; i >= 0; i--) {
      const m = searchState.matches[i];
      tr.insertText(replaceQuery, m.from, m.to);
    }
    editor.view.dispatch(tr);
  }

  function handleApplyBulletStyle(style: string) {
    if (!editor) return;
    if (!editor.isActive("bulletList")) {
      editor.chain().focus().toggleBulletList().run();
    }
    editor
      .chain()
      .focus()
      .updateAttributes("bulletList", { listStyleType: style })
      .run();
    setOpenPopover(null);
  }

  function handleApplyOrderedStyle(style: string) {
    if (!editor) return;
    if (!editor.isActive("orderedList")) {
      editor.chain().focus().toggleOrderedList().run();
    }
    editor
      .chain()
      .focus()
      .updateAttributes("orderedList", { listStyleType: style })
      .run();
    setOpenPopover(null);
  }

  const activeBulletStyle =
    (editor?.getAttributes("bulletList").listStyleType as string | undefined) ??
    "disc";
  const activeOrderedStyle =
    (editor?.getAttributes("orderedList").listStyleType as
      | string
      | undefined) ?? "decimal";

  // Active block style (Paragraph or Heading 1-6)
  let activeHeading: (typeof HEADING_OPTIONS)[number] = HEADING_OPTIONS[0];
  if (editor) {
    for (const opt of HEADING_OPTIONS) {
      if (opt.value !== "p" && editor.isActive("heading", { level: Number(opt.value) })) {
        activeHeading = opt;
        break;
      }
    }
  }

  // Active text alignment
  const activeAlign =
    ALIGN_OPTIONS.find((opt) => editor?.isActive({ textAlign: opt.value })) ??
    ALIGN_OPTIONS[0];

  // Active inline font size; falls back to the active block's default size (e.g., H1 = 28px).
  const rawFontSize = editor?.getAttributes("textStyle").fontSize as
    | string
    | undefined;
  const parsedFontSize = rawFontSize ? parseInt(rawFontSize, 10) : NaN;
  const currentFontSize = Number.isFinite(parsedFontSize)
    ? parsedFontSize
    : (activeHeading.size ?? DEFAULT_FONT_SIZE);

  function togglePopover(
    which: Exclude<OpenPopover, null>,
    btn: HTMLButtonElement | null,
    menuWidth: number
  ) {
    if (openPopover === which) {
      setOpenPopover(null);
      return;
    }
    if (btn) {
      const rect = btn.getBoundingClientRect();
      const clampedLeft = Math.min(
        rect.left,
        Math.max(8, window.innerWidth - menuWidth - 8)
      );
      const estimatedHeight = 250;
      const openUpward =
        rect.bottom + estimatedHeight > window.innerHeight &&
        rect.top > estimatedHeight;
      setPopoverPos({
        top: openUpward
          ? Math.max(8, rect.top - estimatedHeight - 6)
          : rect.bottom + 6,
        left: clampedLeft,
      });
    }
    setOpenPopover(which);
  }

  function handleHeadingSelect(value: string) {
    if (!editor) return;
    if (value === "p") {
      editor.chain().focus().setParagraph().run();
    } else {
      const level = Number(value) as 1 | 2 | 3 | 4 | 5 | 6;
      editor.chain().focus().setHeading({ level }).run();
    }
    setOpenPopover(null);
  }

  function handleAlignSelect(value: string) {
    if (!editor) return;
    editor.chain().focus().setTextAlign(value).run();
    setOpenPopover(null);
  }

  function handleAdjustFontSize(delta: number) {
    if (!editor) return;
    const next = Math.min(
      MAX_FONT_SIZE,
      Math.max(MIN_FONT_SIZE, currentFontSize + delta)
    );
    editor.chain().focus().setFontSize(`${next}px`).run();
  }

  function handleInsertTable() {
    if (!editor) return;
    const rows = Math.min(20, Math.max(1, Math.floor(tableRows) || 1));
    const cols = Math.min(12, Math.max(1, Math.floor(tableCols) || 1));
    editor
      .chain()
      .focus()
      .insertTable({ rows, cols, withHeaderRow })
      .run();
    setOpenPopover(null);
  }

  function handleOpenLinkDialog() {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const isExisting = editor.isActive("link");
    const existingHref =
      (editor.getAttributes("link").href as string | undefined) ?? "";

    let rangeFrom = from;
    let rangeTo = to;
    if (isExisting && from === to) {
      // Expand to the full link mark range when cursor is inside a link.
      editor.chain().extendMarkRange("link").run();
      rangeFrom = editor.state.selection.from;
      rangeTo = editor.state.selection.to;
    }

    const selectedText = editor.state.doc.textBetween(rangeFrom, rangeTo, " ");
    const btn = linkBtnRef.current;
    const menuWidth = 288;
    const viewportWidth = document.documentElement.clientWidth;
    const rect = btn?.getBoundingClientRect();
    setLinkEditPos({
      top: (rect?.bottom ?? 80) + 6,
      left: Math.min(
        rect?.left ?? 100,
        Math.max(12, viewportWidth - menuWidth - 16)
      ),
    });
    setLinkEditTarget({
      href: existingHref,
      text: selectedText,
      from: rangeFrom,
      to: rangeTo,
      isExisting,
    });
    setLinkEditOpen(true);
    setOpenPopover(null);
  }

  const ActiveHeadingIcon = activeHeading.Icon;
  const ActiveAlignIcon = activeAlign.Icon;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Formatting Toolbar: bottom on mobile, top on desktop */}
      <div
        ref={toolbarRef}
        className="cryptnotes-scroll-x order-2 flex h-10 shrink-0 items-center gap-0.5 overflow-x-auto border-t border-white/10 bg-card px-3 md:order-1 md:border-t-0 md:border-b"
      >
        {/* Paragraph / Heading 1-6 Custom Dropdown with Icons & Sizes */}
        <button
          ref={headingBtnRef}
          type="button"
          aria-label="Text style"
          aria-expanded={openPopover === "heading"}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => togglePopover("heading", headingBtnRef.current, 210)}
          className={`flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs transition cursor-pointer ${
            openPopover === "heading"
              ? "border-accent/50 bg-accent/15 text-foreground"
              : "border-border bg-bg text-text-soft hover:bg-hover-active hover:text-foreground"
          }`}
        >
          <ActiveHeadingIcon className="h-3.5 w-3.5 text-accent" />
          <span>{activeHeading.label}</span>
          <ChevronDown className="h-3 w-3 text-subtle" />
        </button>

        <ToolbarDivider />

        {/* Font Size Stepper */}
        <div className="flex h-7 shrink-0 items-center gap-0.5 rounded-full border border-border bg-bg px-1.5">
          <button
            type="button"
            title="Decrease font size"
            aria-label="Decrease font size"
            disabled={currentFontSize <= MIN_FONT_SIZE}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleAdjustFontSize(-FONT_SIZE_STEP)}
            className="rounded-full p-0.5 text-subtle hover:bg-hover-active hover:text-foreground disabled:opacity-35 cursor-pointer disabled:cursor-default"
          >
            <Minus className="h-3 w-3" />
          </button>
          <span
            title="Current font size"
            className="min-w-[34px] text-center text-[11px] font-medium text-text-soft tabular-nums"
          >
            {currentFontSize}px
          </span>
          <button
            type="button"
            title="Increase font size"
            aria-label="Increase font size"
            disabled={currentFontSize >= MAX_FONT_SIZE}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleAdjustFontSize(FONT_SIZE_STEP)}
            className="rounded-full p-0.5 text-subtle hover:bg-hover-active hover:text-foreground disabled:opacity-35 cursor-pointer disabled:cursor-default"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>

        <ToolbarDivider />

        <ToolbarButton
          title="Bold"
          active={editor?.isActive("bold")}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <Bold className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          title="Italic"
          active={editor?.isActive("italic")}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <Italic className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          title="Underline"
          active={editor?.isActive("underline")}
          onClick={() => editor?.chain().focus().toggleUnderline().run()}
        >
          <Underline className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          title="Strikethrough"
          active={editor?.isActive("strike")}
          onClick={() => editor?.chain().focus().toggleStrike().run()}
        >
          <Strikethrough className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          title="Highlight"
          active={editor?.isActive("highlight")}
          onClick={() => editor?.chain().focus().toggleHighlight().run()}
        >
          <Highlighter className="h-3.5 w-3.5" />
        </ToolbarButton>
        <label
          title="Text color"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded p-1 hover:bg-white/5 cursor-pointer"
        >
          <input
            type="color"
            aria-label="Text color"
            value={
              (editor?.getAttributes("textStyle").color as string | undefined) ??
              "#f4f5f9"
            }
            onChange={(e) =>
              editor?.chain().focus().setColor(e.target.value).run()
            }
            className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
          />
        </label>

        <ToolbarDivider />

        {/* Bullet List Split Button + Style Dropdown */}
        <div className="flex shrink-0 items-center">
          <ToolbarButton
            title="Bullet list"
            active={editor?.isActive("bulletList")}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          >
            <List className="h-3.5 w-3.5" />
          </ToolbarButton>
          <button
            ref={bulletBtnRef}
            type="button"
            title="Bullet list styles"
            aria-label="Bullet list styles"
            aria-expanded={openPopover === "bulletList"}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() =>
              togglePopover("bulletList", bulletBtnRef.current, 160)
            }
            className={`rounded p-0.5 transition cursor-pointer ${
              openPopover === "bulletList"
                ? "bg-hover-active text-white"
                : "text-subtle hover:bg-white/5 hover:text-white"
            }`}
          >
            <ChevronDown className="h-3 w-3" />
          </button>
        </div>

        {/* Numbered List Split Button + Style Dropdown */}
        <div className="flex shrink-0 items-center">
          <ToolbarButton
            title="Numbered list"
            active={editor?.isActive("orderedList")}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </ToolbarButton>
          <button
            ref={orderedBtnRef}
            type="button"
            title="Numbered list styles"
            aria-label="Numbered list styles"
            aria-expanded={openPopover === "orderedList"}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() =>
              togglePopover("orderedList", orderedBtnRef.current, 160)
            }
            className={`rounded p-0.5 transition cursor-pointer ${
              openPopover === "orderedList"
                ? "bg-hover-active text-white"
                : "text-subtle hover:bg-white/5 hover:text-white"
            }`}
          >
            <ChevronDown className="h-3 w-3" />
          </button>
        </div>

        <ToolbarButton
          title="Task list"
          active={editor?.isActive("taskList")}
          onClick={() => editor?.chain().focus().toggleTaskList().run()}
        >
          <CheckSquare className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarDivider />

        {/* Custom Align Dropdown with Icons */}
        <button
          ref={alignBtnRef}
          type="button"
          title={activeAlign.label}
          aria-label="Text alignment"
          aria-expanded={openPopover === "align"}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => togglePopover("align", alignBtnRef.current, 168)}
          className={`flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 text-xs transition cursor-pointer ${
            openPopover === "align"
              ? "border-accent/50 bg-accent/15 text-foreground"
              : "border-border bg-bg text-text-soft hover:bg-hover-active hover:text-foreground"
          }`}
        >
          <ActiveAlignIcon className="h-3.5 w-3.5 text-accent" />
          <ChevronDown className="h-3 w-3 text-subtle" />
        </button>

        <ToolbarDivider />

        <ToolbarButton
          title="Quote"
          active={editor?.isActive("blockquote")}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        >
          <Quote className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          title="Inline code"
          active={editor?.isActive("code")}
          onClick={() => editor?.chain().focus().toggleCode().run()}
        >
          <Code className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          title="Code block"
          active={editor?.isActive("codeBlock")}
          onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
        >
          <SquareCode className="h-3.5 w-3.5" />
        </ToolbarButton>
        <button
          ref={linkBtnRef}
          type="button"
          title="Insert / edit link"
          aria-label="Insert or edit link"
          aria-expanded={linkEditOpen}
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleOpenLinkDialog}
          className={`rounded p-1.5 transition cursor-pointer ${
            editor?.isActive("link") || linkEditOpen
              ? "bg-hover-active text-white"
              : "text-subtle hover:bg-white/5 hover:text-white"
          }`}
        >
          <Link2 className="h-3.5 w-3.5" />
        </button>

        {/* Insert Table Popover Trigger (unlinked from table editing) */}
        <button
          ref={tableBtnRef}
          type="button"
          title="Insert table"
          aria-label="Insert table"
          aria-expanded={openPopover === "table"}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => togglePopover("table", tableBtnRef.current, 224)}
          className={`rounded p-1.5 transition cursor-pointer ${
            openPopover === "table"
              ? "bg-hover-active text-white"
              : "text-subtle hover:bg-white/5 hover:text-white"
          }`}
        >
          <Table2 className="h-3.5 w-3.5" />
        </button>

        <ToolbarButton
          title="Horizontal rule"
          onClick={() => editor?.chain().focus().setHorizontalRule().run()}
        >
          <Minus className="h-3.5 w-3.5" />
        </ToolbarButton>
      </div>

      {/* Heading Popover */}
      {openPopover === "heading" && (
        <div
          ref={popoverRef}
          style={
            isMobileViewport
              ? { bottom: 96, left: "50%", transform: "translateX(-50%)" }
              : { top: popoverPos.top, left: popoverPos.left }
          }
          className="fixed z-50 w-[210px] rounded-2xl border border-border bg-surface-elevated p-1.5 text-xs text-text-soft shadow-2xl shadow-black/40"
        >
          {HEADING_OPTIONS.map(({ value, label, size, Icon }) => {
            const isActive = activeHeading.value === value;
            return (
              <button
                key={value}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleHeadingSelect(value)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition cursor-pointer ${
                  isActive
                    ? "bg-accent/15 font-medium text-foreground"
                    : "hover:bg-hover-active hover:text-foreground"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      isActive ? "text-accent" : "text-subtle"
                    }`}
                  />
                  <span>{label}</span>
                </span>
                <span className="text-[11px] tabular-nums text-faint">
                  {size}px
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Align Popover */}
      {openPopover === "align" && (
        <div
          ref={popoverRef}
          style={
            isMobileViewport
              ? { bottom: 96, left: "50%", transform: "translateX(-50%)" }
              : { top: popoverPos.top, left: popoverPos.left }
          }
          className="fixed z-50 w-[168px] rounded-2xl border border-border bg-surface-elevated p-1.5 text-xs text-text-soft shadow-2xl shadow-black/40"
        >
          {ALIGN_OPTIONS.map(({ value, label, Icon }) => {
            const isActive = activeAlign.value === value;
            return (
              <button
                key={value}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleAlignSelect(value)}
                className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 transition cursor-pointer ${
                  isActive
                    ? "bg-accent/15 font-medium text-foreground"
                    : "hover:bg-hover-active hover:text-foreground"
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${
                    isActive ? "text-accent" : "text-subtle"
                  }`}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Insert Table Popover (always inserts a new table) */}
      {openPopover === "table" && (
        <div
          ref={popoverRef}
          style={
            isMobileViewport
              ? { bottom: 96, left: "50%", transform: "translateX(-50%)" }
              : { top: popoverPos.top, right: 16 }
          }
          className="fixed z-50 w-56 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-surface-elevated p-3.5 text-xs text-text-soft shadow-2xl shadow-black/40"
        >
          <div className="space-y-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-accent">
              Insert table
            </p>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="block text-[11px] text-subtle">Rows</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={tableRows}
                  onChange={(e) => setTableRows(Number(e.target.value))}
                  className="w-full rounded-xl border border-border bg-input px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-accent"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] text-subtle">Columns</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={tableCols}
                  onChange={(e) => setTableCols(Number(e.target.value))}
                  className="w-full rounded-xl border border-border bg-input px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-accent"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-[11px] text-text-soft cursor-pointer">
              <input
                type="checkbox"
                checked={withHeaderRow}
                onChange={(e) => setWithHeaderRow(e.target.checked)}
                className="accent-accent cursor-pointer"
              />
              Include header row
            </label>

            <button
              type="button"
              onClick={handleInsertTable}
              className="w-full rounded-full bg-accent py-2 text-xs font-semibold text-btn-ink transition hover:bg-accent-hover cursor-pointer"
            >
              Insert {Math.min(20, Math.max(1, Math.floor(tableRows) || 1))}×
              {Math.min(12, Math.max(1, Math.floor(tableCols) || 1))} table
            </button>
          </div>
        </div>
      )}

      {/* Bullet List Style Popover */}
      {openPopover === "bulletList" && (
        <div
          ref={popoverRef}
          style={
            isMobileViewport
              ? { bottom: 96, left: "50%", transform: "translateX(-50%)" }
              : { top: popoverPos.top, left: popoverPos.left }
          }
          className="fixed z-50 w-40 rounded-2xl border border-border bg-surface-elevated p-1.5 text-xs text-text-soft shadow-2xl shadow-black/40"
        >
          {BULLET_LIST_STYLES.map(({ value, label, preview }) => {
            const isActive =
              editor?.isActive("bulletList") && activeBulletStyle === value;
            return (
              <button
                key={value}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleApplyBulletStyle(value)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 transition cursor-pointer ${
                  isActive
                    ? "bg-accent/15 font-medium text-foreground"
                    : "hover:bg-hover-active hover:text-foreground"
                }`}
              >
                <span className="w-4 text-center text-sm font-medium text-accent">
                  {preview}
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Numbered List Style Popover */}
      {openPopover === "orderedList" && (
        <div
          ref={popoverRef}
          style={
            isMobileViewport
              ? { bottom: 96, left: "50%", transform: "translateX(-50%)" }
              : { top: popoverPos.top, left: popoverPos.left }
          }
          className="fixed z-50 w-40 rounded-2xl border border-border bg-surface-elevated p-1.5 text-xs text-text-soft shadow-2xl shadow-black/40"
        >
          {ORDERED_LIST_STYLES.map(({ value, label, preview }) => {
            const isActive =
              editor?.isActive("orderedList") && activeOrderedStyle === value;
            return (
              <button
                key={value}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleApplyOrderedStyle(value)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 transition cursor-pointer ${
                  isActive
                    ? "bg-accent/15 font-medium text-foreground"
                    : "hover:bg-hover-active hover:text-foreground"
                }`}
              >
                <span className="w-5 text-center text-xs font-medium tabular-nums text-accent">
                  {preview}
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Floating In-Note Search & Replace Bar */}
      {searchOpen && (
        <div className="fixed right-6 top-[92px] z-50 w-96 max-w-[calc(100vw-2rem)] rounded-xl border border-accent/25 bg-rail/95 p-2.5 shadow-2xl shadow-black/45 backdrop-blur-sm">
          <div className="flex items-center gap-1.5">
            <div
              className={`flex min-w-0 flex-1 items-center gap-1 rounded-lg border bg-input px-2 py-1 ${
                isInvalidRegex
                  ? "border-red-400/70"
                  : "border-white/10 focus-within:border-accent"
              }`}
            >
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  if (val) requestAnimationFrame(() => scrollMatchIntoView(0));
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleStepMatch(e.shiftKey ? -1 : 1);
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    onCloseSearch?.();
                  }
                }}
                placeholder="Search"
                className="min-w-0 flex-1 bg-transparent py-0.5 text-xs text-white placeholder:text-dim outline-none"
              />

              {/* Collapsible search option toggles: Case, Whole Word, Regex */}
              <button
                type="button"
                title="Search options"
                aria-label="Toggle search options"
                onClick={() => setShowSearchOptions((prev) => !prev)}
                className={`rounded p-1 transition cursor-pointer ${
                  showSearchOptions ||
                  searchOptions.caseSensitive ||
                  searchOptions.wholeWord ||
                  searchOptions.regex
                    ? "bg-accent/20 text-accent"
                    : "text-faint hover:bg-white/10 hover:text-white"
                }`}
              >
                <ChevronRight
                  className={`h-3 w-3 transition-transform ${
                    showSearchOptions ? "rotate-180" : ""
                  }`}
                />
              </button>

              {showSearchOptions && (
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    title="Match case"
                    aria-label="Match case"
                    aria-pressed={searchOptions.caseSensitive}
                    onClick={() =>
                      setSearchOptions((prev) => ({
                        ...prev,
                        caseSensitive: !prev.caseSensitive,
                      }))
                    }
                    className={`rounded p-1 transition cursor-pointer ${
                      searchOptions.caseSensitive
                        ? "bg-accent text-btn-ink"
                        : "text-subtle hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <CaseSensitive className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Match whole word"
                    aria-label="Match whole word"
                    aria-pressed={searchOptions.wholeWord}
                    onClick={() =>
                      setSearchOptions((prev) => ({
                        ...prev,
                        wholeWord: !prev.wholeWord,
                      }))
                    }
                    className={`rounded p-1 transition cursor-pointer ${
                      searchOptions.wholeWord
                        ? "bg-accent text-btn-ink"
                        : "text-subtle hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <WholeWord className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Use regular expression"
                    aria-label="Use regular expression"
                    aria-pressed={searchOptions.regex}
                    onClick={() =>
                      setSearchOptions((prev) => ({
                        ...prev,
                        regex: !prev.regex,
                      }))
                    }
                    className={`rounded p-1 transition cursor-pointer ${
                      searchOptions.regex
                        ? "bg-accent text-btn-ink"
                        : "text-subtle hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Regex className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <span className="h-3.5 w-px shrink-0 bg-white/10" />
              <span
                className={`shrink-0 px-0.5 text-[11px] tabular-nums ${
                  isInvalidRegex ? "text-red-300" : "text-faint"
                }`}
              >
                {isInvalidRegex
                  ? "!"
                  : searchMatchCount > 0
                    ? `${searchActiveIndex + 1}/${searchMatchCount}`
                    : "0/0"}
              </span>
            </div>

            <button
              type="button"
              title="Toggle replace"
              aria-label="Toggle replace"
              onClick={() => setShowReplace((prev) => !prev)}
              className={`rounded-md p-1.5 transition cursor-pointer ${
                showReplace
                  ? "bg-hover-active text-accent"
                  : "text-subtle hover:bg-white/10 hover:text-white"
              }`}
            >
              <Replace className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Previous match (Shift+Enter)"
              aria-label="Previous match"
              disabled={searchMatchCount === 0}
              onClick={() => handleStepMatch(-1)}
              className="rounded-md p-1.5 text-subtle hover:bg-white/10 hover:text-white disabled:opacity-35 cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Next match (Enter)"
              aria-label="Next match"
              disabled={searchMatchCount === 0}
              onClick={() => handleStepMatch(1)}
              className="rounded-md p-1.5 text-subtle hover:bg-white/10 hover:text-white disabled:opacity-35 cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Close search (Esc)"
              aria-label="Close search"
              onClick={() => onCloseSearch?.()}
              className="rounded-md p-1.5 text-subtle hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {showReplace && (
            <div className="mt-2 flex items-center gap-1.5">
              <input
                type="text"
                value={replaceQuery}
                onChange={(e) => setReplaceQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleReplaceCurrent();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    onCloseSearch?.();
                  }
                }}
                placeholder="Replace with..."
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-input px-2.5 py-1.5 text-xs text-white placeholder:text-dim outline-none focus:border-accent"
              />
              <button
                type="button"
                disabled={searchMatchCount === 0}
                onClick={handleReplaceCurrent}
                className="rounded-md border border-white/10 bg-card px-2 py-1.5 text-[11px] font-medium text-text-soft hover:bg-hover-active hover:text-white disabled:opacity-35 cursor-pointer"
              >
                One
              </button>
              <button
                type="button"
                disabled={searchMatchCount === 0}
                onClick={handleReplaceAll}
                className="rounded-md bg-accent px-2 py-1.5 text-[11px] font-medium text-btn-ink hover:bg-accent-hover disabled:opacity-35 cursor-pointer"
              >
                All
              </button>
            </div>
          )}
        </div>
      )}

      {/* Link Hover Popup & Insert/Edit Link Dialog */}
      <LinkControls
        editor={editor}
        editOpen={linkEditOpen}
        editPos={linkEditPos}
        isMobileViewport={isMobileViewport}
        editTarget={linkEditTarget}
        onRequestEdit={(target) => {
          const viewportWidth = document.documentElement.clientWidth;
          setLinkEditPos({
            top: target.top,
            left: Math.min(
              target.left,
              Math.max(12, viewportWidth - 288 - 16)
            ),
          });
          setLinkEditTarget({
            href: target.href,
            text: target.text,
            from: target.from,
            to: target.to,
            isExisting: target.isExisting,
          });
          setLinkEditOpen(true);
        }}
        onCloseEdit={() => setLinkEditOpen(false)}
      />

      {/* Floating on-table row/column handles */}
      <TableFloatingControls
        editor={editor}
        scrollContainerRef={scrollContainerRef}
        selectionTick={selectionTick}
      />

      {/* Scrollable Document Area */}
      <div
        ref={scrollContainerRef}
        className="cryptnotes-scroll-y order-1 min-h-0 flex-1 overflow-y-auto pl-6 pr-4 pt-3 pb-20 md:order-2 md:pl-11 md:pr-6 md:pb-8"
      >
        <div className="w-full space-y-4">
          {header}
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
}
