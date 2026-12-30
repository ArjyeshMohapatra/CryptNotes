import BulletList from "@tiptap/extension-bullet-list";
import OrderedList from "@tiptap/extension-ordered-list";

export const BULLET_LIST_STYLES = [
  { value: "disc", label: "Disc", preview: "•" },
  { value: "circle", label: "Circle", preview: "◦" },
  { value: "square", label: "Square", preview: "▪" },
  { value: "dash", label: "Dash", preview: "–" },
] as const;

export const ORDERED_LIST_STYLES = [
  { value: "decimal", label: "1, 2, 3", preview: "1." },
  { value: "lower-alpha", label: "a, b, c", preview: "a." },
  { value: "upper-alpha", label: "A, B, C", preview: "A." },
  { value: "lower-roman", label: "i, ii, iii", preview: "i." },
  { value: "upper-roman", label: "I, II, III", preview: "I." },
] as const;

export const StyledBulletList = BulletList.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      listStyleType: {
        default: "disc",
        parseHTML: (element) =>
          element.getAttribute("data-list-style") ||
          element.style.listStyleType ||
          "disc",
        renderHTML: (attributes) => {
          const style = attributes.listStyleType as string;
          if (!style || style === "disc") {
            return {};
          }
          if (style === "dash") {
            return { "data-list-style": "dash" };
          }
          return {
            "data-list-style": style,
            style: `list-style-type: ${style}`,
          };
        },
      },
    };
  },
});

export const StyledOrderedList = OrderedList.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      listStyleType: {
        default: "decimal",
        parseHTML: (element) =>
          element.getAttribute("data-list-style") ||
          element.style.listStyleType ||
          "decimal",
        renderHTML: (attributes) => {
          const style = attributes.listStyleType as string;
          if (!style || style === "decimal") {
            return {};
          }
          return {
            "data-list-style": style,
            style: `list-style-type: ${style}`,
          };
        },
      },
    };
  },
});
