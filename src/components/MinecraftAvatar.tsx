"use client";

import React, { useEffect, useRef } from "react";

interface MinecraftAvatarProps {
  skinUrl?: string | null;
  size?: number;
  className?: string;
  alt?: string;
}

/**
 * Renders a crisp pixelated Minecraft player head avatar directly from the
 * player's equipped skin PNG, compositing BOTH the base head layer (8,8,8,8)
 * and the outer hat/hair layer (40,8,8,8).
 */
export default function MinecraftAvatar({
  skinUrl,
  size = 32,
  className = "",
  alt = "Player Avatar",
}: MinecraftAvatarProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const src = skinUrl || "/images/default-skin.png";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cancelled = false;
    const img = new window.Image();
    img.crossOrigin = "anonymous";

    const drawHead = (image: HTMLImageElement) => {
      if (cancelled) return;
      canvas.width = size;
      canvas.height = size;
      ctx.clearRect(0, 0, size, size);
      ctx.imageSmoothingEnabled = false;

      // Scale factor handles both standard 64x64/64x32 and HD skins proportionally
      const scale = image.width / 64;

      // Base head face (8, 8, 8, 8)
      ctx.drawImage(
        image,
        8 * scale,
        8 * scale,
        8 * scale,
        8 * scale,
        0,
        0,
        size,
        size
      );

      // Outer head / hat / hair layer (40, 8, 8, 8)
      ctx.drawImage(
        image,
        40 * scale,
        8 * scale,
        8 * scale,
        8 * scale,
        0,
        0,
        size,
        size
      );
    };

    img.onload = () => drawHead(img);
    img.onerror = () => {
      if (src !== "/images/default-skin.png") {
        const fallback = new window.Image();
        fallback.onload = () => drawHead(fallback);
        fallback.src = "/images/default-skin.png";
      }
    };
    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [src, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      aria-label={alt}
      style={{ width: size, height: size, imageRendering: "pixelated" }}
      className={`rounded-md bg-[#0D0D0F] shrink-0 ${className}`}
    />
  );
}
