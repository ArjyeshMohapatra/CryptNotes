import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

export type SearchMatch = {
  from: number;
  to: number;
};

export type SearchOptions = {
  caseSensitive: boolean;
  wholeWord: boolean;
  regex: boolean;
};

export const DEFAULT_SEARCH_OPTIONS: SearchOptions = {
  caseSensitive: false,
  wholeWord: false,
  regex: false,
};

export type SearchPluginState = {
  query: string;
  options: SearchOptions;
  activeIndex: number;
  matches: SearchMatch[];
  invalidRegex: boolean;
};

export const searchPluginKey = new PluginKey<SearchPluginState>(
  "cryptnotesSearch"
);

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function findSearchMatches(
  doc: ProseMirrorNode,
  query: string,
  options: SearchOptions = DEFAULT_SEARCH_OPTIONS
): { matches: SearchMatch[]; invalidRegex: boolean } {
  const trimmed = query;
  if (!trimmed) return { matches: [], invalidRegex: false };

  let pattern: RegExp;
  try {
    let source = options.regex ? trimmed : escapeRegExp(trimmed);
    if (options.wholeWord) {
      source = `\\b(?:${source})\\b`;
    }
    const flags = options.caseSensitive ? "g" : "gi";
    pattern = new RegExp(source, flags);
  } catch {
    return { matches: [], invalidRegex: true };
  }

  const matches: SearchMatch[] = [];

  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    pattern.lastIndex = 0;

    let match: RegExpExecArray | null;
    while ((match = pattern.exec(node.text)) !== null) {
      if (match[0].length === 0) {
        // Prevent infinite loops on zero-length regex matches like `^` or `.*`.
        pattern.lastIndex += 1;
        continue;
      }
      matches.push({
        from: pos + match.index,
        to: pos + match.index + match[0].length,
      });
    }
  });

  return { matches, invalidRegex: false };
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    searchHighlight: {
      setSearchQuery: (
        query: string,
        activeIndex?: number,
        options?: SearchOptions
      ) => ReturnType;
      clearSearch: () => ReturnType;
    };
  }
}

export const SearchHighlightExtension = Extension.create({
  name: "searchHighlight",

  addCommands() {
    return {
      setSearchQuery:
        (query: string, activeIndex = 0, options?: SearchOptions) =>
        ({ tr, dispatch }) => {
          if (dispatch) {
            tr.setMeta(searchPluginKey, {
              query,
              activeIndex,
              options: options ?? DEFAULT_SEARCH_OPTIONS,
            });
            dispatch(tr);
          }
          return true;
        },
      clearSearch:
        () =>
        ({ tr, dispatch }) => {
          if (dispatch) {
            tr.setMeta(searchPluginKey, {
              query: "",
              activeIndex: 0,
              options: DEFAULT_SEARCH_OPTIONS,
            });
            dispatch(tr);
          }
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<SearchPluginState>({
        key: searchPluginKey,

        state: {
          init: () => ({
            query: "",
            options: DEFAULT_SEARCH_OPTIONS,
            activeIndex: 0,
            matches: [],
            invalidRegex: false,
          }),
          apply(tr, prev) {
            const meta = tr.getMeta(searchPluginKey) as
              | { query: string; activeIndex: number; options: SearchOptions }
              | undefined;

            if (meta !== undefined) {
              const { matches, invalidRegex } = findSearchMatches(
                tr.doc,
                meta.query,
                meta.options
              );
              const clamped =
                matches.length > 0
                  ? ((meta.activeIndex % matches.length) + matches.length) %
                    matches.length
                  : 0;
              return {
                query: meta.query,
                options: meta.options,
                activeIndex: clamped,
                matches,
                invalidRegex,
              };
            }

            if (tr.docChanged && prev.query) {
              const { matches, invalidRegex } = findSearchMatches(
                tr.doc,
                prev.query,
                prev.options
              );
              const clamped =
                matches.length > 0
                  ? Math.min(prev.activeIndex, matches.length - 1)
                  : 0;
              return {
                ...prev,
                activeIndex: clamped,
                matches,
                invalidRegex,
              };
            }

            return prev;
          },
        },

        props: {
          decorations(state) {
            const pluginState = searchPluginKey.getState(state);
            if (!pluginState || pluginState.matches.length === 0) {
              return DecorationSet.empty;
            }

            const decorations = pluginState.matches.map((match, idx) =>
              Decoration.inline(match.from, match.to, {
                class:
                  idx === pluginState.activeIndex
                    ? "cryptnotes-search-match-active"
                    : "cryptnotes-search-match",
              })
            );

            return DecorationSet.create(state.doc, decorations);
          },
        },
      }),
    ];
  },
});
