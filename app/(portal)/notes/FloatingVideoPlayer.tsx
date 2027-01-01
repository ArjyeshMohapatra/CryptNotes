"use client";

import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { GripHorizontal, X } from "lucide-react";

export type ParsedVideo =
  | { kind: "youtube"; embedUrl: string; rawUrl: string }
  | { kind: "vimeo"; embedUrl: string; rawUrl: string }
  | { kind: "direct"; src: string; rawUrl: string };

export function parseVideoUrl(raw: string): ParsedVideo | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  const host = url.hostname.replace(/^www\./, "").toLowerCase();

  // YouTube (watch, youtu.be, shorts, embed)
  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "youtu.be"
  ) {
    let videoId = "";
    if (host === "youtu.be") {
      videoId = url.pathname.split("/").filter(Boolean)[0] ?? "";
    } else if (url.pathname.startsWith("/shorts/")) {
      videoId = url.pathname.split("/")[2] ?? "";
    } else if (url.pathname.startsWith("/embed/")) {
      videoId = url.pathname.split("/")[2] ?? "";
    } else {
      videoId = url.searchParams.get("v") ?? "";
    }

    if (/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      const originParam =
        typeof window !== "undefined"
          ? `&origin=${encodeURIComponent(window.location.origin)}`
          : "";
      return {
        kind: "youtube",
        embedUrl: `https://www.youtube.com/embed/${videoId}?enablejsapi=1&rel=0&playsinline=1${originParam}`,
        rawUrl: raw,
      };
    }
  }

  // Vimeo
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const match = url.pathname.match(/\/(?:video\/)?(\d+)/);
    if (match?.[1]) {
      return {
        kind: "vimeo",
        embedUrl: `https://player.vimeo.com/video/${match[1]}?api=1`,
        rawUrl: raw,
      };
    }
  }

  // Direct video file URLs
  if (/\.(mp4|webm|ogg|mov|m4v)(\?|#|$)/i.test(url.pathname + url.search)) {
    return {
      kind: "direct",
      src: raw,
      rawUrl: raw,
    };
  }

  return null;
}

type Corner = "nw" | "ne" | "sw" | "se";

type FloatingVideoPlayerProps = {
  video: ParsedVideo;
  onClose: () => void;
};

const MIN_WIDTH = 260;
const MIN_HEIGHT = 180;
const DEFAULT_WIDTH = 420;
const DEFAULT_HEIGHT = 270;
const EDGE_MARGIN = 16;

function clampBox(
  left: number,
  top: number,
  width: number,
  height: number
): { left: number; top: number; width: number; height: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const nextWidth = Math.min(Math.max(MIN_WIDTH, width), vw - EDGE_MARGIN);
  const nextHeight = Math.min(Math.max(MIN_HEIGHT, height), vh - EDGE_MARGIN);
  const nextLeft = Math.min(Math.max(0, left), Math.max(0, vw - nextWidth));
  const nextTop = Math.min(Math.max(0, top), Math.max(0, vh - nextHeight));
  return { left: nextLeft, top: nextTop, width: nextWidth, height: nextHeight };
}

export function FloatingVideoPlayer({
  video,
  onClose,
}: FloatingVideoPlayerProps) {
  const [box, setBox] = useState(() => {
    if (typeof window === "undefined") {
      return {
        left: 24,
        top: 80,
        width: DEFAULT_WIDTH,
        height: DEFAULT_HEIGHT,
      };
    }
    const width = Math.min(DEFAULT_WIDTH, window.innerWidth - EDGE_MARGIN * 2);
    const height = DEFAULT_HEIGHT;
    return clampBox(
      window.innerWidth - width - EDGE_MARGIN,
      Math.max(56, window.innerHeight - height - 48),
      width,
      height
    );
  });

  const [isInteracting, setIsInteracting] = useState(false);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  // Pause video automatically when the user switches browser tabs or hides window
  useEffect(() => {
    function pauseVideo() {
      if (video.kind === "direct") {
        videoElRef.current?.pause();
        return;
      }

      const win = iframeRef.current?.contentWindow;
      if (!win) return;

      if (video.kind === "youtube") {
        win.postMessage(
          JSON.stringify({ event: "command", func: "pauseVideo", args: [] }),
          "*"
        );
      } else if (video.kind === "vimeo") {
        win.postMessage(JSON.stringify({ method: "pause" }), "*");
      }
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        pauseVideo();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", pauseVideo);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", pauseVideo);
    };
  }, [video.kind]);

  // Keep player inside viewport on window resize
  useEffect(() => {
    function handleWindowResize() {
      setBox((prev) => clampBox(prev.left, prev.top, prev.width, prev.height));
    }
    window.addEventListener("resize", handleWindowResize);
    return () => window.removeEventListener("resize", handleWindowResize);
  }, []);

  function startDrag(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    const target = e.currentTarget;
    target.setPointerCapture?.(e.pointerId);

    const startX = e.clientX;
    const startY = e.clientY;
    const startLeft = box.left;
    const startTop = box.top;
    const startWidth = box.width;
    const startHeight = box.height;
    setIsInteracting(true);

    function onPointerMove(moveEvent: PointerEvent) {
      if (moveEvent.pointerId !== e.pointerId) return;
      setBox(
        clampBox(
          startLeft + (moveEvent.clientX - startX),
          startTop + (moveEvent.clientY - startY),
          startWidth,
          startHeight
        )
      );
    }

    function cleanup(endEvent?: PointerEvent) {
      if (endEvent && endEvent.pointerId !== e.pointerId) return;
      if (target.hasPointerCapture?.(e.pointerId)) {
        target.releasePointerCapture?.(e.pointerId);
      }
      setIsInteracting(false);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", cleanup);
      window.removeEventListener("pointercancel", cleanup);
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", cleanup);
    window.addEventListener("pointercancel", cleanup);
  }

  function startResize(corner: Corner, e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget;
    target.setPointerCapture?.(e.pointerId);

    const startX = e.clientX;
    const startY = e.clientY;
    const start = { ...box };
    setIsInteracting(true);

    function onPointerMove(moveEvent: PointerEvent) {
      if (moveEvent.pointerId !== e.pointerId) return;
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      let left = start.left;
      let top = start.top;
      let width = start.width;
      let height = start.height;

      if (corner.includes("e")) {
        width = start.width + dx;
      }
      if (corner.includes("s")) {
        height = start.height + dy;
      }
      if (corner.includes("w")) {
        const nextWidth = Math.max(MIN_WIDTH, start.width - dx);
        left = start.left + (start.width - nextWidth);
        width = nextWidth;
      }
      if (corner.includes("n")) {
        const nextHeight = Math.max(MIN_HEIGHT, start.height - dy);
        top = start.top + (start.height - nextHeight);
        height = nextHeight;
      }

      setBox(clampBox(left, top, width, height));
    }

    function cleanup(endEvent?: PointerEvent) {
      if (endEvent && endEvent.pointerId !== e.pointerId) return;
      if (target.hasPointerCapture?.(e.pointerId)) {
        target.releasePointerCapture?.(e.pointerId);
      }
      setIsInteracting(false);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", cleanup);
      window.removeEventListener("pointercancel", cleanup);
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", cleanup);
    window.addEventListener("pointercancel", cleanup);
  }

  return (
    <div
      role="dialog"
      aria-label="Floating video player"
      style={{
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
      }}
      className="fixed z-50 flex flex-col overflow-visible rounded-xl border border-white/15 bg-rail shadow-2xl shadow-black/55"
    >
      {/* Top bar with draggable handle & close button */}
      <div
        onPointerDown={startDrag}
        className="relative flex h-8 shrink-0 touch-none select-none cursor-grab items-center justify-end rounded-t-xl border-b border-white/10 bg-surface-deep px-1.5 active:cursor-grabbing md:h-7"
      >
        <div
          title="Drag to move video"
          aria-label="Drag to move video"
          className="pointer-events-none absolute left-1/2 top-1/2 flex h-5 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-faint"
        >
          <GripHorizontal className="h-4 w-4" />
        </div>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          title="Close video"
          aria-label="Close video"
          className="relative z-10 flex h-6 w-6 items-center justify-center rounded text-subtle transition hover:bg-white/10 hover:text-white cursor-pointer md:h-5 md:w-5"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Video content area */}
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-b-xl bg-black">
        {video.kind === "direct" ? (
          <video
            ref={videoElRef}
            src={video.src}
            controls
            autoPlay
            playsInline
            className="h-full w-full object-contain"
          />
        ) : (
          <iframe
            ref={iframeRef}
            src={video.embedUrl}
            title="Video player"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="h-full w-full border-0"
          />
        )}

        {/* Prevent iframe from swallowing pointer events during drag/resize */}
        {isInteracting && <div className="absolute inset-0 z-20" />}
      </div>

      {/* 4 diagonal corner resize handles (larger touch targets on mobile) */}
      <div
        onPointerDown={(e) => startResize("nw", e)}
        title="Resize"
        className="absolute -left-2 -top-2 z-30 h-6 w-6 touch-none cursor-nwse-resize rounded-tl-xl hover:border-l-2 hover:border-t-2 hover:border-accent md:-left-1.5 md:-top-1.5 md:h-4 md:w-4"
      />
      <div
        onPointerDown={(e) => startResize("ne", e)}
        title="Resize"
        className="absolute -right-2 -top-2 z-30 h-6 w-6 touch-none cursor-nesw-resize rounded-tr-xl hover:border-r-2 hover:border-t-2 hover:border-accent md:-right-1.5 md:-top-1.5 md:h-4 md:w-4"
      />
      <div
        onPointerDown={(e) => startResize("sw", e)}
        title="Resize"
        className="absolute -bottom-2 -left-2 z-30 h-6 w-6 touch-none cursor-nesw-resize rounded-bl-xl hover:border-b-2 hover:border-l-2 hover:border-accent md:-bottom-1.5 md:-left-1.5 md:h-4 md:w-4"
      />
      <div
        onPointerDown={(e) => startResize("se", e)}
        title="Resize"
        className="absolute -bottom-2 -right-2 z-30 h-6 w-6 touch-none cursor-nwse-resize rounded-br-xl hover:border-b-2 hover:border-r-2 hover:border-accent md:-bottom-1.5 md:-right-1.5 md:h-4 md:w-4"
      />
    </div>
  );
}
