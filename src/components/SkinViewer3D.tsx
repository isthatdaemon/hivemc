"use client";

import React, { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, RotateCcw, Play, Wind, User } from "lucide-react";

export type ViewerAnimation = "idle" | "walk" | "run" | "fly";
export type SkinModel = "classic" | "slim";

interface SkinViewer3DProps {
  skinUrl?: string | null;
  capeUrl?: string | null;
  model?: SkinModel;
  width?: number;
  height?: number;
  className?: string;
}

/**
 * Generates a built-in honey-themed 64x64 Steve/Alex fallback PNG data URL
 * so the 3D viewer always renders cleanly even before a player uploads a custom skin.
 */
function createDefaultHiveSkinDataUrl(): string {
  if (typeof document === "undefined") return "";
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.clearRect(0, 0, 64, 64);
  // Head (gold bee mask)
  ctx.fillStyle = "#FFB800";
  ctx.fillRect(8, 8, 8, 8);
  ctx.fillRect(0, 8, 8, 8);
  ctx.fillRect(16, 8, 8, 8);
  ctx.fillRect(24, 8, 8, 8);
  ctx.fillRect(8, 0, 8, 8);
  ctx.fillRect(16, 0, 8, 8);
  // Stripes
  ctx.fillStyle = "#2D1B0E";
  ctx.fillRect(0, 8, 8, 2);
  ctx.fillRect(16, 8, 8, 2);
  ctx.fillRect(24, 8, 8, 2);
  // Eyes
  ctx.fillStyle = "#1E1108";
  ctx.fillRect(9, 11, 2, 2);
  ctx.fillRect(13, 11, 2, 2);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(10, 11, 1, 1);
  ctx.fillRect(14, 11, 1, 1);
  // Blush
  ctx.fillStyle = "#FF8A00";
  ctx.fillRect(9, 13, 1, 1);
  ctx.fillRect(14, 13, 1, 1);

  // Torso (dark armor + honey stripe)
  ctx.fillStyle = "#2D1B0E";
  ctx.fillRect(16, 20, 24, 12);
  ctx.fillStyle = "#FFB800";
  ctx.fillRect(20, 23, 8, 2);
  ctx.fillRect(20, 27, 8, 2);

  // Arms
  ctx.fillStyle = "#3A2414";
  ctx.fillRect(40, 20, 16, 12);
  ctx.fillRect(32, 52, 16, 12);
  ctx.fillStyle = "#FFB800";
  ctx.fillRect(44, 28, 4, 2);
  ctx.fillRect(36, 60, 4, 2);

  // Legs
  ctx.fillStyle = "#25170D";
  ctx.fillRect(0, 20, 16, 12);
  ctx.fillRect(16, 52, 16, 12);
  ctx.fillStyle = "#FFB800";
  ctx.fillRect(4, 29, 4, 3);
  ctx.fillRect(20, 61, 4, 3);

  return canvas.toDataURL("image/png");
}

export default function SkinViewer3D({
  skinUrl,
  capeUrl,
  model = "classic",
  width = 300,
  height = 380,
  className = "",
}: SkinViewer3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const viewerRef = useRef<any>(null);

  const [animation, setAnimation] = useState<ViewerAnimation>("idle");
  const [showCape, setShowCape] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      if (!canvasRef.current) return;
      try {
        const skinview3d = await import("skinview3d");
        if (cancelled || !canvasRef.current) return;

        const viewer = new skinview3d.SkinViewer({
          canvas: canvasRef.current,
          width,
          height,
          skin: skinUrl || "/images/default-skin.png",
        });

        viewer.autoRotate = false;
        viewer.camera.position.set(22, 18, 42);
        viewer.controls.enableZoom = true;
        viewer.controls.enableRotate = true;
        viewer.controls.enablePan = false;
        viewer.playerObject.skin.modelType = model === "slim" ? "slim" : "default";
        viewer.animation = new skinview3d.IdleAnimation();

        if (capeUrl && showCape) {
          viewer.loadCape(capeUrl).catch(() => {});
        }

        viewerRef.current = viewer;
      } catch {
        if (!cancelled) setWebglError(true);
      }
    }
    init();

    return () => {
      cancelled = true;
      if (viewerRef.current) {
        viewerRef.current.dispose();
        viewerRef.current = null;
      }
    };
  }, [width, height]);

  // Real-time skin & model updates
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.loadSkin(skinUrl || "/images/default-skin.png", {
      model: model === "slim" ? "slim" : "default",
    }).catch(() => {});
  }, [skinUrl, model]);

  // Real-time cape updates
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    if (capeUrl && showCape) {
      viewer.loadCape(capeUrl).catch(() => {});
    } else {
      viewer.resetCape();
    }
  }, [capeUrl, showCape]);

  // Animation switcher
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    import("skinview3d").then((sv) => {
      if (animation === "idle") viewer.animation = new sv.IdleAnimation();
      else if (animation === "walk") viewer.animation = new sv.WalkingAnimation();
      else if (animation === "run") viewer.animation = new sv.RunningAnimation();
      else if (animation === "fly") viewer.animation = new sv.FlyingAnimation();
    }).catch(() => {});
  }, [animation]);

  const handleResetCamera = () => {
    if (!viewerRef.current) return;
    viewerRef.current.camera.position.set(22, 18, 42);
    viewerRef.current.controls.target.set(0, 0, 0);
    viewerRef.current.controls.update();
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative flex w-full flex-col items-center overflow-hidden rounded-2xl border border-[#FFB800]/25 bg-gradient-to-b from-[#1E1A14] via-[#121215] to-[#0D0D0F] p-3 sm:p-4 ${className}`}
    >
      <div className="pointer-events-none absolute inset-6 rounded-full bg-[#FFB800]/10 blur-3xl" />

      {webglError ? (
        <div className="flex h-[340px] flex-col items-center justify-center gap-3 text-center text-zinc-400">
          <User className="h-12 w-12 text-[#FFB800]" />
          <p className="text-sm font-medium">3D preview unavailable in this browser.</p>
          <p className="text-xs text-zinc-500">WebGL context could not be initialized.</p>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          style={{ width: "100%", maxWidth: width, height: "auto", aspectRatio: `${width} / ${height}` }}
          className="relative z-10 cursor-grab active:cursor-grabbing rounded-xl"
        />
      )}

      {/* Compact viewer controls */}
      <div className="relative z-10 mt-3 flex flex-wrap items-center justify-center gap-1.5">
        {(["idle", "walk", "run", "fly"] as ViewerAnimation[]).map((anim) => (
          <button
            key={anim}
            type="button"
            onClick={() => setAnimation(anim)}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold capitalize transition cursor-pointer ${
              animation === anim
                ? "bg-[#FFB800] text-black"
                : "border border-white/10 bg-[#18181B] text-zinc-300 hover:border-[#FFB800]/40"
            }`}
          >
            <Play className="h-3 w-3" />
            {anim}
          </button>
        ))}

        <button
          type="button"
          onClick={() => setShowCape((s) => !s)}
          title="Toggle Cape"
          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
            showCape
              ? "border border-[#FFB800]/40 bg-[#FFB800]/15 text-[#FFB800]"
              : "border border-white/10 bg-[#18181B] text-zinc-400"
          }`}
        >
          <Wind className="h-3 w-3" />
          Cape
        </button>

        <button
          type="button"
          onClick={handleResetCamera}
          title="Reset Camera"
          className="rounded-lg border border-white/10 bg-[#18181B] p-1.5 text-zinc-300 hover:text-[#FFB800] cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          title="Fullscreen"
          className="rounded-lg border border-white/10 bg-[#18181B] p-1.5 text-zinc-300 hover:text-[#FFB800] cursor-pointer"
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );
}
