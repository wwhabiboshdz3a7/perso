import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
export type Quality = 'high' | 'mid' | 'low';
export const VIEWS: Record<string, { pos: number[]; at: number[]; fov: number }>;
export function buildNight(r: WebGLRenderer, quality?: Quality): {
  scene: Scene; camera: PerspectiveCamera;
  setNight(t: number): void; setSize(w: number, h: number): void; render(): void; view(name: string): void; dispose(): void;
};
