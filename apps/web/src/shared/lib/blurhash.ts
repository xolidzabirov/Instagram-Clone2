"use client";

import { useSyncExternalStore } from "react";

const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~";
const CACHE = new Map<string, string>();

function decode83(str: string): number {
  let value = 0;
  for (let i = 0; i < str.length; i++) {
    const idx = DIGITS.indexOf(str[i]!);
    if (idx === -1) return 0;
    value = value * 83 + idx;
  }
  return value;
}

function srgbToLinear(val: number): number {
  const v = val / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgb(val: number): number {
  const v = Math.max(0, Math.min(1, val));
  return v <= 0.0031308 ? Math.round(v * 12.92 * 255 + 0.5) : Math.round((1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255 + 0.5);
}

function signPow(val: number, exp: number): number {
  return Math.sign(val) * Math.pow(Math.abs(val), exp);
}

function decodeDC(value: number): [number, number, number] {
  return [srgbToLinear(value >> 16), srgbToLinear((value >> 8) & 255), srgbToLinear(value & 255)];
}

function decodeAC(value: number, maxValue: number): [number, number, number] {
  const qR = Math.floor(value / (19 * 19));
  const qG = Math.floor(value / 19) % 19;
  const qB = value % 19;
  return [
    signPow((qR - 9) / 9, 2) * maxValue,
    signPow((qG - 9) / 9, 2) * maxValue,
    signPow((qB - 9) / 9, 2) * maxValue,
  ];
}

export function blurhashToDataUrl(blurhash: string, width = 16, height = 16): string | null {
  if (typeof document === "undefined" || !blurhash || blurhash.length < 6) return null;
  const cacheKey = `${blurhash}:${width}x${height}`;
  const cached = CACHE.get(cacheKey);
  if (cached) return cached;

  const sizeFlag = decode83(blurhash[0]!);
  const numY = Math.floor(sizeFlag / 9) + 1;
  const numX = (sizeFlag % 9) + 1;
  if (blurhash.length !== 4 + 2 * numX * numY) return null;

  const quantMax = decode83(blurhash[1]!);
  const maxValue = (quantMax + 1) / 166;
  const colors: [number, number, number][] = [decodeDC(decode83(blurhash.slice(2, 6)))];
  for (let i = 1; i < numX * numY; i++) {
    colors.push(decodeAC(decode83(blurhash.slice(4 + i * 2, 6 + i * 2)), maxValue));
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const imageData = ctx.createImageData(width, height);
  const pixels = imageData.data;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let j = 0; j < numY; j++) {
        const cy = Math.cos((Math.PI * y * j) / height);
        for (let i = 0; i < numX; i++) {
          const basis = Math.cos((Math.PI * x * i) / width) * cy;
          const color = colors[i + j * numX]!;
          r += color[0] * basis;
          g += color[1] * basis;
          b += color[2] * basis;
        }
      }
      const offset = 4 * (x + y * width);
      pixels[offset] = linearToSrgb(r);
      pixels[offset + 1] = linearToSrgb(g);
      pixels[offset + 2] = linearToSrgb(b);
      pixels[offset + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  const url = canvas.toDataURL("image/png");
  if (CACHE.size > 300) CACHE.clear();
  CACHE.set(cacheKey, url);
  return url;
}

const subscribeNoop = () => () => {};

/** Client-only blurhash data URL; returns null on the server to avoid hydration diffs */
export function useBlurhashDataUrl(hash: string | null | undefined): string | null {
  return useSyncExternalStore(
    subscribeNoop,
    () => (hash ? blurhashToDataUrl(hash) : null),
    () => null
  );
}
